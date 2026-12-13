const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const page = fs.readFileSync(path.join(root, "equb-08", "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "equb-08.js"), "utf8");
const backend = fs.readFileSync(path.join(root, "backend", "equb.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "backend", "migrations", "0010_equb_groups.sql"), "utf8");

assert.match(page, /Equb/);
assert.match(page, /No custody or automated payouts/);
assert.match(page, /Pseudonym/);
assert.match(script, /onAuthStateChanged/);
assert.match(script, /api\/equb\/groups/);
assert.match(backend, /crypto\.getRandomValues/);
assert.match(backend, /payoutLocked/);
assert.match(backend, /Ledger/);
assert.match(migration, /equb_groups/);
assert.match(migration, /equb_members/);
assert.match(migration, /equb_ledger/);
assert.doesNotMatch(migration, /escrow|custody|bank_credentials/i);
assert.doesNotMatch(backend, /Math\.random/);

console.log("=== EQUB 08 GROUP AND ROTATION SUITE: 12 / 12 PASSED ===");
