-- Add optional attribution metadata without touching existing exhibit or rental records.
ALTER TABLE museum_exhibits ADD COLUMN credit TEXT;
ALTER TABLE museum_exhibits ADD COLUMN source_url TEXT;
ALTER TABLE museum_exhibits ADD COLUMN license_url TEXT;
