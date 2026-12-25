-- Only pending public drafts. Approved sites use the existing studio_sites table.
CREATE TABLE studio_free_reviews(
 uid TEXT PRIMARY KEY NOT NULL,
 id TEXT NOT NULL UNIQUE,
 slug TEXT NOT NULL,
 project TEXT,
 terms TEXT NOT NULL,
 created INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','declined','withdrawn')),
 CHECK((state='pending' AND project IS NOT NULL AND length(CAST(project AS BLOB))<=65536)
    OR (state<>'pending' AND project IS NULL))
);
CREATE INDEX studio_review_age ON studio_free_reviews(created);
