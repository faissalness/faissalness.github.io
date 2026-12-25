-- Private preview availability and cart; explicitly consented public display only.
ALTER TABLE museum_collectible_drafts ADD COLUMN preview_quantity INTEGER NOT NULL DEFAULT 1 CHECK(preview_quantity BETWEEN 0 AND 99);
CREATE TABLE IF NOT EXISTS museum_collectible_preview_cart (
 draft_id TEXT PRIMARY KEY NOT NULL REFERENCES museum_collectible_drafts(id) ON DELETE CASCADE,
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 99),
 updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS museum_collectible_showcase (
 public_id TEXT PRIMARY KEY NOT NULL,
 draft_id TEXT NOT NULL UNIQUE REFERENCES museum_collectible_drafts(id) ON DELETE CASCADE,
 approved_revision INTEGER NOT NULL CHECK(approved_revision>0),
 approved_at INTEGER NOT NULL
);
