/**
 * Copyright (c) 2026 FJ. All Rights Reserved.
 * JimYass 06 Backend Security, Marketplace & Permission Test Suite
 */

const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { JimYassFakeD1 } = require("./jimyass_fake_d1");

const TEST_KID = "fj-test-key";
const TEST_CERT = fs.readFileSync(path.join(__dirname, "fixtures", "worker-test-cert.pem"), "utf8");
const TEST_PRIVATE_KEY = fs.readFileSync(path.join(__dirname, "fixtures", "worker-test-private.pem"), "utf8");

const OWNER_UID = "hDbzbNTC7pOuU2UFCjFksopbgaG3";
const PROJECT_ID = "fj-website-384fd";

function makeTestJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid: TEST_KID })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${header}.${body}`), TEST_PRIVATE_KEY).toString("base64url");
  return `${header}.${body}.${sig}`;
}

function makeClaims(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    aud: PROJECT_ID,
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    sub: OWNER_UID,
    iat: now - 20,
    auth_time: now - 60,
    exp: now + 3600,
    email_verified: true,
    ...overrides
  };
}

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let b = 0; b < 8; b++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function makeValidPng() {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = pngChunk("IDAT", Buffer.from([0x78, 0x9c, 0x63, 0x60, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01]));
  const iend = pngChunk("IEND", Buffer.alloc(0));
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), idat, iend]);
}

(async () => {
  console.log("=== JIMYASS 06 MARKETPLACE & BACKEND PERMISSION SUITE ===\n");
  let passed = 0;

  const originalFetch = global.fetch;
  const sentEmails = [];
  global.fetch = async (input, init) => {
    if (String(input) === "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com") {
      return new Response(JSON.stringify({ [TEST_KID]: TEST_CERT }), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" }
      });
    }
    return originalFetch(input, init);
  };

  try {
    const workerModule = await import("../backend/worker.js");
    const implementation = workerModule.default;
    const db = new JimYassFakeD1();
    const env = {
      DB: db,
      PAL_LOOKUP_SECRET: "test-only-hmac-secret-with-at-least-32-characters",
      OWNER_NOTIFICATION_EMAIL: "private-owner-secret@example.com"
    };

    const callApi = (pathname, opts = {}, customEnv = env) =>
      implementation.fetch(new Request(`https://api.local${pathname}`, opts), customEnv, {});

    const ownerToken = makeTestJwt(makeClaims({ sub: OWNER_UID, email: "owner@example.com", name: "FJ Owner" }));
    const buyer1Token = makeTestJwt(makeClaims({ sub: "buyer_user_1", email: "buyer1@example.com", name: "Buyer One" }));
    const buyer2Token = makeTestJwt(makeClaims({ sub: "buyer_user_2", email: "buyer2@example.com", name: "Buyer Two" }));
    const unapprovedToken = makeTestJwt(makeClaims({ sub: "unapproved_user", email: "stranger@example.com", name: "Stranger" }));
    const unverifiedToken = makeTestJwt(makeClaims({ sub: "buyer_user_1", email: "buyer1@example.com", email_verified: false }));

    db.users.set("buyer_user_1", { uid: "buyer_user_1", status: "active", pipStatus: "active", notesStatus: "active", displayName: "Buyer One" });
    db.users.set("buyer_user_2", { uid: "buyer_user_2", status: "active", pipStatus: "active", notesStatus: "active", displayName: "Buyer Two" });
    db.users.set("suspended_user", { uid: "suspended_user", status: "scheduled", pipStatus: "revoked", notesStatus: "revoked", displayName: "Suspended" });
    const suspendedToken = makeTestJwt(makeClaims({ sub: "suspended_user", email: "susp@example.com" }));

    // 1. Auth & approval gates
    assert.strictEqual((await callApi("/api/jimyass/listings")).status, 401, "Unauthenticated request must fail");
    assert.strictEqual((await callApi("/api/jimyass/listings", { headers: { Authorization: `Bearer ${unverifiedToken}` } })).status, 403, "Unverified email must fail");
    assert.strictEqual((await callApi("/api/jimyass/listings", { headers: { Authorization: `Bearer ${unapprovedToken}` } })).status, 403, "Unapproved user must fail");
    assert.strictEqual((await callApi("/api/jimyass/listings", { headers: { Authorization: `Bearer ${suspendedToken}` } })).status, 403, "Suspended user must fail");
    passed += 4;

    // 2. Session endpoint
    const ownerSession = await (await callApi("/api/jimyass/session", { headers: { Authorization: `Bearer ${ownerToken}` } })).json();
    const buyerSession = await (await callApi("/api/jimyass/session", { headers: { Authorization: `Bearer ${buyer1Token}` } })).json();
    assert.strictEqual(ownerSession.isOwner, true);
    assert.strictEqual(buyerSession.isOwner, false);
    passed += 2;

    // 3. Non-owner cannot create listing (backend enforcement)
    const buyerCreateAttempt = await callApi("/api/jimyass/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Unauthorized Car",
        make: "Porsche",
        model: "911",
        year: 2024,
        price: 150000,
        description: "Should be blocked by backend permissions."
      })
    });
    assert.strictEqual(buyerCreateAttempt.status, 403, "Non-owner listing creation must be rejected");
    passed += 1;

    // 4. Owner creates draft listing + input validation checks
    const invalidCreate = await callApi("/api/jimyass/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "No", make: "X", model: "Y", year: 1800, price: -5, description: "short" })
    });
    assert.strictEqual(invalidCreate.status, 400, "Invalid listing fields must return 400");

    const createDraftRes = await callApi("/api/jimyass/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "2026 JimYass Hyper-GT Acid Spec",
        make: "Porsche",
        model: "911 GT3 RS",
        year: 2026,
        price: 295000,
        currency: "USD",
        mileage: 1200,
        horsepower: 518,
        drivetrain: "RWD",
        fuelType: "Flat-6 NA",
        transmission: "7-Speed PDK",
        exteriorColor: "Acid Lime",
        location: "Stockholm, SE",
        status: "draft",
        featured: true,
        description: "Mint Weissach track package with telemetry logging and carbon brakes.",
        specs: [{ label: "0-100 km/h", value: "3.2 s" }, { label: "Redline", value: "9000 RPM" }]
      })
    });
    assert.strictEqual(createDraftRes.status, 201);
    const createdDraft = await createDraftRes.json();
    const listingId = createdDraft.id;
    assert.strictEqual(createdDraft.listing.status, "draft");
    passed += 3;

    // 5. Draft visibility check: non-owner must not see draft
    const buyerListBeforePub = await (await callApi("/api/jimyass/listings", { headers: { Authorization: `Bearer ${buyer1Token}` } })).json();
    assert.strictEqual(buyerListBeforePub.listings.length, 0, "Buyer must not see unpublished drafts");
    const buyerDetailDraft = await callApi(`/api/jimyass/listings/${listingId}`, { headers: { Authorization: `Bearer ${buyer1Token}` } });
    assert.strictEqual(buyerDetailDraft.status, 404, "Direct draft fetch by non-owner must return 404");
    passed += 2;

    // 6. Photo upload validation & non-owner photo block
    const validPng = makeValidPng();
    const buyerUploadAttempt = await callApi(`/api/jimyass/listings/${listingId}/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "image/png" },
      body: validPng
    });
    assert.strictEqual(buyerUploadAttempt.status, 403, "Non-owner photo upload must return 403");

    const badMimeAttempt = await callApi(`/api/jimyass/listings/${listingId}/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "image/svg+xml" },
      body: Buffer.from("<svg></svg>")
    });
    assert.strictEqual(badMimeAttempt.status, 415, "SVG upload must be rejected");

    const corruptPngAttempt = await callApi(`/api/jimyass/listings/${listingId}/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "image/png" },
      body: Buffer.from("not-a-real-png")
    });
    assert.strictEqual(corruptPngAttempt.status, 400, "Corrupt PNG bytes must be rejected");

    const photo1Res = await callApi(`/api/jimyass/listings/${listingId}/photos?caption=Front%203%2F4`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "image/png" },
      body: validPng
    });
    assert.strictEqual(photo1Res.status, 201);
    const photo1 = (await photo1Res.json()).photo;

    // Draft photo must return 404 to non-owner
    const buyerDraftPhoto = await callApi(`/api/jimyass/photos/${photo1.id}`, {
      headers: { Authorization: `Bearer ${buyer1Token}` }
    });
    assert.strictEqual(buyerDraftPhoto.status, 404, "Draft photo must be hidden from non-owners");

    // Upload 5 more photos (total 6) and confirm 7th is rejected
    for (let i = 0; i < 5; i++) {
      const r = await callApi(`/api/jimyass/listings/${listingId}/photos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "image/png" },
        body: validPng
      });
      assert.strictEqual(r.status, 201);
    }
    const seventhPhoto = await callApi(`/api/jimyass/listings/${listingId}/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "image/png" },
      body: validPng
    });
    assert.strictEqual(seventhPhoto.status, 400, "More than 6 photos must be rejected");
    passed += 7;

    // 7. Non-owner cannot edit, publish, or delete listing
    assert.strictEqual((await callApi(`/api/jimyass/listings/${listingId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ price: 1 })
    })).status, 403);
    assert.strictEqual((await callApi(`/api/jimyass/listings/${listingId}/publish`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "published" })
    })).status, 403);
    assert.strictEqual((await callApi(`/api/jimyass/listings/${listingId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${buyer1Token}` }
    })).status, 403);
    passed += 3;

    // 8. Owner publishes listing + creates a 2nd published listing for search/filter/sort
    const pubRes = await callApi(`/api/jimyass/listings/${listingId}/publish`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "published" })
    });
    assert.strictEqual(pubRes.status, 200);

    const listing2Res = await callApi("/api/jimyass/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "2024 Lucid Air Sapphire",
        make: "Lucid",
        model: "Air Sapphire",
        year: 2024,
        price: 185000,
        currency: "USD",
        mileage: 4500,
        horsepower: 1234,
        drivetrain: "AWD",
        fuelType: "Electric",
        location: "Gothenburg, SE",
        status: "published",
        featured: false,
        description: "Tri-motor electric super-saloon with full track suite."
      })
    });
    assert.strictEqual(listing2Res.status, 201);
    const listing2Id = (await listing2Res.json()).id;

    // Buyer can now fetch photo & browse/filter/sort published listings
    const buyerPhotoRes = await callApi(`/api/jimyass/photos/${photo1.id}`, {
      headers: { Authorization: `Bearer ${buyer1Token}` }
    });
    assert.strictEqual(buyerPhotoRes.status, 200);
    assert.strictEqual(buyerPhotoRes.headers.get("X-Content-Type-Options"), "nosniff");

    const searchLucid = await (await callApi("/api/jimyass/listings?q=Sapphire&fuel=Electric", {
      headers: { Authorization: `Bearer ${buyer1Token}` }
    })).json();
    assert.strictEqual(searchLucid.listings.length, 1);
    assert.strictEqual(searchLucid.listings[0].make, "Lucid");

    const sortPriceAsc = await (await callApi("/api/jimyass/listings?sort=price_asc", {
      headers: { Authorization: `Bearer ${buyer1Token}` }
    })).json();
    assert.strictEqual(sortPriceAsc.listings[0].price, 185000);
    assert.strictEqual(sortPriceAsc.listings[1].price, 295000);
    passed += 5;

    // 9. Comments: create, spam checks, delete permissions, rate limiting
    const spamComment = await callApi(`/api/jimyass/listings/${listingId}/comments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ body: "Great car", website: "http://bot-spam.example" })
    });
    assert.strictEqual(spamComment.status, 400, "Honeypot comment must be rejected");

    const urlSpamComment = await callApi(`/api/jimyass/listings/${listingId}/comments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ body: "Visit https://a.com https://b.com https://c.com" })
    });
    assert.strictEqual(urlSpamComment.status, 400, "Excessive URLs in comment must be rejected");

    const xssCommentText = `<script>alert('xss')</script> Clean Spec!`;
    const c1Res = await callApi(`/api/jimyass/listings/${listingId}/comments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ body: xssCommentText })
    });
    assert.strictEqual(c1Res.status, 201);
    const commentId = (await c1Res.json()).comment.id;

    // Duplicate comment check
    const dupRes = await callApi(`/api/jimyass/listings/${listingId}/comments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ body: xssCommentText })
    });
    assert.strictEqual(dupRes.status, 429, "Duplicate rapid comment must be blocked");

    // Buyer 2 cannot delete Buyer 1's comment
    const buyer2DelAttempt = await callApi(`/api/jimyass/listings/${listingId}/comments/${commentId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${buyer2Token}` }
    });
    assert.strictEqual(buyer2DelAttempt.status, 403);

    // Buyer 1 can delete own comment
    const buyer1Del = await callApi(`/api/jimyass/listings/${listingId}/comments/${commentId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${buyer1Token}` }
    });
    assert.strictEqual(buyer1Del.status, 200);
    passed += 6;

    // 10. Inquiries: validation, anti-spam, privacy, email routing & owner inbox
    const badInq = await callApi(`/api/jimyass/listings/${listingId}/inquiries`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ inquiryType: "buy", message: "hi", company: "bot" })
    });
    assert.strictEqual(badInq.status, 400);

    // Without email transport configured -> deliveryStatus: 'recorded', no owner email leaked
    const inq1Res = await callApi(`/api/jimyass/listings/${listingId}/inquiries`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        inquiryType: "buy",
        offerPrice: 290000,
        preferredContact: "email",
        message: "Interested in immediate purchase inspection this Friday."
      })
    });
    assert.strictEqual(inq1Res.status, 201);
    const inq1Body = await inq1Res.json();
    assert.strictEqual(inq1Body.deliveryStatus, "recorded");
    assert.ok(!JSON.stringify(inq1Body).includes("private-owner-secret@example.com"), "Owner email must NEVER appear in response");

    // Cooldown on same listing within 60s
    const inqCooldown = await callApi(`/api/jimyass/listings/${listingId}/inquiries`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer1Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        inquiryType: "quote",
        message: "Sending a second immediate request for the same car."
      })
    });
    assert.strictEqual(inqCooldown.status, 429, "Per-listing inquiry cooldown must trigger");

    // With OWNER_EMAIL_SENDER configured -> routes server-side cleanly
    const envWithSender = {
      ...env,
      OWNER_EMAIL_SENDER: {
        async send(mail) {
          sentEmails.push(mail);
        }
      }
    };
    const inq2Res = await callApi(`/api/jimyass/listings/${listing2Id}/inquiries`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyer2Token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        inquiryType: "quote",
        offerPrice: 180000,
        preferredContact: "either",
        message: "Could you share a delivered quote for Gothenburg?"
      })
    }, envWithSender);
    assert.strictEqual(inq2Res.status, 201);
    const inq2Body = await inq2Res.json();
    assert.strictEqual(inq2Body.deliveryStatus, "sent");
    assert.strictEqual(sentEmails.length, 1);
    assert.strictEqual(sentEmails[0].to, "private-owner-secret@example.com");
    assert.strictEqual(sentEmails[0].replyTo, "buyer2@example.com");
    assert.ok(!JSON.stringify(inq2Body).includes("private-owner-secret@example.com"), "Owner email must remain hidden from buyer");

    // Buyer cannot access owner inbox
    const buyerInboxAttempt = await callApi("/api/jimyass/owner/inquiries", {
      headers: { Authorization: `Bearer ${buyer1Token}` }
    });
    assert.strictEqual(buyerInboxAttempt.status, 403);

    // Buyer sees only their own sent inquiries (never Buyer 2's)
    const buyer1MyInq = await (await callApi("/api/jimyass/my-inquiries", {
      headers: { Authorization: `Bearer ${buyer1Token}` }
    })).json();
    assert.strictEqual(buyer1MyInq.inquiries.length, 1);
    assert.ok(!JSON.stringify(buyer1MyInq).includes("buyer2@example.com"));

    // Owner inbox shows both inquiries and allows status update
    const ownerInbox = await (await callApi("/api/jimyass/owner/inquiries", {
      headers: { Authorization: `Bearer ${ownerToken}` }
    })).json();
    assert.strictEqual(ownerInbox.inquiries.length, 2);

    const statusUpdate = await callApi(`/api/jimyass/inquiries/${inq1Body.inquiryId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "reviewed" })
    });
    assert.strictEqual(statusUpdate.status, 200);
    passed += 11;

    // 11. Owner edit & delete listing cascades cleanly
    const editRes = await callApi(`/api/jimyass/listings/${listingId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ price: 289000 })
    });
    assert.strictEqual(editRes.status, 200);
    assert.strictEqual((await editRes.json()).listing.price, 289000);

    const delListingRes = await callApi(`/api/jimyass/listings/${listingId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert.strictEqual(delListingRes.status, 200);
    assert.strictEqual((await callApi(`/api/jimyass/photos/${photo1.id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` }
    })).status, 404, "Deleting listing must delete its photos");
    passed += 3;

    console.log(`=== JIMYASS 06 BACKEND SUITE COMPLETE: ${passed} / ${passed} PASSED ===`);
  } finally {
    global.fetch = originalFetch;
  }
})();
