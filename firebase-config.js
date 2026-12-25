// Copy values from Firebase Console > Project settings > Your apps.
// Set ownerUid after creating and signing into the owner's Firebase account once.
const emulatorHost = typeof location !== "undefined" && location.hostname === "127.0.0.1";
export const firebaseConfig = {
  apiKey: emulatorHost ? "fake-api-key" : "AIzaSyD17U-rz-QefHSQ85EWj09O1vMQRsbZGcE",
  authDomain: "fj-website-384fd.firebaseapp.com",
  projectId: emulatorHost ? "demo-fj-website-384fd" : "fj-website-384fd",
  appId: emulatorHost ? "1:123456789:web:fj-emulator" : "1:554097342719:web:a3dcb539717595a7a474ca"
};

export const ownerUid = "hDbzbNTC7pOuU2UFCjFksopbgaG3";

// Exact production origins only. The commerce Worker forwards same-origin
// /api calls to the existing fj-api service; Pages keeps the legacy direct API.
export const LEGACY_FJ_ORIGIN = "https://faissalness.github.io";
export const COMMERCE_FJ_ORIGIN = "https://fj-studio-commerce.jimyass.workers.dev";
export function frequencyApiOrigin(origin = globalThis.location?.origin) {
  return origin === COMMERCE_FJ_ORIGIN ? COMMERCE_FJ_ORIGIN : "https://fj-api.jimyass.workers.dev";
}
// Both origins are authorized on the existing Firebase project. Never derive
// a verification/reset continue URL from an arbitrary host or query argument.
export function firebaseContinueUrl(origin = globalThis.location?.origin) {
  return (origin === COMMERCE_FJ_ORIGIN ? COMMERCE_FJ_ORIGIN : LEGACY_FJ_ORIGIN) + "/";
}
export const siteConfig = { siteUrl: firebaseContinueUrl().slice(0, -1) };
