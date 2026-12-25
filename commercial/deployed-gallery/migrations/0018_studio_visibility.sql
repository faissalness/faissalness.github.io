-- Keep ownership visibility separate from moderation, entitlement and capacity.
-- Existing publications keep their current visibility; no historical rows are rewritten.
ALTER TABLE studio_sites ADD COLUMN owner_hidden_at INTEGER CHECK(owner_hidden_at IS NULL OR owner_hidden_at>0);
ALTER TABLE studio_sites ADD COLUMN visibility_revision INTEGER NOT NULL DEFAULT 0 CHECK(visibility_revision>=0);
