ALTER TABLE merchant_orders ADD COLUMN site_ref TEXT;
ALTER TABLE merchant_orders ADD COLUMN terms_version TEXT;
ALTER TABLE merchant_orders ADD COLUMN capacity_ref TEXT;
-- Never collect two publication payments for the same site, even when keys differ.
CREATE UNIQUE INDEX IF NOT EXISTS merchant_publication_site ON merchant_orders(uid,site_ref) WHERE sku='publish';
