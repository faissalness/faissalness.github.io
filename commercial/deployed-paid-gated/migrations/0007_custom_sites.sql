CREATE TABLE IF NOT EXISTS fj_custom_site_requests (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  business_name TEXT NOT NULL,
  pages INTEGER NOT NULL CHECK(pages BETWEEN 1 AND 100),
  domain_preference TEXT NOT NULL CHECK(domain_preference IN ('.com','.org','other','none')),
  desired_domain TEXT NOT NULL DEFAULT '',
  hosting_preference TEXT NOT NULL CHECK(hosting_preference IN ('quote','own','undecided')),
  brief TEXT NOT NULL,
  contact_email TEXT NOT NULL DEFAULT '',
  contact_consent INTEGER NOT NULL DEFAULT 0 CHECK(contact_consent IN (0,1)),
  terms_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed','quoted','closed')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS fj_custom_site_requests_owner ON fj_custom_site_requests(uid,created_at);
CREATE INDEX IF NOT EXISTS fj_custom_site_requests_created ON fj_custom_site_requests(created_at);
