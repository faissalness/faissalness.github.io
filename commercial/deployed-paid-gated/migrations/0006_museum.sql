-- Isolated D1 only. One active reservation per slot and per verified renter.
CREATE TABLE IF NOT EXISTS museum_rentals (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, uid TEXT NOT NULL,
 slot_id INTEGER NOT NULL CHECK(slot_id BETWEEN 1 AND 3),
 sku TEXT NOT NULL DEFAULT 'museum_slot_rental' CHECK(sku='museum_slot_rental'),
 price_minor INTEGER NOT NULL DEFAULT 500 CHECK(price_minor=500),
 currency TEXT NOT NULL DEFAULT 'usd' CHECK(currency='usd'),
 term_days INTEGER NOT NULL DEFAULT 30 CHECK(term_days=30),
 status TEXT NOT NULL CHECK(status IN ('reserved','submitted','approved','checkout_pending','displaying','rejected','expired','refund_review','dispute_review','refunded')),
 reserved_at INTEGER NOT NULL, reservation_expires_at INTEGER NOT NULL,
 terms_version TEXT NOT NULL, accepted_terms_text TEXT NOT NULL, customer_territory TEXT NOT NULL,
 caption TEXT, mime_type TEXT, image_base64 TEXT, rights_confirmed INTEGER NOT NULL DEFAULT 0,
 moderated_at INTEGER, moderation_reason TEXT, checkout_expires_at INTEGER,
 stripe_session TEXT UNIQUE, stripe_url TEXT, provider_status TEXT, last_checked_at INTEGER,
 paid_at INTEGER, ends_at INTEGER, withdrawal_requested INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS museum_slot_active ON museum_rentals(slot_id)
 WHERE status IN ('reserved','submitted','approved','checkout_pending','displaying','refund_review','dispute_review');
CREATE UNIQUE INDEX IF NOT EXISTS museum_renter_active ON museum_rentals(uid)
 WHERE status IN ('reserved','submitted','approved','checkout_pending','displaying','refund_review','dispute_review');
CREATE INDEX IF NOT EXISTS museum_pending ON museum_rentals(status,last_checked_at);

-- Primary exhibit images stay in existing D1, bounded by 20 rows of 256 KiB binary each.
CREATE TABLE IF NOT EXISTS museum_exhibits (
 id TEXT PRIMARY KEY, caption TEXT NOT NULL, mime_type TEXT NOT NULL CHECK(mime_type IN ('image/png','image/jpeg','image/webp')),
 image_base64 TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS museum_rate_limits (
 uid TEXT NOT NULL, action TEXT NOT NULL, day INTEGER NOT NULL, count INTEGER NOT NULL,
 PRIMARY KEY(uid,action,day)
);
