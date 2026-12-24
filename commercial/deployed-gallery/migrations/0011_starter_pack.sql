CREATE TABLE IF NOT EXISTS starter_orders (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL,
 terms_version TEXT NOT NULL, terms_text TEXT NOT NULL,
 amount_minor INTEGER NOT NULL CHECK(amount_minor=700), currency TEXT NOT NULL CHECK(currency='usd'),
 session_id TEXT UNIQUE, checkout_url TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','expired','review')),
 paid_at INTEGER, billing_country TEXT, last_checked INTEGER
);
CREATE INDEX IF NOT EXISTS starter_orders_state ON starter_orders(status,last_checked);
