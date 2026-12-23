CREATE TABLE IF NOT EXISTS merchant_orders (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL, request_key TEXT NOT NULL,
 sku TEXT NOT NULL, pages INTEGER NOT NULL, subtotal INTEGER NOT NULL,
 currency TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','paid')), stripe_session TEXT UNIQUE,
 stripe_url TEXT, paid_event TEXT UNIQUE, created_at INTEGER NOT NULL,
 paid_at INTEGER, UNIQUE(uid,request_key)
);
CREATE INDEX IF NOT EXISTS merchant_orders_uid ON merchant_orders(uid);
