CREATE TABLE IF NOT EXISTS studio_sites (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
 project TEXT NOT NULL, terms_version TEXT NOT NULL, free_slot INTEGER NOT NULL CHECK(free_slot IN (0,1)),
 state TEXT NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','published','suspended')),
 created_at INTEGER NOT NULL, published_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS studio_one_free ON studio_sites(uid) WHERE free_slot=1;
CREATE INDEX IF NOT EXISTS studio_owner ON studio_sites(uid);
