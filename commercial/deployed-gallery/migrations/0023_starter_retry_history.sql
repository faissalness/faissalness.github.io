-- Preserve all original expired, explicitly retried orders; never replace payment-bearing rows.
CREATE TABLE IF NOT EXISTS starter_order_history (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL, created_at INTEGER NOT NULL,
 terms_version TEXT NOT NULL, terms_text TEXT NOT NULL,
 amount_minor INTEGER NOT NULL CHECK(amount_minor=700), currency TEXT NOT NULL CHECK(currency='usd'),
 session_id TEXT NOT NULL UNIQUE, checkout_url TEXT, status TEXT NOT NULL CHECK(status='expired'),
 paid_at INTEGER CHECK(paid_at IS NULL), billing_country TEXT, last_checked INTEGER,
 archived_at INTEGER NOT NULL, late_review INTEGER NOT NULL DEFAULT 0 CHECK(late_review IN (0,1)),
 late_paid_verified INTEGER NOT NULL DEFAULT 0 CHECK(late_paid_verified IN (0,1)),
 late_checked_at INTEGER, late_reason TEXT CHECK(late_reason IS NULL OR late_reason IN ('provider_changed','provider_unverified','late_paid','refund_or_dispute'))
);
CREATE INDEX IF NOT EXISTS starter_order_history_uid ON starter_order_history(uid,late_review);
