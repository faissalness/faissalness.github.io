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

// Exercise the actual SQL and request handlers, not just source patterns.
async function integration() {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec(migration);
  db.exec(fs.readFileSync(path.join(root,'backend','migrations','0011_equb_community.sql'),'utf8'));
  const env = { DB: {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() { return db.prepare(sql).get(...args); },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { return { meta: db.prepare(sql).run(...args) }; }
      };
    },
    async batch(statements) {
      db.exec("BEGIN");
      try { const results = []; for (const statement of statements) results.push(await statement.run()); db.exec("COMMIT"); return results; }
      catch (error) { db.exec("ROLLBACK"); throw error; }
    }
  }};
  const { handleEqubRequest } = await import("data:text/javascript;base64," + Buffer.from(backend).toString("base64"));
  let checks = 0;
  async function req(uid, route, method = "GET", data, expected = 200) {
    const url = new URL("https://example.test/api/equb" + route);
    const request = new Request(url, { method, ...(data === undefined ? {} : {body:JSON.stringify(data), headers:{"content-type":"application/json"}}) });
    const result = await handleEqubRequest(request, env, url, {}, {
      readIdentity: async () => uid ? {sub:uid,email_verified:true} : null,
      accountIsActive: async id => id !== "inactive"
    });
    const body = await result.json();
    assert.equal(result.status, expected, JSON.stringify(body));
    checks++;
    return body;
  }
  await req(null, "/groups", "GET", undefined, 401);
  await req("inactive", "/groups", "GET", undefined, 403);
  const a = "alice", b = "bob", c = "carol", d = "david";
  const created = await req(a, "/groups", "POST", {name:"Circle", contribution:500, schedule:"monthly", maxMembers:2, pseudonym:"A", password:"sample room phrase", rules:"Private rules"}, 201);
  const route = "/groups/" + created.group.id;
  assert.equal(created.group.number,1);assert.equal(created.group.currency,"ETB");
  await req(a,"/groups","POST",{name:"No pass",contribution:50,schedule:"monthly",maxMembers:2},400);
  const two=await req(a,"/groups","POST",{name:"Another",contribution:50,schedule:"weekly",maxMembers:3,password:"sample room phrase",currency:"SEK"},201);
  assert.equal(two.group.number,2);assert.equal(two.group.currency,"SEK");
  await req(a, "/groups", "POST", null, 400);
  await req(a, "/groups", "POST", {name:"x".repeat(33000)}, 400);
  assert.equal((await req(a,"/groups")).groups[0].members[0].uid, a);
  assert.deepEqual((await req(c,"/groups")).groups[0].members, []);
  const hidden = (await req(c, route)).group;
  assert.equal(hidden.adminUid, null); assert.equal(hidden.rules, ""); assert.deepEqual(hidden.members, []);
  assert.equal(hidden.approvedCount, 1); assert.equal(hidden.realMoneyEnabled,false);
  await req(b, route+"/join", "POST", {password:"wrong"},403);
  const pending = (await req(b,route+"/join","POST",{password:"sample room phrase",pseudonym:"B"})).group;
  assert.deepEqual(pending.members.map(m=>m.uid),[b]); assert.deepEqual(pending.payoutOrder,[]);
  await req(c,route+"/join","POST",{password:"sample room phrase",pseudonym:"C"});
  await req(c,route+"/members/"+b+"/approve","POST",undefined,403);
  await req(a,route+"/members/"+c+"/transfer","POST",undefined,409);
  await req(a,route+"/members/missing/transfer","POST",undefined,404);
  await req(a,route+"/members/"+a+"/remove","POST",undefined,409);
  await req(a,route+"/members/"+b+"/approve","POST");
  await req(a,route+"/members/"+c+"/approve","POST",undefined,409);
  await req(d,route+"/join","POST",{password:"sample room phrase"},409);
  await req(b,route+"/ledger","POST",{cycle:1,round:1,evidence:"external"},409);
  await req(a,route+"/members/"+b+"/transfer","POST");
  await req(a,route+"/lock","POST",undefined,403);
  const locked = (await req(b,route+"/lock","POST")).group;
  assert.equal(locked.payoutOrder.length,2);
  await req(b,route+"/lock","POST",undefined,409);
  assert.deepEqual((await req(b,route)).group.payoutOrder,locked.payoutOrder);
  assert.deepEqual((await req(c,route)).group.payoutOrder,[]);
  await req(c,route+"/ledger","GET",undefined,403);
  await req(c,route+"/posts","GET",undefined,403);
  await req(b,route+"/members/"+c+"/approve","POST",undefined,409);
  const recipient = locked.payoutOrder[0]; const payer = locked.payoutOrder[1];
  await req(payer,route+"/ledger","POST",{cycle:2,round:1,evidence:"external"},400);
  await req(payer,route+"/ledger","POST",{cycle:1,round:9,evidence:"external"},400);
  await req(recipient,route+"/ledger","POST",{cycle:1,round:1,evidence:"external"},400);
  await req(payer,route+"/ledger","POST",{cycle:1,round:1,evidence:"external",recipientUid:c},400);
  await req(payer,route+"/ledger","POST",{cycle:1,round:1,evidence:"external reference",recipientPseudonym:"forged"},201);
  await req(payer,route+"/ledger","POST",{cycle:1,round:1,evidence:"replacement"},409);
  const entries = (await req(recipient,route+"/ledger")).ledger;
  assert.equal(entries.length,1); assert.equal(entries[0].recipient_uid,recipient); assert.equal(entries[0].recipient_pseudonym,recipient===a?"A":"B");
  assert.equal(entries[0].amount,500); assert.equal(entries[0].evidence,"external reference");
  const ack = route+"/ledger/"+entries[0].id+"/acknowledge";
  await req(payer,ack,"POST",undefined,403); await req(c,ack,"POST",undefined,403);
  await req(recipient,ack,"POST"); await req(recipient,ack,"POST",undefined,409);
  assert.equal((await req(payer,route+"/ledger")).ledger[0].status,"confirmed");
  await req(payer,route+"/posts","POST",{body:"Hello"},201);
  assert.equal((await req(recipient,route+"/posts")).posts[0].body,"Hello");
  const post=(await req(recipient,route+"/posts")).posts[0];
  const comments=route+"/posts/"+post.id+"/comments";
  await req(c,comments,"GET",undefined,403);
  await req(recipient,comments,"POST",{body:"Thanks"},201);
  assert.equal((await req(payer,comments)).comments[0].body,"Thanks");
  await req(c,route+"/reset-vote","POST",undefined,403);
  await req(a,route+"/next-cycle","POST",undefined,403);
  await req(b,route+"/next-cycle","POST",undefined,409);
  await req(recipient,route+"/ledger","POST",{cycle:1,round:2,evidence:"external 2"},201);
  const secondEntry=(await req(payer,route+"/ledger")).ledger.find(e=>e.round===2);
  await req(payer,route+"/ledger/"+secondEntry.id+"/acknowledge","POST");
  const next=await req(b,route+"/next-cycle","POST");assert.equal(next.cycle,2);assert.equal(next.reset,false);
  assert.deepEqual((await req(b,route)).group.payoutOrder,locked.payoutOrder);
  await req(payer,route+"/ledger","POST",{cycle:1,round:1,evidence:"obsolete"},400);
  await req(a,route+"/reset-vote","POST"); await req(b,route+"/reset-vote","POST");
  await req(payer,route+"/ledger","POST",{cycle:2,round:1,evidence:"external 3"},201);
  await req(recipient,route+"/ledger","POST",{cycle:2,round:2,evidence:"external 4"},201);
  const cycle2=(await req(a,route+"/ledger")).ledger.filter(e=>e.cycle===2);
  for(const entry of cycle2) await req(entry.recipient_uid,route+"/ledger/"+entry.id+"/acknowledge","POST");
  const third=await req(b,route+"/next-cycle","POST");assert.equal(third.cycle,3);assert.equal(third.reset,true);
  assert.deepEqual((await req(b,route)).group.payoutOrder.slice().sort(),locked.payoutOrder.slice().sort());
  await req(a,"/groups","POST",{name:"Short",contribution:50,schedule:"weekly",maxMembers:3,password:"short"},400);
  assert.equal((await req(a,"/groups")).communityVersion,3);
  const stored=db.prepare("SELECT password_hash FROM equb_groups").all();
  assert.match(stored[0].password_hash,/^v2:[0-9a-f]{32}:[0-9a-f]{64}$/);
  assert.notEqual(stored[0].password_hash,stored[1].password_hash);
  db.prepare("UPDATE equb_groups SET password_hash=? WHERE id=?").run(require("node:crypto").createHash("sha256").update("old-key").digest("hex"),two.group.id);
  await req(d,"/groups/"+two.group.id+"/join","POST",{password:"old-key"});
  db.close();
  console.log("=== EQUB 08 SQL REQUEST REGRESSIONS: " + checks + " PASSED ===");
}
integration().catch(error => { console.error(error); process.exitCode = 1; });
