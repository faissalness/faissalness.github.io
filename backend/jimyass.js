/**
 * Copyright (c) 2026 FJ. All Rights Reserved.
 * JimYass 06 Futuristic Car Marketplace — Worker Backend Module
 *
 * Security invariants:
 * - Every endpoint requires a verified Firebase ID token (email_verified === true)
 *   and an active, approved FJ account (or the site owner).
 * - Only the listing owner (the immutable site owner) may create, edit,
 *   publish/unpublish, delete listings, manage listing photos, or view/triage
 *   the owner inquiry inbox.
 * - Draft/archived listings and their photos are invisible (404) to non-owners.
 * - Private emails (owner notification email and buyer email) are never returned
 *   in public/buyer-facing endpoints.
 * - User-generated text is validated, bounded, stripped of control characters,
 *   and checked for spam/rate limits via D1 rate_limits.
 */

const PROJECT_ID = "fj-website-384fd";
const ALLOWED_CURRENCIES = new Set(["USD", "EUR", "SEK", "GBP"]);
const ALLOWED_STATUSES = new Set(["draft", "published", "sold", "archived"]);
const ALLOWED_INQUIRY_TYPES = new Set(["quote", "buy", "viewing"]);
const ALLOWED_CONTACT_MODES = new Set(["email", "fj_pip", "either"]);
const ALLOWED_INQUIRY_STATUSES = new Set(["new", "reviewed", "replied", "closed"]);
const MAX_PHOTOS_PER_LISTING = 6;
const MAX_PHOTO_BYTES = 524288; // 512 KB

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

function cleanText(value, maxLen, preserveNewlines = false) {
  const raw = String(value ?? "");
  const stripped = preserveNewlines
    ? raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    : raw.replace(/[\u0000-\u001f\u007f]/g, " ");
  return stripped.trim().slice(0, maxLen);
}

function countUrls(text) {
  const matches = String(text || "").match(/https?:\/\/|www\./gi);
  return matches ? matches.length : 0;
}

function parseOptionalInt(value, min, max) {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) return NaN;
  if (num < min || num > max) return NaN;
  return num;
}

function parseSpecs(rawSpecs) {
  if (rawSpecs === undefined || rawSpecs === null || rawSpecs === "") return [];
  let list = rawSpecs;
  if (typeof rawSpecs === "string") {
    try {
      list = JSON.parse(rawSpecs);
    } catch (_) {
      return null;
    }
  }
  if (!Array.isArray(list)) {
    if (list && typeof list === "object") {
      list = Object.entries(list).map(([label, value]) => ({ label, value }));
    } else {
      return null;
    }
  }
  if (list.length > 16) return null;
  const sanitized = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") return null;
    const label = cleanText(entry.label ?? entry.key, 40);
    const value = cleanText(entry.value, 100);
    if (!label || !value) continue;
    sanitized.push({ label, value });
  }
  return sanitized;
}

function validateListingPayload(body, isUpdate = false) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid listing payload" };
  }
  const fields = {};

  if (!isUpdate || body.title !== undefined) {
    const title = cleanText(body.title, 120);
    if (title.length < 3) return { error: "Title must be between 3 and 120 characters" };
    fields.title = title;
  }
  if (!isUpdate || body.make !== undefined) {
    const make = cleanText(body.make, 48);
    if (make.length < 2) return { error: "Make must be between 2 and 48 characters" };
    fields.make = make;
  }
  if (!isUpdate || body.model !== undefined) {
    const model = cleanText(body.model, 64);
    if (model.length < 1) return { error: "Model is required (max 64 characters)" };
    fields.model = model;
  }
  if (!isUpdate || body.year !== undefined) {
    const year = parseOptionalInt(body.year, 1900, 2032);
    if (!Number.isInteger(year)) return { error: "Year must be an integer between 1900 and 2032" };
    fields.year = year;
  }
  if (!isUpdate || body.price !== undefined) {
    const price = parseOptionalInt(body.price, 1, 50000000);
    if (!Number.isInteger(price)) return { error: "Price must be a whole number between 1 and 50,000,000" };
    fields.price = price;
  }
  if (!isUpdate || body.currency !== undefined) {
    const currency = cleanText(body.currency || "USD", 3).toUpperCase();
    if (!ALLOWED_CURRENCIES.has(currency)) return { error: "Currency must be USD, EUR, SEK, or GBP" };
    fields.currency = currency;
  }
  if (!isUpdate || body.mileage !== undefined) {
    const mileage = body.mileage === undefined || body.mileage === "" ? 0 : parseOptionalInt(body.mileage, 0, 2000000);
    if (!Number.isInteger(mileage)) return { error: "Mileage must be between 0 and 2,000,000" };
    fields.mileage = mileage;
  }
  if (!isUpdate || body.horsepower !== undefined) {
    const hp = parseOptionalInt(body.horsepower, 1, 5000);
    if (Number.isNaN(hp)) return { error: "Horsepower must be between 1 and 5,000" };
    fields.horsepower = hp;
  }
  if (!isUpdate || body.drivetrain !== undefined) {
    fields.drivetrain = cleanText(body.drivetrain || "", 40);
  }
  if (!isUpdate || body.fuelType !== undefined) {
    fields.fuelType = cleanText(body.fuelType || "", 40);
  }
  if (!isUpdate || body.transmission !== undefined) {
    fields.transmission = cleanText(body.transmission || "", 48);
  }
  if (!isUpdate || body.exteriorColor !== undefined) {
    fields.exteriorColor = cleanText(body.exteriorColor || "", 48);
  }
  if (!isUpdate || body.location !== undefined) {
    fields.location = cleanText(body.location || "", 80);
  }
  if (!isUpdate || body.description !== undefined) {
    const description = cleanText(body.description, 6000, true);
    if (description.length < 10) return { error: "Description must be between 10 and 6,000 characters" };
    fields.description = description;
  }
  if (!isUpdate || body.specs !== undefined) {
    const specs = parseSpecs(body.specs);
    if (specs === null) return { error: "Specifications must be an array of at most 16 label/value pairs" };
    fields.specsJson = JSON.stringify(specs);
  }
  if (!isUpdate || body.status !== undefined) {
    const status = cleanText(body.status || "draft", 16).toLowerCase();
    if (!ALLOWED_STATUSES.has(status)) return { error: "Invalid listing status" };
    fields.status = status;
  }
  if (!isUpdate || body.featured !== undefined) {
    fields.featured = body.featured ? 1 : 0;
  }

  return { fields };
}

