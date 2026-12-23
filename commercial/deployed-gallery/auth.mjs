// JWT verifier adapted from the existing FJ worker; no credentials required.
const PROJECT_ID = "fj-website-384fd";
const GOOGLE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let cachedSigningKeys = null, signingKeysExpireAt = 0;
function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Malformed JWT");
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

function decodeJwtJson(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

function readDerElement(bytes, offset) {
  if (offset >= bytes.length) throw new Error("Malformed certificate");
  const tag = bytes[offset];
  let cursor = offset + 1;
  if (cursor >= bytes.length) throw new Error("Malformed certificate");
  let length = bytes[cursor++];
  if (length & 0x80) {
    const byteCount = length & 0x7f;
    if (byteCount === 0 || byteCount > 4 || cursor + byteCount > bytes.length) throw new Error("Malformed certificate");
    length = 0;
    for (let i = 0; i < byteCount; i++) length = (length * 256) + bytes[cursor++];
  }
  const end = cursor + length;
  if (end > bytes.length) throw new Error("Malformed certificate");
  return { tag, start: offset, valueStart: cursor, end };
}

function decodeBase64UrlSafe(value) {
  const normalized = value.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return decodeBase64Url(normalized);
}

function certificateSpki(pem) {
  const base64 = pem.replace(/-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----|\s/g, "");
  const der = decodeBase64UrlSafe(base64);
  const certificate = readDerElement(der, 0);
  const tbs = readDerElement(der, certificate.valueStart);
  if (certificate.tag !== 0x30 || tbs.tag !== 0x30) throw new Error("Malformed certificate");

  let offset = tbs.valueStart;
  let element = readDerElement(der, offset);
  if (element.tag === 0xa0) {
    offset = element.end;
    element = readDerElement(der, offset);
  }
  // TBSCertificate: serial, signature, issuer, validity, subject, SPKI.
  for (let i = 0; i < 5; i++) {
    offset = element.end;
    element = readDerElement(der, offset);
  }
  if (element.tag !== 0x30) throw new Error("Malformed certificate public key");
  return der.slice(element.start, element.end);
}

async function getSigningKeys() {
  if (cachedSigningKeys && Date.now() < signingKeysExpireAt) return cachedSigningKeys;
  const response = await fetch(GOOGLE_CERTS_URL, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Firebase signing keys unavailable");
  const certs = await response.json();
  const keys = new Map();
  for (const [kid, pem] of Object.entries(certs)) {
    if (typeof pem !== "string") continue;
    const key = await crypto.subtle.importKey(
      "spki", certificateSpki(pem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    keys.set(kid, key);
  }
  if (!keys.size) throw new Error("No Firebase signing keys available");
  const maxAge = Number((response.headers.get("Cache-Control") || "").match(/max-age=(\d+)/i)?.[1] || 300);
  cachedSigningKeys = keys;
  signingKeysExpireAt = Date.now() + Math.max(1, maxAge) * 1000;
  return keys;
}

export async function verifyFirebaseIdToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = decodeJwtJson(parts[0]);
    const payload = decodeJwtJson(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) return null;

    const now = Math.floor(Date.now() / 1000);
    if (payload.aud !== PROJECT_ID || payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) return null;
    if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) return null;
    if (!Number.isInteger(payload.exp) || !Number.isInteger(payload.iat) || !Number.isInteger(payload.auth_time)) return null;
    if (payload.exp <= now || payload.iat > now || payload.auth_time > now || payload.iat >= payload.exp) return null;
    if (payload.nbf !== undefined && (!Number.isInteger(payload.nbf) || payload.nbf > now)) return null;

    const key = (await getSigningKeys()).get(header.kid);
    if (!key) return null;
    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = decodeBase64Url(parts[2]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signedData) ? payload : null;
  } catch (_) {
    return null;
  }
}
