-- Only rate limits and public-draft fingerprints: no email, OTP, API token, or provider credential.
CREATE TABLE studio_external_attempts(
 uid TEXT PRIMARY KEY NOT NULL, day INTEGER NOT NULL, requests INTEGER NOT NULL,
 last_request INTEGER NOT NULL, challenge TEXT NOT NULL, fingerprint TEXT NOT NULL,
 expires INTEGER NOT NULL, attempts INTEGER NOT NULL
);
CREATE INDEX studio_external_day ON studio_external_attempts(day);