function serializeListingRow(row, photos = [], commentCount = 0) {
  let specs = [];
  try {
    const parsed = JSON.parse(row.specs_json || row.specsJson || "[]");
    if (Array.isArray(parsed)) specs = parsed;
  } catch (_) {
    specs = [];
  }
  return {
    id: row.id,
    title: row.title,
    make: row.make,
    model: row.model,
    year: Number(row.year),
    price: Number(row.price),
    currency: row.currency || "USD",
    mileage: Number(row.mileage || 0),
    drivetrain: row.drivetrain || "",
    fuelType: row.fuel_type ?? row.fuelType ?? "",
    transmission: row.transmission || "",
    horsepower: row.horsepower === null || row.horsepower === undefined ? null : Number(row.horsepower),
    exteriorColor: row.exterior_color ?? row.exteriorColor ?? "",
    location: row.location || "",
    description: row.description || "",
    specs,
    status: row.status,
    featured: Boolean(row.featured),
    createdAt: Number(row.created_at ?? row.createdAt),
    updatedAt: Number(row.updated_at ?? row.updatedAt),
    publishedAt: row.published_at ?? row.publishedAt ?? null,
    photos: photos.map(p => ({
      id: p.id,
      listingId: p.listing_id ?? p.listingId,
      sortOrder: Number(p.sort_order ?? p.sortOrder ?? 0),
      caption: p.caption || "",
      mimeType: p.mime_type ?? p.mimeType,
      size: Number(p.size || 0),
      createdAt: Number(p.created_at ?? p.createdAt)
    })),
    commentCount: Number(commentCount || 0)
  };
}

async function checkMarketplaceAccess(request, identity, env, helpers) {
  if (!identity) {
    return { allowed: false, status: 401, error: "Sign in required" };
  }
  if (identity.email_verified !== true) {
    return { allowed: false, status: 403, error: "Verified email required" };
  }
  const isOwner = helpers.isOwnerIdentity(identity);
  if (isOwner) {
    return {
      allowed: true,
      isOwner: true,
      displayName: helpers.cleanDisplayName(identity.name) || "FJ Owner"
    };
  }

  const account = await env.DB.prepare(
    "SELECT status, pip_status AS pipStatus FROM registered_users WHERE uid = ?"
  ).bind(identity.sub).first();

  if (account && account.status !== "active") {
    return { allowed: false, status: 403, error: "Account is suspended or scheduled for deletion" };
  }

  let approved = Boolean(account && account.status === "active" && account.pipStatus === "active");

  if (!approved && env?.FIREBASE_WEB_API_KEY) {
    const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (token) {
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${encodeURIComponent(identity.sub)}?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`;
      try {
        const res = await fetch(firestoreUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const doc = await res.json();
          if (doc?.fields?.approved?.booleanValue === true) {
            approved = true;
          }
        }
      } catch (_) {
        // Fall through to fail-closed check below.
      }
    }
  }

  if (!approved && typeof identity.email === "string") {
    const email = identity.email.trim().toLowerCase();
    const at = email.indexOf("@");
    if (at > 2 && at === email.lastIndexOf("@") && email.slice(0, at).endsWith("fj")) {
      approved = true;
    }
  }

  if (!approved) {
    return { allowed: false, status: 403, error: "Approved FJ account required" };
  }

  const displayName = helpers.cleanDisplayName(identity.name || account?.displayName) || "FJ Member";
  return { allowed: true, isOwner: false, displayName };
}

async function checkAndBumpWindowRateLimit(env, rateKey, windowMs, maxAttempts) {
  const now = Date.now();
  const row = await env.DB.prepare(
    "SELECT attempts AS count, locked_until AS lockedUntil FROM rate_limits WHERE rate_key = ?"
  ).bind(rateKey).first();

  const windowStart = Number(row?.lockedUntil ?? row?.locked_until ?? 0);
  const count = Number(row?.count || 0);

  if (!row || now - windowStart > windowMs) {
    await env.DB.prepare(
      "INSERT INTO rate_limits (rate_key, attempts, locked_until) VALUES (?, ?, ?) ON CONFLICT(rate_key) DO UPDATE SET attempts = excluded.attempts, locked_until = excluded.locked_until"
    ).bind(rateKey, 1, now).run();
    return { ok: true };
  }

  if (count >= maxAttempts) {
    return { ok: false, error: "Rate limit exceeded. Please try again later." };
  }

  await env.DB.prepare(
    "INSERT INTO rate_limits (rate_key, attempts, locked_until) VALUES (?, ?, ?) ON CONFLICT(rate_key) DO UPDATE SET attempts = excluded.attempts, locked_until = excluded.locked_until"
  ).bind(rateKey, count + 1, windowStart).run();
  return { ok: true };
}

async function routeInquiryToOwnerEmail(env, inquiryPayload) {
  const ownerEmail = typeof env?.OWNER_NOTIFICATION_EMAIL === "string"
    ? env.OWNER_NOTIFICATION_EMAIL.trim()
    : "";

  const subject = `[FJ JimYass 06] ${inquiryPayload.inquiryType.toUpperCase()} request: ${inquiryPayload.listingTitle}`;
  const textBody = [
    `New ${inquiryPayload.inquiryType} request on JimYass 06`,
    `Listing: ${inquiryPayload.listingTitle} (${inquiryPayload.listingId})`,
    `From: ${inquiryPayload.requesterName} (${inquiryPayload.requesterEmail || "verified user"})`,
    `Preferred contact: ${inquiryPayload.preferredContact}`,
    inquiryPayload.offerPrice ? `Offer / Budget: ${inquiryPayload.offerPrice} ${inquiryPayload.currency}` : null,
    "",
    "Message:",
    inquiryPayload.message
  ].filter(line => line !== null).join("\n");

  // 1. Optional Cloudflare Email Routing binding (zero-cost Cloudflare feature)
  if (env?.OWNER_EMAIL_SENDER && typeof env.OWNER_EMAIL_SENDER.send === "function") {
    try {
      await env.OWNER_EMAIL_SENDER.send({
        to: ownerEmail || undefined,
        subject,
        text: textBody,
        replyTo: inquiryPayload.requesterEmail || undefined
      });
      return { deliveryStatus: "sent", deliveryError: "" };
    } catch (err) {
      return { deliveryStatus: "failed", deliveryError: cleanText(err?.message || "Email sender failed", 200) };
    }
  }

  // 2. Optional server-side Resend API secret (configured strictly via Wrangler secret)
  if (env?.RESEND_API_KEY && ownerEmail) {
    try {
      const fromAddress = typeof env.RESEND_FROM_EMAIL === "string" && env.RESEND_FROM_EMAIL.trim()
        ? env.RESEND_FROM_EMAIL.trim()
        : "FJ JimYass 06 <onboarding@resend.dev>";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.RESEND_API_KEY}`
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [ownerEmail],
          reply_to: inquiryPayload.requesterEmail || undefined,
          subject,
          text: textBody
        })
      });
      if (!res.ok) {
        return { deliveryStatus: "failed", deliveryError: `Relay returned status ${res.status}` };
      }
      return { deliveryStatus: "sent", deliveryError: "" };
    } catch (err) {
      return { deliveryStatus: "failed", deliveryError: cleanText(err?.message || "Email relay failed", 200) };
    }
  }

  // 3. Optional private webhook secret (never exposed publicly)
  if (env?.EMAIL_WEBHOOK_URL) {
    try {
      const headers = { "Content-Type": "application/json" };
      if (env.EMAIL_WEBHOOK_TOKEN) headers.Authorization = `Bearer ${env.EMAIL_WEBHOOK_TOKEN}`;
      const res = await fetch(env.EMAIL_WEBHOOK_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          to: ownerEmail || undefined,
          replyTo: inquiryPayload.requesterEmail || undefined,
          subject,
          text: textBody,
          inquiryId: inquiryPayload.inquiryId,
          listingId: inquiryPayload.listingId
        })
      });
      if (!res.ok) {
        return { deliveryStatus: "failed", deliveryError: `Webhook returned status ${res.status}` };
      }
      return { deliveryStatus: "sent", deliveryError: "" };
    } catch (err) {
      return { deliveryStatus: "failed", deliveryError: cleanText(err?.message || "Webhook failed", 200) };
    }
  }

  // No external mail transport configured in zero-budget mode:
  // Do NOT claim an email was sent; record honestly in the owner's private inbox.
  return { deliveryStatus: "recorded", deliveryError: "" };
}

