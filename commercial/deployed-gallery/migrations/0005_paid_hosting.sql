-- Additive only to isolated Studio database. Existing free page expiry remains 30 days.
ALTER TABLE merchant_orders ADD COLUMN hosting_days INTEGER;
ALTER TABLE merchant_orders ADD COLUMN provider_status TEXT;
ALTER TABLE merchant_orders ADD COLUMN last_checked_at INTEGER;
ALTER TABLE studio_sites ADD COLUMN hosting_expires_at INTEGER;
CREATE INDEX IF NOT EXISTS merchant_reconcile_pending ON merchant_orders(status,last_checked_at);
ALTER TABLE merchant_orders ADD COLUMN accepted_terms_text TEXT;
ALTER TABLE merchant_orders ADD COLUMN customer_territory TEXT;
ALTER TABLE merchant_orders ADD COLUMN billing_kind TEXT;
ALTER TABLE merchant_orders ADD COLUMN stripe_subscription TEXT;
ALTER TABLE merchant_orders ADD COLUMN paid_period_start INTEGER;
ALTER TABLE merchant_orders ADD COLUMN paid_period_end INTEGER;
ALTER TABLE merchant_orders ADD COLUMN invoice_id TEXT;
ALTER TABLE merchant_orders ADD COLUMN cancel_at_period_end INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS merchant_subscription_unique ON merchant_orders(stripe_subscription) WHERE stripe_subscription IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS merchant_invoice_unique ON merchant_orders(invoice_id) WHERE invoice_id IS NOT NULL;
