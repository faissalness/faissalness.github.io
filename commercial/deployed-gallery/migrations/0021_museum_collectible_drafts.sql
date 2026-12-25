-- Private owner drafts only. No relation to orders, payments, tokens, gallery or rentals.
CREATE TABLE IF NOT EXISTS museum_collectible_drafts (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 80),
  description TEXT NOT NULL CHECK(length(description)<=500),
  proposed_minor INTEGER CHECK(proposed_minor BETWEEN 1 AND 1000000),
  currency TEXT NOT NULL CHECK(currency IN ('USD','EUR','SEK')),
  mime_type TEXT NOT NULL CHECK(mime_type IN ('image/png','image/jpeg','image/webp')),
  image_base64 TEXT NOT NULL CHECK(length(image_base64)<=349528),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