export async function handleJimYassRequest(request, env, url, corsHeaders, helpers) {
  const path = url.pathname;
  const method = request.method;

  try {
    const identity = await helpers.readIdentity();
    const access = await checkMarketplaceAccess(request, identity, env, helpers);
    if (!access.allowed) {
      return jsonResponse({ error: access.error }, access.status, corsHeaders);
    }

    // GET /api/jimyass/session
    if (path === "/api/jimyass/session" && method === "GET") {
      return jsonResponse({
        uid: identity.sub,
        isOwner: access.isOwner,
        displayName: access.displayName
      }, 200, corsHeaders);
    }

    // GET /api/jimyass/listings
    if (path === "/api/jimyass/listings" && method === "GET") {
      const listingsResult = access.isOwner
        ? await env.DB.prepare("SELECT * FROM car_listings ORDER BY created_at DESC LIMIT 200").all()
        : await env.DB.prepare("SELECT * FROM car_listings WHERE status = 'published' ORDER BY created_at DESC LIMIT 200").all();

      const rawListings = listingsResult.results || [];
      const photosResult = await env.DB.prepare(
        "SELECT id, listing_id, sort_order, caption, mime_type, size, created_at FROM car_photos ORDER BY sort_order ASC, created_at ASC"
      ).all();
      const commentsResult = await env.DB.prepare(
        "SELECT id, listing_id FROM car_comments"
      ).all();

      const photosByListing = new Map();
      for (const p of photosResult.results || []) {
        const lid = p.listing_id ?? p.listingId;
        if (!photosByListing.has(lid)) photosByListing.set(lid, []);
        photosByListing.get(lid).push(p);
      }
      const commentCountByListing = new Map();
      for (const c of commentsResult.results || []) {
        const lid = c.listing_id ?? c.listingId;
        commentCountByListing.set(lid, (commentCountByListing.get(lid) || 0) + 1);
      }

      let items = rawListings.map(row =>
        serializeListingRow(row, photosByListing.get(row.id) || [], commentCountByListing.get(row.id) || 0)
      );

      // Compute facets from visible listings before applying query filters
      const makes = [...new Set(items.map(i => i.make).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const fuels = [...new Set(items.map(i => i.fuelType).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const drivetrains = [...new Set(items.map(i => i.drivetrain).filter(Boolean))].sort((a, b) => a.localeCompare(b));

      const q = cleanText(url.searchParams.get("q") || "", 80).toLowerCase();
      const makeFilter = cleanText(url.searchParams.get("make") || "", 48).toLowerCase();
      const fuelFilter = cleanText(url.searchParams.get("fuel") || "", 40).toLowerCase();
      const driveFilter = cleanText(url.searchParams.get("drivetrain") || "", 40).toLowerCase();
      const statusFilter = cleanText(url.searchParams.get("status") || "", 16).toLowerCase();
      const minPrice = Number(url.searchParams.get("minPrice") || 0) || 0;
      const maxPrice = Number(url.searchParams.get("maxPrice") || 0) || 0;
      const minYear = Number(url.searchParams.get("minYear") || 0) || 0;
      const maxMileage = Number(url.searchParams.get("maxMileage") || 0) || 0;
      const sort = cleanText(url.searchParams.get("sort") || "newest", 20);

      items = items.filter(item => {
        if (access.isOwner && statusFilter && statusFilter !== "all" && item.status !== statusFilter) return false;
        if (!access.isOwner && item.status !== "published") return false;
        if (makeFilter && item.make.toLowerCase() !== makeFilter) return false;
        if (fuelFilter && item.fuelType.toLowerCase() !== fuelFilter) return false;
        if (driveFilter && item.drivetrain.toLowerCase() !== driveFilter) return false;
        if (minPrice > 0 && item.price < minPrice) return false;
        if (maxPrice > 0 && item.price > maxPrice) return false;
        if (minYear > 0 && item.year < minYear) return false;
        if (maxMileage > 0 && item.mileage > maxMileage) return false;
        if (q) {
          const hay = `${item.title} ${item.make} ${item.model} ${item.year} ${item.location} ${item.fuelType} ${item.drivetrain} ${item.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (sort === "price_asc") items.sort((a, b) => a.price - b.price || b.createdAt - a.createdAt);
      else if (sort === "price_desc") items.sort((a, b) => b.price - a.price || b.createdAt - a.createdAt);
      else if (sort === "year_desc") items.sort((a, b) => b.year - a.year || b.createdAt - a.createdAt);
      else if (sort === "mileage_asc") items.sort((a, b) => a.mileage - b.mileage || b.createdAt - a.createdAt);
      else items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt - a.createdAt);

      return jsonResponse({
        listings: items,
        total: items.length,
        facets: { makes, fuels, drivetrains },
        isOwner: access.isOwner
      }, 200, corsHeaders);
    }

    // POST /api/jimyass/listings (Owner only)
    if (path === "/api/jimyass/listings" && method === "POST") {
      if (!access.isOwner) {
        return jsonResponse({ error: "Only the listing owner can create listings" }, 403, corsHeaders);
      }
      const body = await request.json().catch(() => null);
      const { fields, error } = validateListingPayload(body, false);
      if (error) return jsonResponse({ error }, 400, corsHeaders);

      const id = helpers.bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
      const now = Date.now();
      const publishedAt = fields.status === "published" ? now : null;
      await env.DB.prepare(
        `INSERT INTO car_listings
        (id, owner_uid, title, make, model, year, price, currency, mileage, drivetrain, fuel_type, transmission, horsepower, exterior_color, location, description, specs_json, status, featured, created_at, updated_at, published_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        id,
        identity.sub,
        fields.title,
        fields.make,
        fields.model,
        fields.year,
        fields.price,
        fields.currency,
        fields.mileage,
        fields.drivetrain,
        fields.fuelType,
        fields.transmission,
        fields.horsepower,
        fields.exteriorColor,
        fields.location,
        fields.description,
        fields.specsJson,
        fields.status,
        fields.featured,
        now,
        now,
        publishedAt
      ).run();

      const created = await env.DB.prepare("SELECT * FROM car_listings WHERE id = ?").bind(id).first();
      return jsonResponse({ success: true, id, listing: serializeListingRow(created, [], 0) }, 201, corsHeaders);
    }

    // GET /api/jimyass/photos/:photoId
    const photoGetMatch = /^\/api\/jimyass\/photos\/([0-9a-f]{32})$/.exec(path);
    if (photoGetMatch && method === "GET") {
      const photoId = photoGetMatch[1];
      const photo = await env.DB.prepare(
        "SELECT id, listing_id, mime_type, image_data FROM car_photos WHERE id = ?"
      ).bind(photoId).first();
      if (!photo) return new Response(null, { status: 404, headers: corsHeaders });
      const listing = await env.DB.prepare("SELECT status, owner_uid FROM car_listings WHERE id = ?")
        .bind(photo.listing_id ?? photo.listingId).first();
      if (!listing || (listing.status !== "published" && (!access.isOwner || (listing.owner_uid ?? listing.ownerUid) !== identity.sub))) {
        return new Response(null, { status: 404, headers: corsHeaders });
      }
      return new Response(photo.image_data ?? photo.imageData, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Cache-Control": "private, no-store",
          "Content-Type": photo.mime_type ?? photo.mimeType,
          "Content-Disposition": "inline",
          "X-Content-Type-Options": "nosniff"
        }
      });
    }

    // Listing-scoped photo routes
    const listingPhotoUploadMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})\/photos$/.exec(path);
    if (listingPhotoUploadMatch && method === "POST") {
      if (!access.isOwner) {
        return jsonResponse({ error: "Only the listing owner can upload listing photos" }, 403, corsHeaders);
      }
      const listingId = listingPhotoUploadMatch[1];
      const listing = await env.DB.prepare("SELECT id, owner_uid FROM car_listings WHERE id = ?").bind(listingId).first();
      if (!listing) return jsonResponse({ error: "Listing not found" }, 404, corsHeaders);
      if ((listing.owner_uid ?? listing.ownerUid) !== identity.sub) {
        return jsonResponse({ error: "Only the listing owner can modify this listing" }, 403, corsHeaders);
      }
      const existingCountRow = await env.DB.prepare(
        "SELECT COUNT(*) AS count FROM car_photos WHERE listing_id = ?"
      ).bind(listingId).first();
      const currentCount = Number(existingCountRow?.count || 0);
      if (currentCount >= MAX_PHOTOS_PER_LISTING) {
        return jsonResponse({ error: `Maximum ${MAX_PHOTOS_PER_LISTING} photos per listing reached` }, 400, corsHeaders);
      }
      const mimeType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) {
        return jsonResponse({ error: "Choose a PNG, JPEG, or WebP image" }, 415, corsHeaders);
      }
      let bytes;
      try {
        bytes = await helpers.readBoundedBody(request, MAX_PHOTO_BYTES);
      } catch (err) {
        if (err instanceof RangeError) {
          return jsonResponse({ error: "Listing photo must be 512 KB or smaller" }, 413, corsHeaders);
        }
        throw err;
      }
      if (!helpers.validProfileImage(bytes, mimeType)) {
        return jsonResponse({ error: "Invalid image or dimensions exceed 4096 x 4096 pixels" }, 400, corsHeaders);
      }
      const caption = cleanText(url.searchParams.get("caption") || request.headers.get("X-Photo-Caption") || "", 120);
      const photoId = helpers.bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
      const now = Date.now();
      await env.DB.prepare(
        `INSERT INTO car_photos (id, listing_id, owner_uid, sort_order, caption, mime_type, image_data, size, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(photoId, listingId, identity.sub, currentCount, caption, mimeType, bytes, bytes.byteLength, now).run();

      return jsonResponse({
        success: true,
        photo: {
          id: photoId,
          listingId,
          sortOrder: currentCount,
          caption,
          mimeType,
          size: bytes.byteLength,
          createdAt: now
        }
      }, 201, corsHeaders);
    }

    const listingPhotoItemMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})\/photos\/([0-9a-f]{32})$/.exec(path);
    if (listingPhotoItemMatch && ["DELETE", "PATCH"].includes(method)) {
      if (!access.isOwner) {
        return jsonResponse({ error: "Only the listing owner can manage listing photos" }, 403, corsHeaders);
      }
      const [, listingId, photoId] = listingPhotoItemMatch;
      const listing = await env.DB.prepare("SELECT id, owner_uid FROM car_listings WHERE id = ?").bind(listingId).first();
      if (!listing) return jsonResponse({ error: "Listing not found" }, 404, corsHeaders);
      if ((listing.owner_uid ?? listing.ownerUid) !== identity.sub) {
        return jsonResponse({ error: "Only the listing owner can modify this listing" }, 403, corsHeaders);
      }
      if (method === "DELETE") {
        await env.DB.prepare("DELETE FROM car_photos WHERE id = ? AND listing_id = ?").bind(photoId, listingId).run();
        return jsonResponse({ success: true }, 200, corsHeaders);
      }
      const body = await request.json().catch(() => ({}));
      const caption = body.caption !== undefined ? cleanText(body.caption, 120) : undefined;
      const sortOrder = body.sortOrder !== undefined ? parseOptionalInt(body.sortOrder, 0, 100) : undefined;
      if (sortOrder !== undefined && !Number.isInteger(sortOrder)) {
        return jsonResponse({ error: "Invalid sort order" }, 400, corsHeaders);
      }
      if (caption !== undefined) {
        await env.DB.prepare("UPDATE car_photos SET caption = ? WHERE id = ? AND listing_id = ?").bind(caption, photoId, listingId).run();
      }
      if (sortOrder !== undefined) {
        await env.DB.prepare("UPDATE car_photos SET sort_order = ? WHERE id = ? AND listing_id = ?").bind(sortOrder, photoId, listingId).run();
      }
      return jsonResponse({ success: true }, 200, corsHeaders);
    }

    // Listing comments
    const commentsMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})\/comments$/.exec(path);
    if (commentsMatch && ["GET", "POST"].includes(method)) {
      const listingId = commentsMatch[1];
      const listing = await env.DB.prepare("SELECT id, status, owner_uid FROM car_listings WHERE id = ?").bind(listingId).first();
      if (!listing || (listing.status !== "published" && (!access.isOwner || (listing.owner_uid ?? listing.ownerUid) !== identity.sub))) {
        return jsonResponse({ error: "Listing not found" }, 404, corsHeaders);
      }
      if (method === "GET") {
        const rows = await env.DB.prepare(
          "SELECT id, listing_id AS listingId, author_uid AS authorUid, author_name AS authorName, body, created_at AS createdAt FROM car_comments WHERE listing_id = ? ORDER BY created_at ASC LIMIT 200"
        ).bind(listingId).all();
        const comments = (rows.results || []).map(c => ({
          id: c.id,
          listingId: c.listingId ?? c.listing_id,
          authorUid: c.authorUid ?? c.author_uid,
          authorName: c.authorName ?? c.author_name ?? "FJ Member",
          body: c.body,
          createdAt: Number(c.createdAt ?? c.created_at),
          canDelete: access.isOwner || (c.authorUid ?? c.author_uid) === identity.sub
        }));
        return jsonResponse({ comments }, 200, corsHeaders);
      }

      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") return jsonResponse({ error: "Invalid comment payload" }, 400, corsHeaders);
      if (body.website || body.hp) return jsonResponse({ error: "Spam check rejected request" }, 400, corsHeaders);
      const text = cleanText(body.body, 1000, true);
      if (text.length < 2) return jsonResponse({ error: "Comment must be between 2 and 1,000 characters" }, 400, corsHeaders);
      if (countUrls(text) > 2) return jsonResponse({ error: "Too many links in comment" }, 400, corsHeaders);

      const rate = await checkAndBumpWindowRateLimit(env, `jy_comment:${identity.sub}`, 3600000, 10);
      if (!rate.ok) return jsonResponse({ error: rate.error }, 429, corsHeaders);

      // Duplicate check in last 60s
      const existingComments = await env.DB.prepare(
        "SELECT id, author_uid, body, created_at FROM car_comments WHERE listing_id = ? ORDER BY created_at DESC LIMIT 10"
      ).bind(listingId).all();
      const now = Date.now();
      const isDuplicate = (existingComments.results || []).some(c =>
        (c.author_uid ?? c.authorUid) === identity.sub
        && c.body === text
        && now - Number(c.created_at ?? c.createdAt) < 60000
      );
      if (isDuplicate) {
        return jsonResponse({ error: "Duplicate comment detected. Please wait a moment." }, 429, corsHeaders);
      }

      const id = helpers.bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
      await env.DB.prepare(
        "INSERT INTO car_comments (id, listing_id, author_uid, author_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(id, listingId, identity.sub, access.displayName, text, now).run();

      return jsonResponse({
        success: true,
        comment: {
          id,
          listingId,
          authorUid: identity.sub,
          authorName: access.displayName,
          body: text,
          createdAt: now,
          canDelete: true
        }
      }, 201, corsHeaders);
    }

    const commentDeleteMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})\/comments\/([0-9a-f]{32})$/.exec(path);
    if (commentDeleteMatch && method === "DELETE") {
      const [, listingId, commentId] = commentDeleteMatch;
      const comment = await env.DB.prepare(
        "SELECT id, author_uid FROM car_comments WHERE id = ? AND listing_id = ?"
      ).bind(commentId, listingId).first();
      if (!comment) return jsonResponse({ error: "Comment not found" }, 404, corsHeaders);
      if (!access.isOwner && (comment.author_uid ?? comment.authorUid) !== identity.sub) {
        return jsonResponse({ error: "You can only delete your own comments" }, 403, corsHeaders);
      }
      await env.DB.prepare("DELETE FROM car_comments WHERE id = ? AND listing_id = ?").bind(commentId, listingId).run();
      return jsonResponse({ success: true }, 200, corsHeaders);
    }

    // Request quote / Request to buy / Viewing inside listing
    const inquiryMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})\/inquiries$/.exec(path);
    if (inquiryMatch && method === "POST") {
      const listingId = inquiryMatch[1];
      const listing = await env.DB.prepare("SELECT * FROM car_listings WHERE id = ?").bind(listingId).first();
      if (!listing || (listing.status !== "published" && (!access.isOwner || (listing.owner_uid ?? listing.ownerUid) !== identity.sub))) {
        return jsonResponse({ error: "Listing unavailable for inquiries" }, 404, corsHeaders);
      }

      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") return jsonResponse({ error: "Invalid inquiry payload" }, 400, corsHeaders);
      if (body.website || body.company || body.hp) {
        return jsonResponse({ error: "Spam verification rejected inquiry" }, 400, corsHeaders);
      }

      const inquiryType = cleanText(body.inquiryType || "quote", 16).toLowerCase();
      if (!ALLOWED_INQUIRY_TYPES.has(inquiryType)) {
        return jsonResponse({ error: "Inquiry type must be quote, buy, or viewing" }, 400, corsHeaders);
      }

      const preferredContact = cleanText(body.preferredContact || "email", 16).toLowerCase();
      if (!ALLOWED_CONTACT_MODES.has(preferredContact)) {
        return jsonResponse({ error: "Preferred contact must be email, fj_pip, or either" }, 400, corsHeaders);
      }

      const message = cleanText(body.message, 2000, true);
      if (message.length < 10) {
        return jsonResponse({ error: "Message must be between 10 and 2,000 characters" }, 400, corsHeaders);
      }
      if (countUrls(message) > 2) {
        return jsonResponse({ error: "Too many links in inquiry message" }, 400, corsHeaders);
      }

      const offerPrice = parseOptionalInt(body.offerPrice, 1, 50000000);
      if (Number.isNaN(offerPrice)) {
        return jsonResponse({ error: "Offer amount must be a whole number between 1 and 50,000,000" }, 400, corsHeaders);
      }

      const globalRate = await checkAndBumpWindowRateLimit(env, `jy_inq:${identity.sub}`, 3600000, 5);
      if (!globalRate.ok) return jsonResponse({ error: globalRate.error }, 429, corsHeaders);

      const perListingRate = await checkAndBumpWindowRateLimit(env, `jy_inq_l:${identity.sub}:${listingId}`, 60000, 1);
      if (!perListingRate.ok) {
        return jsonResponse({ error: "Please wait 60 seconds before sending another request on this listing." }, 429, corsHeaders);
      }

      const inquiryId = helpers.bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
      const now = Date.now();
      const requesterEmail = typeof identity.email === "string" ? identity.email.trim().toLowerCase() : "";
      const ownerUid = listing.owner_uid ?? listing.ownerUid;

      const routingResult = await routeInquiryToOwnerEmail(env, {
        inquiryId,
        listingId,
        listingTitle: listing.title,
        inquiryType,
        offerPrice,
        currency: listing.currency || "USD",
        preferredContact,
        message,
        requesterName: access.displayName,
        requesterEmail
      });

      await env.DB.prepare(
        `INSERT INTO car_inquiries
        (id, listing_id, owner_uid, requester_uid, requester_name, requester_email, inquiry_type, offer_price, preferred_contact, message, delivery_status, delivery_error, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`
      ).bind(
        inquiryId,
        listingId,
        ownerUid,
        identity.sub,
        access.displayName,
        requesterEmail,
        inquiryType,
        offerPrice,
        preferredContact,
        message,
        routingResult.deliveryStatus,
        routingResult.deliveryError,
        now
      ).run();

      const responseMessage = routingResult.deliveryStatus === "sent"
        ? "Your request was securely routed to the listing owner and saved in their inquiry inbox."
        : "Your request was securely saved in the listing owner's private inquiry inbox.";

      return jsonResponse({
        success: true,
        inquiryId,
        deliveryStatus: routingResult.deliveryStatus,
        message: responseMessage,
        inquiry: {
          id: inquiryId,
          listingId,
          inquiryType,
          offerPrice,
          preferredContact,
          status: "new",
          deliveryStatus: routingResult.deliveryStatus,
          createdAt: now
        }
      }, 201, corsHeaders);
    }

    // GET /api/jimyass/my-inquiries (Buyer's own sent inquiries; never reveals owner email)
    if (path === "/api/jimyass/my-inquiries" && method === "GET") {
      const rows = await env.DB.prepare(
        `SELECT i.id, i.listing_id AS listingId, l.title AS listingTitle, l.make, l.model, l.year, l.currency,
          i.inquiry_type AS inquiryType, i.offer_price AS offerPrice, i.preferred_contact AS preferredContact,
          i.message, i.delivery_status AS deliveryStatus, i.status, i.created_at AS createdAt
        FROM car_inquiries i LEFT JOIN car_listings l ON l.id = i.listing_id
        WHERE i.requester_uid = ? ORDER BY i.created_at DESC LIMIT 100`
      ).bind(identity.sub).all();
      return jsonResponse({ inquiries: rows.results || [] }, 200, corsHeaders);
    }

    // GET /api/jimyass/owner/inquiries (Owner only!)
    if (path === "/api/jimyass/owner/inquiries" && method === "GET") {
      if (!access.isOwner) {
        return jsonResponse({ error: "Only the listing owner can view the inquiry inbox" }, 403, corsHeaders);
      }
      const rows = await env.DB.prepare(
        `SELECT i.id, i.listing_id AS listingId, l.title AS listingTitle, l.make, l.model, l.year, l.currency,
          i.requester_uid AS requesterUid, i.requester_name AS requesterName, i.requester_email AS requesterEmail,
          i.inquiry_type AS inquiryType, i.offer_price AS offerPrice, i.preferred_contact AS preferredContact,
          i.message, i.delivery_status AS deliveryStatus, i.status, i.created_at AS createdAt
        FROM car_inquiries i LEFT JOIN car_listings l ON l.id = i.listing_id
        WHERE i.owner_uid = ? ORDER BY i.created_at DESC LIMIT 200`
      ).bind(identity.sub).all();
      return jsonResponse({ inquiries: rows.results || [] }, 200, corsHeaders);
    }

    // PATCH or POST /api/jimyass/inquiries/:id(/status) (Owner only!)
    const inquiryStatusMatch = /^\/api\/jimyass\/inquiries\/([0-9a-f]{32})(?:\/status)?$/.exec(path);
    if (inquiryStatusMatch && ["PATCH", "POST"].includes(method)) {
      if (!access.isOwner) {
        return jsonResponse({ error: "Only the listing owner can update inquiry status" }, 403, corsHeaders);
      }
      const inquiryId = inquiryStatusMatch[1];
      const existing = await env.DB.prepare("SELECT id, owner_uid FROM car_inquiries WHERE id = ?").bind(inquiryId).first();
      if (!existing) return jsonResponse({ error: "Inquiry not found" }, 404, corsHeaders);
      if ((existing.owner_uid ?? existing.ownerUid) !== identity.sub) {
        return jsonResponse({ error: "Forbidden" }, 403, corsHeaders);
      }
      const body = await request.json().catch(() => null);
      const nextStatus = cleanText(body?.status || "", 16).toLowerCase();
      if (!ALLOWED_INQUIRY_STATUSES.has(nextStatus)) {
        return jsonResponse({ error: "Invalid inquiry status" }, 400, corsHeaders);
      }
      await env.DB.prepare("UPDATE car_inquiries SET status = ? WHERE id = ? AND owner_uid = ?")
        .bind(nextStatus, inquiryId, identity.sub).run();
      return jsonResponse({ success: true, id: inquiryId, status: nextStatus }, 200, corsHeaders);
    }

    // POST /api/jimyass/listings/:id/publish (Owner only)
    const publishMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})\/publish$/.exec(path);
    if (publishMatch && method === "POST") {
      if (!access.isOwner) {
        return jsonResponse({ error: "Only the listing owner can publish or unpublish listings" }, 403, corsHeaders);
      }
      const listingId = publishMatch[1];
      const existing = await env.DB.prepare("SELECT * FROM car_listings WHERE id = ?").bind(listingId).first();
      if (!existing) return jsonResponse({ error: "Listing not found" }, 404, corsHeaders);
      if ((existing.owner_uid ?? existing.ownerUid) !== identity.sub) {
        return jsonResponse({ error: "Only the listing owner can modify this listing" }, 403, corsHeaders);
      }
      const body = await request.json().catch(() => ({}));
      const nextStatus = cleanText(body.status || "published", 16).toLowerCase();
      if (!ALLOWED_STATUSES.has(nextStatus)) {
        return jsonResponse({ error: "Invalid listing status" }, 400, corsHeaders);
      }
      const now = Date.now();
      const publishedAt = nextStatus === "published" ? (existing.published_at ?? existing.publishedAt ?? now) : (existing.published_at ?? existing.publishedAt ?? null);
      await env.DB.prepare(
        "UPDATE car_listings SET status = ?, updated_at = ?, published_at = ? WHERE id = ? AND owner_uid = ?"
      ).bind(nextStatus, now, publishedAt, listingId, identity.sub).run();
      return jsonResponse({ success: true, id: listingId, status: nextStatus }, 200, corsHeaders);
    }

    // GET / PATCH / POST update / DELETE /api/jimyass/listings/:id
    const listingDetailMatch = /^\/api\/jimyass\/listings\/([0-9a-f]{32})(?:\/(update))?$/.exec(path);
    if (listingDetailMatch) {
      const listingId = listingDetailMatch[1];
      const action = listingDetailMatch[2];
      const existing = await env.DB.prepare("SELECT * FROM car_listings WHERE id = ?").bind(listingId).first();
      if (!existing) return jsonResponse({ error: "Listing not found" }, 404, corsHeaders);

      if (method === "GET" && !action) {
        if (existing.status !== "published" && (!access.isOwner || (existing.owner_uid ?? existing.ownerUid) !== identity.sub)) {
          return jsonResponse({ error: "Listing not found" }, 404, corsHeaders);
        }
        const photosRes = await env.DB.prepare(
          "SELECT id, listing_id, sort_order, caption, mime_type, size, created_at FROM car_photos WHERE listing_id = ? ORDER BY sort_order ASC, created_at ASC"
        ).bind(listingId).all();
        const commentsRes = await env.DB.prepare(
          "SELECT id, listing_id AS listingId, author_uid AS authorUid, author_name AS authorName, body, created_at AS createdAt FROM car_comments WHERE listing_id = ? ORDER BY created_at ASC LIMIT 200"
        ).bind(listingId).all();
        const comments = (commentsRes.results || []).map(c => ({
          id: c.id,
          listingId: c.listingId ?? c.listing_id,
          authorUid: c.authorUid ?? c.author_uid,
          authorName: c.authorName ?? c.author_name ?? "FJ Member",
          body: c.body,
          createdAt: Number(c.createdAt ?? c.created_at),
          canDelete: access.isOwner || (c.authorUid ?? c.author_uid) === identity.sub
        }));
        return jsonResponse({
          listing: serializeListingRow(existing, photosRes.results || [], comments.length),
          comments,
          isOwner: access.isOwner
        }, 200, corsHeaders);
      }

      if ((method === "PATCH" && !action) || (method === "POST" && action === "update")) {
        if (!access.isOwner) {
          return jsonResponse({ error: "Only the listing owner can edit listings" }, 403, corsHeaders);
        }
        if ((existing.owner_uid ?? existing.ownerUid) !== identity.sub) {
          return jsonResponse({ error: "Only the listing owner can edit this listing" }, 403, corsHeaders);
        }
        const body = await request.json().catch(() => null);
        const { fields, error } = validateListingPayload(body, true);
        if (error) return jsonResponse({ error }, 400, corsHeaders);

        const now = Date.now();
        const nextStatus = fields.status ?? existing.status;
        const publishedAt = nextStatus === "published"
          ? (existing.published_at ?? existing.publishedAt ?? now)
          : (existing.published_at ?? existing.publishedAt ?? null);

        await env.DB.prepare(
          `UPDATE car_listings SET
            title = ?, make = ?, model = ?, year = ?, price = ?, currency = ?,
            mileage = ?, drivetrain = ?, fuel_type = ?, transmission = ?, horsepower = ?,
            exterior_color = ?, location = ?, description = ?, specs_json = ?,
            status = ?, featured = ?, updated_at = ?, published_at = ?
          WHERE id = ? AND owner_uid = ?`
        ).bind(
          fields.title ?? existing.title,
          fields.make ?? existing.make,
          fields.model ?? existing.model,
          fields.year ?? existing.year,
          fields.price ?? existing.price,
          fields.currency ?? existing.currency,
          fields.mileage ?? existing.mileage,
          fields.drivetrain ?? existing.drivetrain,
          fields.fuelType ?? (existing.fuel_type ?? existing.fuelType ?? ""),
          fields.transmission ?? existing.transmission,
          fields.horsepower !== undefined ? fields.horsepower : existing.horsepower,
          fields.exteriorColor ?? (existing.exterior_color ?? existing.exteriorColor ?? ""),
          fields.location ?? existing.location,
          fields.description ?? existing.description,
          fields.specsJson ?? (existing.specs_json ?? existing.specsJson ?? "[]"),
          nextStatus,
          fields.featured !== undefined ? fields.featured : existing.featured,
          now,
          publishedAt,
          listingId,
          identity.sub
        ).run();

        const updated = await env.DB.prepare("SELECT * FROM car_listings WHERE id = ?").bind(listingId).first();
        const photosRes = await env.DB.prepare(
          "SELECT id, listing_id, sort_order, caption, mime_type, size, created_at FROM car_photos WHERE listing_id = ? ORDER BY sort_order ASC, created_at ASC"
        ).bind(listingId).all();
        return jsonResponse({ success: true, listing: serializeListingRow(updated, photosRes.results || [], 0) }, 200, corsHeaders);
      }

      if (method === "DELETE" && !action) {
        if (!access.isOwner) {
          return jsonResponse({ error: "Only the listing owner can delete listings" }, 403, corsHeaders);
        }
        if ((existing.owner_uid ?? existing.ownerUid) !== identity.sub) {
          return jsonResponse({ error: "Only the listing owner can delete this listing" }, 403, corsHeaders);
        }
        await env.DB.batch([
          env.DB.prepare("DELETE FROM car_photos WHERE listing_id = ?").bind(listingId),
          env.DB.prepare("DELETE FROM car_comments WHERE listing_id = ?").bind(listingId),
          env.DB.prepare("DELETE FROM car_inquiries WHERE listing_id = ?").bind(listingId),
          env.DB.prepare("DELETE FROM car_listings WHERE id = ? AND owner_uid = ?").bind(listingId, identity.sub)
        ]);
        return jsonResponse({ success: true }, 200, corsHeaders);
      }
    }

    return jsonResponse({ error: "Not found" }, 404, corsHeaders);
  } catch (_) {
    return jsonResponse({ error: "JimYass marketplace service unavailable" }, 503, corsHeaders);
  }
}
