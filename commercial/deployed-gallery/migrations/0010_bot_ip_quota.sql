ALTER TABLE fj_bot_usage ADD COLUMN ip_hash TEXT;
CREATE INDEX IF NOT EXISTS fj_bot_usage_ip ON fj_bot_usage(day, ip_hash);
