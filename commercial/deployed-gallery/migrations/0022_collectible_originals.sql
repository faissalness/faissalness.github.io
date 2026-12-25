-- Add private original bytes while keeping all existing draft thumbnails intact.
ALTER TABLE museum_collectible_drafts ADD COLUMN original_upload_id TEXT;
CREATE TABLE IF NOT EXISTS museum_collectible_uploads (
 id TEXT PRIMARY KEY NOT NULL,
 draft_id TEXT NOT NULL,
 expected_revision INTEGER NOT NULL CHECK(expected_revision>=0),
 mime_type TEXT NOT NULL CHECK(mime_type IN ('image/png','image/jpeg','image/webp')),
 size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 24 AND 8388608),
 chunk_count INTEGER NOT NULL CHECK(chunk_count BETWEEN 1 AND 43),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64),
 expires_at INTEGER NOT NULL,
 committed INTEGER NOT NULL DEFAULT 0 CHECK(committed IN (0,1))
);
CREATE TABLE IF NOT EXISTS museum_collectible_chunks (
 upload_id TEXT NOT NULL REFERENCES museum_collectible_uploads(id) ON DELETE CASCADE,
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 42),
 size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 196608),
 data_base64 TEXT NOT NULL CHECK(length(data_base64)<=262144),
 PRIMARY KEY(upload_id,position)
);
