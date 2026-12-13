-- Copyright (c) 2026 FJ. All Rights Reserved.
-- Equb 08 coordination groups and ledgers. This migration stores no real-money custodian data.

CREATE TABLE IF NOT EXISTS equb_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  creator_uid TEXT NOT NULL,
  admin_uid TEXT NOT NULL,
  contribution INTEGER NOT NULL CHECK (contribution > 0),
  schedule TEXT NOT NULL CHECK (schedule IN ('daily','weekly','monthly')),
  max_members INTEGER NOT NULL CHECK (max_members BETWEEN 2 AND 100),
  password_hash TEXT,
  rules TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','locked','completed','cancelled')),
  cycle INTEGER NOT NULL DEFAULT 1,
  payout_order TEXT NOT NULL DEFAULT '[]',
  payout_locked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS equb_groups_status ON equb_groups(status, created_at DESC);

CREATE TABLE IF NOT EXISTS equb_members (
  group_id TEXT NOT NULL REFERENCES equb_groups(id) ON DELETE CASCADE,
  uid TEXT NOT NULL,
  pseudonym TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'pending',
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, uid)
);
CREATE INDEX IF NOT EXISTS equb_members_status ON equb_members(group_id, status);

CREATE TABLE IF NOT EXISTS equb_posts (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES equb_groups(id) ON DELETE CASCADE,
  uid TEXT NOT NULL,
  pseudonym TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS equb_posts_group ON equb_posts(group_id, created_at DESC);

CREATE TABLE IF NOT EXISTS equb_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES equb_posts(id) ON DELETE CASCADE,
  uid TEXT NOT NULL,
  pseudonym TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS equb_ledger (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES equb_groups(id) ON DELETE CASCADE,
  cycle INTEGER NOT NULL,
  round INTEGER NOT NULL,
  payer_uid TEXT NOT NULL,
  payer_pseudonym TEXT NOT NULL,
  recipient_uid TEXT,
  recipient_pseudonym TEXT,
  amount INTEGER NOT NULL,
  evidence TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  acknowledged_by TEXT,
  confirmed_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(group_id, cycle, round, payer_uid)
);
CREATE INDEX IF NOT EXISTS equb_ledger_group ON equb_ledger(group_id, cycle, round);
