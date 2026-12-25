-- Ephemeral readback rate state. No provider URL, credentials, claim token or project content.
CREATE TABLE IF NOT EXISTS studio_external_verifications (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL,
 checked_at INTEGER NOT NULL, checks INTEGER NOT NULL DEFAULT 0 CHECK(checks>=0 AND checks<=12)
);
CREATE INDEX IF NOT EXISTS studio_external_verifications_expiry ON studio_external_verifications(expires);
