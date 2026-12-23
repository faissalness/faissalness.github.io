CREATE TABLE IF NOT EXISTS fj_bot_usage (
  id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS fj_bot_usage_day ON fj_bot_usage(day);
CREATE INDEX IF NOT EXISTS fj_bot_usage_user ON fj_bot_usage(day, subject_hash);
CREATE INDEX IF NOT EXISTS fj_bot_usage_recent ON fj_bot_usage(subject_hash, created_at);
