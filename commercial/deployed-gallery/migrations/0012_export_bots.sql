-- One bounded slot per account. Disable clears all public content and revokes the ID.
CREATE TABLE studio_export_bots (
 uid TEXT PRIMARY KEY NOT NULL,
 public_id TEXT UNIQUE,
 snapshot TEXT,
 revision INTEGER NOT NULL CHECK(revision>0),
 changed INTEGER NOT NULL,
 day INTEGER NOT NULL,
 saves INTEGER NOT NULL CHECK(saves BETWEEN 1 AND 12),
 CHECK ((public_id IS NULL AND snapshot IS NULL) OR
   (public_id IS NOT NULL AND length(public_id)=34 AND snapshot IS NOT NULL AND length(CAST(snapshot AS BLOB))<=24576))
) WITHOUT ROWID;
