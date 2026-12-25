-- Private, opt-in creator inbox; no defaults, no message/public profile content or credentials in proof registry.
CREATE TABLE IF NOT EXISTS studio_site_message_settings(
 scope TEXT PRIMARY KEY NOT NULL,
 owner_uid TEXT NOT NULL,
 site_ref TEXT NOT NULL,
 enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
 revision INTEGER NOT NULL CHECK(revision>0),
 changed_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS studio_message_settings_owner ON studio_site_message_settings(owner_uid);
CREATE TABLE IF NOT EXISTS studio_external_publications(
 scope TEXT PRIMARY KEY NOT NULL,
 owner_uid TEXT NOT NULL,
 provider TEXT NOT NULL CHECK(provider IN('pages','github','netlify','boomurl')),
 slug TEXT NOT NULL,
 url TEXT NOT NULL CHECK(length(url)<=512),
 marker TEXT NOT NULL CHECK(length(marker)=64),
 share_enabled INTEGER NOT NULL CHECK(share_enabled IN(0,1)),
 directions_enabled INTEGER NOT NULL CHECK(directions_enabled IN(0,1)),
 public_title TEXT NOT NULL CHECK(length(public_title)<=80),
 public_location TEXT NOT NULL CHECK(length(public_location)<=160),
 verified_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS studio_site_messages(
 id TEXT PRIMARY KEY NOT NULL,
 scope TEXT NOT NULL,
 owner_uid TEXT NOT NULL,
 name TEXT NOT NULL CHECK(length(name)<=80),
 reply_contact TEXT NOT NULL CHECK(length(reply_contact)<=120),
 message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 700),
 state TEXT NOT NULL DEFAULT 'unread' CHECK(state IN('unread','read','archived')),
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS studio_messages_scope ON studio_site_messages(scope,created_at);
CREATE INDEX IF NOT EXISTS studio_messages_expiry ON studio_site_messages(expires_at);
-- Cheap rate reservation before external readback; HMAC hashes only, expire daily.
CREATE TABLE IF NOT EXISTS studio_message_attempts(
 id TEXT PRIMARY KEY NOT NULL,
 scope TEXT NOT NULL,
 sender_hash TEXT NOT NULL CHECK(length(sender_hash)=64),
 ip_hash TEXT CHECK(ip_hash IS NULL OR length(ip_hash)=64),
 created_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS studio_message_attempts_sender ON studio_message_attempts(sender_hash,created_at);
CREATE INDEX IF NOT EXISTS studio_message_attempts_ip ON studio_message_attempts(ip_hash,created_at);
CREATE INDEX IF NOT EXISTS studio_message_attempts_time ON studio_message_attempts(created_at);
