-- Additive migration. Preserve all prior groups, posts and contribution records.
ALTER TABLE equb_groups ADD COLUMN currency TEXT NOT NULL DEFAULT 'UNSPECIFIED';
ALTER TABLE equb_groups ADD COLUMN first_round_date TEXT;
CREATE TABLE IF NOT EXISTS equb_rotation_votes (
  group_id TEXT NOT NULL REFERENCES equb_groups(id) ON DELETE CASCADE,
  cycle INTEGER NOT NULL,
  uid TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(group_id, cycle, uid)
);
