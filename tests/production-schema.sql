CREATE TABLE IF NOT EXISTS equb_sequence (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  next_number INTEGER NOT NULL
);
INSERT OR IGNORE INTO equb_sequence (id,next_number) VALUES (1,1);

CREATE TABLE IF NOT EXISTS equb_groups (
  id TEXT PRIMARY KEY,
  sequence_number INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  contribution_amount INTEGER NOT NULL CHECK (contribution_amount >= 1),
  currency TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly')),
  max_members INTEGER NOT NULL CHECK (max_members >= 2),
  creator_uid TEXT NOT NULL,
  admin_uid TEXT NOT NULL,
  passphrase_salt_hex TEXT NOT NULL,
  passphrase_hash_hex TEXT NOT NULL,
  passphrase_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'forming',
  cycle_number INTEGER NOT NULL DEFAULT 1,
  deadline_at INTEGER,
  locked_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS equb_members (
  group_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  alias TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','member')),
  status TEXT NOT NULL CHECK (status IN ('pending','active','removed')),
  terms_version TEXT,
  terms_accepted_at INTEGER,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, uid)
);
CREATE INDEX IF NOT EXISTS equb_members_status ON equb_members(group_id,status);

CREATE TABLE IF NOT EXISTS equb_membership_logs (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  target_uid TEXT,
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS equb_cycles (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  cycle_number INTEGER NOT NULL,
  round_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('forming','locked','due','awaiting_payout','completed','cancelled')),
  draw_commitment TEXT,
  draw_seed TEXT,
  draw_committed_at INTEGER,
  draw_revealed_at INTEGER,
  rotation_json TEXT NOT NULL DEFAULT '[]',
  deadline_at INTEGER,
  round_amount INTEGER NOT NULL DEFAULT 0,
  external_fee_amount INTEGER NOT NULL DEFAULT 0,
  net_payout_amount INTEGER NOT NULL DEFAULT 0,
  recipient_uid TEXT,
  payout_status TEXT NOT NULL DEFAULT 'not_started',
  payout_evidence TEXT,
  reset_vote_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(group_id, cycle_number)
);

CREATE TABLE IF NOT EXISTS equb_contributions (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  cycle_number INTEGER NOT NULL,
  round_number INTEGER NOT NULL,
  uid TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','proof_submitted','confirmed','disputed','adjusted')),
  receipt_ref TEXT,
  evidence TEXT,
  fee_amount INTEGER NOT NULL DEFAULT 0,
  adjustment_amount INTEGER NOT NULL DEFAULT 0,
  submitted_at INTEGER,
  confirmed_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(group_id, cycle_number, round_number, uid)
);

CREATE TABLE IF NOT EXISTS equb_ledger (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  cycle_number INTEGER NOT NULL,
  round_number INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  actor_uid TEXT,
  subject_uid TEXT,
  amount INTEGER NOT NULL DEFAULT 0,
  fee_amount INTEGER NOT NULL DEFAULT 0,
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS equb_ledger_group ON equb_ledger(group_id,cycle_number,round_number,created_at);

CREATE TABLE IF NOT EXISTS equb_posts (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  author_uid TEXT NOT NULL,
  author_alias TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('post','comment')),
  parent_id TEXT,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS equb_posts_room ON equb_posts(group_id,created_at);

