-- Bounded editable presentation metadata; no changes to products, payments or rentals.
CREATE TABLE IF NOT EXISTS owner_content (
  area TEXT NOT NULL CHECK(area IN ('museum','shop','site')),
  item_id TEXT NOT NULL,
  current_json TEXT NOT NULL CHECK(length(current_json)<=355000),
  previous_json TEXT NOT NULL CHECK(length(previous_json)<=355000),
  revision INTEGER NOT NULL CHECK(revision>0),
  changed_at INTEGER NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('save','hide','show','reset','undo')),
  PRIMARY KEY(area,item_id)
);
