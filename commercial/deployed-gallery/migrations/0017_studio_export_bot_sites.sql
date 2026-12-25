-- Dedicated immutable site keys for independent publication assistants; preserve legacy 0012 rows/URLs.
CREATE TABLE IF NOT EXISTS studio_export_bot_sites (
 uid TEXT NOT NULL,
 site_key TEXT NOT NULL CHECK(length(site_key) BETWEEN 2 AND 64),
 public_id TEXT UNIQUE,
 snapshot TEXT,
 revision INTEGER NOT NULL CHECK(revision>0),
 changed INTEGER NOT NULL,
 day INTEGER NOT NULL,
 saves INTEGER NOT NULL CHECK(saves BETWEEN 1 AND 12),
 PRIMARY KEY(uid,site_key),
 CHECK ((public_id IS NULL AND snapshot IS NULL) OR
   (public_id IS NOT NULL AND length(public_id)=34 AND snapshot IS NOT NULL AND length(CAST(snapshot AS BLOB))<=24576))
) WITHOUT ROWID;
