-- Gross confirmed receipts only. Immutable unique provider invoice/session references, no buyer address or secrets.
CREATE TABLE IF NOT EXISTS merchant_receipts (
 provider_ref TEXT PRIMARY KEY, order_id TEXT NOT NULL, sku TEXT NOT NULL CHECK(sku IN ('studio_annual_page','museum_slot_rental')),
 amount_minor INTEGER NOT NULL CHECK(amount_minor IN (500,1000)), currency TEXT NOT NULL CHECK(currency='usd'),
 buyer_billing_country TEXT, initial_billing_country TEXT, period_start INTEGER, period_end INTEGER,
 recorded_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS merchant_receipts_order ON merchant_receipts(order_id,recorded_at);
