// Copyright (c) 2026 FJ. All Rights Reserved.
// Equb 08 - non-custodial coordination ledger backend.

function cleanText(value, max, multiline = false) {
  const raw = String(value ?? "");
  const stripped = multiline
    ? raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    : raw.replace(/[\u0000-\u001f\u007f]/g, " ");
  return stripped.trim().slice(0, max);
}

function randomId() {
  return crypto.randomUUID().replace(/-/g, "");
}

async function passwordDigest(password, stored = null) {
  const encoder = new TextEncoder();
  const hex = buffer => Array.from(new Uint8Array(buffer), b=>b.toString(16).padStart(2,"0")).join("");
  if (stored === null || /^v2:[0-9a-f]{32}:[0-9a-f]{64}$/.test(stored)) {
    const salt = stored ? stored.split(":")[1] : hex(crypto.getRandomValues(new Uint8Array(16)));
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:100000,salt:encoder.encode(salt)}, key, 256);
    return "v2:"+salt+":"+hex(bits);
  }
  // Legacy rooms retain their original verifier until an owner-approved migration.
  if (!/^[0-9a-f]{64}$/.test(stored)) return null;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return [...new Uint8Array(bytes)].map(v => v.toString(16).padStart(2, "0")).join("");
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json", "Cache-Control":"private, no-store" } });
}

async function secureAccess(request, env, helpers) {
  const identity = await helpers.readIdentity();
  if (!identity) return { status: 401, error: "Sign in required" };
  if (identity.email_verified !== true) return { status: 403, error: "Verified email required" };
  if (!await helpers.accountIsActive(identity.sub)) return { status: 403, error: "Approved FJ account required" };
  return { identity };
}

async function readObject(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error("Missing JSON");
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let text = "", bytes = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 32768) { await reader.cancel(); throw Error("Request too large"); }
    text += decoder.decode(value, {stream:true});
  }
  const body = JSON.parse(text + decoder.decode());
  if (!body || typeof body !== "object" || Array.isArray(body)) throw Error("Expected an object");
  return body;
}

async function serialGroup(env, row, viewerUid, roster) {
  const members = roster || await env.DB.prepare(
    "SELECT uid, pseudonym, role, status, joined_at AS joinedAt FROM equb_members WHERE group_id = ? ORDER BY joined_at ASC"
  ).bind(row.id).all();
  const allMembers = members.results || [];
  const viewer = allMembers.find(m => m.uid === viewerUid);
  const approved = viewer?.status === "approved";
  const visibleMembers = approved
    ? allMembers.filter(m => m.status === "approved" || viewerUid === row.admin_uid)
    : allMembers.filter(m => m.uid === viewerUid);
  return {
    id: row.id,
    number: Number(row.group_number || 0),
    currency: row.currency || "UNSPECIFIED",
    firstRoundDate: row.first_round_date || null,
    name: row.name,
    creatorUid: approved ? row.creator_uid : null,
    adminUid: approved ? row.admin_uid : null,
    contribution: Number(row.contribution),
    schedule: row.schedule,
    maxMembers: Number(row.max_members),
    rules: approved ? row.rules : '',
    status: row.status,
    cycle: Number(row.cycle),
    payoutOrder: approved ? JSON.parse(row.payout_order || "[]") : [],
    payoutLocked: Boolean(row.payout_locked),
    passwordProtected: Boolean(row.password_hash),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    approvedCount: allMembers.filter(m => m.status === 'approved').length,
    realMoneyEnabled: false,
    members: visibleMembers.map(m => ({
      uid: m.uid,
      pseudonym: m.pseudonym,
      role: m.role,
      status: m.status,
      joinedAt: Number(m.joinedAt)
    }))
  };
}

export async function handleEqubRequest(request, env, url, corsHeaders, helpers) {
  const access = await secureAccess(request, env, helpers);
  if (access.error) return json({ error: access.error }, access.status, corsHeaders);
  const identity = access.identity;
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/equb/groups" && method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT rowid AS group_number, * FROM equb_groups WHERE status != 'cancelled' ORDER BY created_at DESC LIMIT 100"
    ).all();
    const groups = [];
    const ids = (rows.results || []).map(row => row.id);
    const byGroup = new Map(ids.map(id => [id, {results:[]}]));
    if (ids.length) {
      const members = await env.DB.prepare(
        "SELECT group_id, uid, pseudonym, role, status, joined_at AS joinedAt FROM equb_members WHERE group_id IN (SELECT value FROM json_each(?)) ORDER BY joined_at ASC"
      ).bind(JSON.stringify(ids)).all();
      for (const member of members.results || []) byGroup.get(member.group_id).results.push(member);
    }
    for (const row of rows.results || []) groups.push(await serialGroup(env, row, identity.sub, byGroup.get(row.id)));
    return json({ communityVersion:3, groups }, 200, corsHeaders);
  }

  if (path === "/api/equb/groups" && method === "POST") {
    let body;
    try { body = await readObject(request); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
    const name = cleanText(body.name, 80);
    const contribution = Number(body.contribution);
    const schedule = cleanText(body.schedule, 10).toLowerCase();
    const maxMembers = Number(body.maxMembers);
    const rules = cleanText(body.rules, 3000, true);
    const pseudonym = cleanText(body.pseudonym, 32) || "Member";
    const password = cleanText(body.password, 128);
    const currency = cleanText(body.currency || "ETB", 3).toUpperCase();
    const firstRoundDate = body.firstRoundDate || new Date().toISOString().slice(0,10);
    if (!["ETB","ERN","SEK","USD","EUR","GBP"].includes(currency)) return json({error:"Unsupported currency"},400,corsHeaders);
    if (typeof firstRoundDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(firstRoundDate) || !Number.isFinite(Date.parse(firstRoundDate)) || new Date(firstRoundDate).toISOString().slice(0,10)!==firstRoundDate || firstRoundDate < new Date().toISOString().slice(0,10)) return json({error:"Choose a valid first round date"},400,corsHeaders);
    if (typeof body.password!=="string" || body.password.length>128 || password.length < 10) return json({error:"Room passphrase must be 10–128 characters"},400,corsHeaders);
    if (!name || name.length < 3) return json({ error: "Group name is required" }, 400, corsHeaders);
    if (!Number.isInteger(contribution) || contribution < 1 || contribution > 100000000) return json({ error: "Invalid fixed contribution" }, 400, corsHeaders);
    if (!["daily", "weekly", "monthly"].includes(schedule)) return json({ error: "Invalid schedule" }, 400, corsHeaders);
    if (!Number.isInteger(maxMembers) || maxMembers < 2 || maxMembers > 100) return json({ error: "Maximum members must be between 2 and 100" }, 400, corsHeaders);

    const now = Date.now();
    const id = randomId();
    const passwordHash = password ? await passwordDigest(password) : null;
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO equb_groups
      (id,name,creator_uid,admin_uid,contribution,schedule,max_members,password_hash,rules,status,cycle,payout_order,payout_locked,created_at,updated_at,currency,first_round_date)
      VALUES (?,?,?,?,?,?,?,?,?,'open',1,'[]',0,?,?,?,?)`)
      .bind(id, name, identity.sub, identity.sub, contribution, schedule, maxMembers, passwordHash, rules, now, now, currency, firstRoundDate),
      env.DB.prepare(`INSERT INTO equb_members
      (group_id,uid,pseudonym,role,status,joined_at) VALUES (?,?,?,?,?,?)`)
      .bind(id, identity.sub, pseudonym, "admin", "approved", now)
    ]);
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, row, identity.sub) }, 201, corsHeaders);
  }

  const groupMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})$/.exec(path);
  if (groupMatch) {
    const id = groupMatch[1];
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (method === "GET") return json({ group: await serialGroup(env, row, identity.sub) }, 200, corsHeaders);
  }

  const joinMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/join$/.exec(path);
  if (joinMatch && method === "POST") {
    const id = joinMatch[1];
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (row.status !== "open") return json({ error: "Group is locked" }, 409, corsHeaders);
    let body;
    try { body = await readObject(request); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
    if (row.password_hash) {
      if (typeof body.password!=="string" || body.password.length>128 || await passwordDigest(cleanText(body.password, 128),row.password_hash) !== row.password_hash) return json({ error: "Incorrect room password" }, 403, corsHeaders);
    }
    const pseudonym = cleanText(body.pseudonym, 32) || "Member";
    const existing = await env.DB.prepare("SELECT uid FROM equb_members WHERE group_id = ? AND uid = ?").bind(id, identity.sub).first();
    if (existing) return json({ error: "Already a participant" }, 409, corsHeaders);
    const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM equb_members WHERE group_id = ? AND status = 'approved'").bind(id).first();
    if (Number(count.count) >= Number(row.max_members)) return json({ error: "Group is full" }, 409, corsHeaders);
    const joined = await env.DB.prepare(`INSERT OR IGNORE INTO equb_members (group_id,uid,pseudonym,role,status,joined_at)
      SELECT ?,?,?,?, ?,? FROM equb_groups WHERE id = ? AND status = 'open' AND payout_locked = 0
      AND (SELECT COUNT(*) FROM equb_members WHERE group_id = ? AND status = 'approved') < max_members`)
      .bind(id, identity.sub, pseudonym, "member", "pending", Date.now(), id, id).run();
    if (!joined.meta.changes) return json({ error: "Group is locked, full, or already joined" }, 409, corsHeaders);
    const updated = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, updated, identity.sub) }, 200, corsHeaders);
  }

  const memberAction = /^\/api\/equb\/groups\/([0-9a-f]{32})\/members\/([A-Za-z0-9_-]+)\/(approve|remove|transfer)$/.exec(path);
  if (memberAction && ["POST", "PATCH"].includes(method)) {
    const [, id, uid, action] = memberAction;
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (row.admin_uid !== identity.sub) return json({ error: "Administrator access denied" }, 403, corsHeaders);
    if (row.payout_locked) return json({ error: "Member changes are locked for this cycle" }, 409, corsHeaders);
    const target = await env.DB.prepare("SELECT uid, status FROM equb_members WHERE group_id = ? AND uid = ?").bind(id, uid).first();
    if (!target) return json({ error: "Member not found" }, 404, corsHeaders);
    if (action === "approve") {
      const result = await env.DB.prepare(`UPDATE equb_members SET status = 'approved' WHERE group_id = ? AND uid = ? AND status = 'pending'
        AND EXISTS (SELECT 1 FROM equb_groups g WHERE g.id = ? AND g.admin_uid = ? AND g.payout_locked = 0 AND g.status = 'open'
          AND (SELECT COUNT(*) FROM equb_members WHERE group_id = g.id AND status = 'approved') < g.max_members)`)
        .bind(id, uid, id, identity.sub).run();
      if (!result.meta.changes) return json({ error: "Membership already approved, group full, or group locked" }, 409, corsHeaders);
    } else if (action === "remove") {
      if (uid === identity.sub) return json({ error: "Transfer administration before leaving" }, 409, corsHeaders);
      const result = await env.DB.prepare(`DELETE FROM equb_members WHERE group_id = ? AND uid = ?
        AND EXISTS (SELECT 1 FROM equb_groups WHERE id = ? AND admin_uid = ? AND payout_locked = 0 AND status = 'open')`)
        .bind(id, uid, id, identity.sub).run();
      if (!result.meta.changes) return json({ error: "Membership changed or group locked" }, 409, corsHeaders);
    } else {
      if (target.status !== 'approved') return json({ error: "Administrator must be an approved member" }, 409, corsHeaders);
      if (uid === identity.sub) return json({ error: "Already administrator" }, 409, corsHeaders);
      const results = await env.DB.batch([
        env.DB.prepare(`UPDATE equb_groups SET admin_uid = ?, updated_at = ? WHERE id = ? AND admin_uid = ? AND payout_locked = 0 AND status = 'open'
          AND EXISTS (SELECT 1 FROM equb_members WHERE group_id = ? AND uid = ? AND status = 'approved')`).bind(uid, Date.now(), id, identity.sub, id, uid),
        env.DB.prepare(`UPDATE equb_members SET role = CASE WHEN uid = ? THEN 'admin' ELSE 'member' END WHERE group_id = ?
          AND EXISTS (SELECT 1 FROM equb_groups WHERE id = ? AND admin_uid = ?)`).bind(uid, id, id, uid)
      ]);
      if (!results[0].meta.changes) return json({ error: "Administration changed or group locked" }, 409, corsHeaders);
    }
    const updated = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, updated, identity.sub) }, 200, corsHeaders);
  }

  const lockMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/lock$/.exec(path);
  if (lockMatch && method === "POST") {
    const id = lockMatch[1];
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (row.admin_uid !== identity.sub) return json({ error: "Administrator access denied" }, 403, corsHeaders);
    if (row.payout_locked || row.status !== "open") return json({ error: "Rotation is already locked or group is closed" }, 409, corsHeaders);
    const members = await env.DB.prepare("SELECT uid, pseudonym FROM equb_members WHERE group_id = ? AND status = 'approved'").bind(id).all();
    const order = (members.results || []).map(m => m.uid);
    if (order.length < 2) return json({ error: "At least two approved members are required" }, 400, corsHeaders);
    for (let i = order.length - 1; i > 0; i--) {
      const limit = 0x100000000 - (0x100000000 % (i + 1));
      let j;
      do {
        const values = new Uint32Array(1);
        crypto.getRandomValues(values);
        if (values[0] < limit) j = values[0] % (i + 1);
      } while (j === undefined);
      [order[i], order[j]] = [order[j], order[i]];
    }
    const locked = await env.DB.prepare(`UPDATE equb_groups SET payout_order = ?, payout_locked = 1, status = 'locked', updated_at = ?
      WHERE id = ? AND admin_uid = ? AND status = 'open' AND payout_locked = 0
      AND (SELECT COUNT(*) FROM equb_members WHERE group_id = ? AND status = 'approved') = ?
      AND NOT EXISTS (SELECT 1 FROM equb_members WHERE group_id = ? AND status = 'approved' AND uid NOT IN (SELECT value FROM json_each(?)))`)
      .bind(JSON.stringify(order), Date.now(), id, identity.sub, id, order.length, id, JSON.stringify(order)).run();
    if (!locked.meta.changes) return json({ error: "Group membership or rotation changed; reload before continuing" }, 409, corsHeaders);
    const updated = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, updated, identity.sub), verification: "Cryptographically shuffled in the server runtime; no claim of administrator immunity." }, 200, corsHeaders);
  }

  const cycleMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/(next-cycle|reset-vote)$/.exec(path);
  if (cycleMatch && method === "POST") {
    const [,id,action] = cycleMatch;
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({error:"Group not found"},404,corsHeaders);
    const order = JSON.parse(row.payout_order || "[]");
    const member = await env.DB.prepare("SELECT uid FROM equb_members WHERE group_id=? AND uid=? AND status='approved'").bind(id,identity.sub).first();
    if (!member || !order.includes(identity.sub)) return json({error:"Approved rotation member required"},403,corsHeaders);
    if (!row.payout_locked || row.status !== "locked") return json({error:"Rotation not locked"},409,corsHeaders);
    if (action === "reset-vote") {
      const result = await env.DB.prepare(`INSERT OR IGNORE INTO equb_rotation_votes(group_id,cycle,uid,created_at)
        SELECT id,cycle,?,? FROM equb_groups WHERE id=? AND cycle=? AND payout_locked=1 AND status='locked'`).bind(identity.sub,Date.now(),id,row.cycle).run();
      return json({success:true,recorded:!!result.meta.changes},200,corsHeaders);
    }
    if (row.admin_uid !== identity.sub) return json({error:"Administrator required"},403,corsHeaders);
    const votes = await env.DB.prepare("SELECT uid FROM equb_rotation_votes WHERE group_id=? AND cycle=?").bind(id,row.cycle).all();
    if (order.length < 2 || new Set(order).size !== order.length) return json({error:"Invalid rotation"},409,corsHeaders);
    const reset = order.every(uid=>votes.results.some(v=>v.uid===uid));
    const nextOrder = order.slice();
    if (reset) {
      for(let i=nextOrder.length-1;i>0;i--) {
        const limit=0x100000000-(0x100000000%(i+1)); let n;
        do { n=crypto.getRandomValues(new Uint32Array(1))[0]; } while(n>=limit);
        const j=n%(i+1); [nextOrder[i],nextOrder[j]]=[nextOrder[j],nextOrder[i]];
      }
    }
    // Count only recipient-acknowledged, correctly attributed external transfer records.
    const expected = order.length * (order.length-1);
    const result = await env.DB.prepare(`UPDATE equb_groups SET cycle=cycle+1,payout_order=?,updated_at=?
      WHERE id=? AND cycle=? AND admin_uid=? AND status='locked' AND payout_locked=1
      AND (SELECT COUNT(*) FROM equb_ledger l
      WHERE l.group_id=equb_groups.id AND l.cycle=equb_groups.cycle AND l.status='confirmed'
      AND l.acknowledged_by=l.recipient_uid AND l.amount=equb_groups.contribution
      AND l.payer_uid<>l.recipient_uid AND l.payer_uid IN (SELECT value FROM json_each(equb_groups.payout_order))
      AND l.round BETWEEN 1 AND json_array_length(equb_groups.payout_order)
      AND l.recipient_uid=json_extract(equb_groups.payout_order,'$['||(l.round-1)||']'))=?`)
      .bind(JSON.stringify(nextOrder),Date.now(),id,row.cycle,identity.sub,expected).run();
    if(!result.meta.changes) return json({error:"Every external contribution must be acknowledged before advancing"},409,corsHeaders);
    return json({success:true,cycle:Number(row.cycle)+1,reset},200,corsHeaders);
  }

  const ledgerMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/ledger$/.exec(path);
  if (ledgerMatch) {
    const id = ledgerMatch[1];
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    const member = await env.DB.prepare("SELECT pseudonym FROM equb_members WHERE group_id = ? AND uid = ? AND status = 'approved'")
      .bind(id, identity.sub).first();
    if (!member) return json({ error: "Approved room membership required" }, 403, corsHeaders);
    if (method === "GET") {
      const ledger = await env.DB.prepare("SELECT * FROM equb_ledger WHERE group_id = ? ORDER BY cycle ASC, round ASC, created_at ASC").bind(id).all();
      return json({ ledger: ledger.results || [] }, 200, corsHeaders);
    }
    if (method === "POST") {
      let body;
      try { body = await readObject(request); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
      const cycle = Number(body.cycle);
      const round = Number(body.round);
      const evidence = cleanText(body.evidence, 2000, true);
      if (!row.payout_locked || row.status !== 'locked') return json({ error: "Lock the rotation first" }, 409, corsHeaders);
      const order = JSON.parse(row.payout_order || "[]");
      if (!Number.isInteger(cycle) || cycle !== Number(row.cycle) || !Number.isInteger(round) || round < 1 || round > order.length) return json({ error: "Invalid cycle or round" }, 400, corsHeaders);
      const recipientUid = order[round - 1];
      if (!order.includes(identity.sub) || recipientUid === identity.sub) return json({ error: "No self contribution records" }, 400, corsHeaders);
      if (body.recipientUid !== undefined && body.recipientUid !== recipientUid) return json({ error: "Recipient does not match the locked rotation" }, 400, corsHeaders);
      const recipient = await env.DB.prepare("SELECT pseudonym FROM equb_members WHERE group_id = ? AND uid = ? AND status = 'approved'").bind(id, recipientUid).first();
      if (!recipient) return json({ error: "Recipient not found" }, 409, corsHeaders);
      if (!evidence) return json({ error: "External contribution note is required" }, 400, corsHeaders);
      // Records a participant's own report only; no payment is initiated or verified.
      const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO equb_ledger
        (id,group_id,cycle,round,payer_uid,payer_pseudonym,recipient_uid,recipient_pseudonym,amount,evidence,status,acknowledged_by,confirmed_at,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(randomId(), id, cycle, round, identity.sub, member.pseudonym, recipientUid, recipient.pseudonym, Number(row.contribution), evidence, "submitted", null, null, Date.now()).run();
      if (!inserted.meta.changes) return json({ error: "Contribution already recorded" }, 409, corsHeaders);
      return json({ success: true, realMoneyEnabled: false }, 201, corsHeaders);
    }
  }

  const acknowledgeMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/ledger\/([0-9a-f]{32})\/acknowledge$/.exec(path);
  if (acknowledgeMatch && method === "POST") {
    const [, id, ledgerId] = acknowledgeMatch;
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    const entry = await env.DB.prepare("SELECT * FROM equb_ledger WHERE id = ? AND group_id = ?").bind(ledgerId, id).first();
    if (!entry) return json({ error: "Ledger entry not found" }, 404, corsHeaders);
    const member = await env.DB.prepare("SELECT pseudonym FROM equb_members WHERE group_id = ? AND uid = ? AND status = 'approved'").bind(id, identity.sub).first();
    if (!member || entry.recipient_uid !== identity.sub || entry.payer_uid === identity.sub) return json({ error: "Approved recipient acknowledgement required" }, 403, corsHeaders);
    const order = JSON.parse(row.payout_order || "[]");
    if (!row.payout_locked || row.status !== 'locked' || Number(entry.cycle) !== Number(row.cycle) || order[Number(entry.round) - 1] !== identity.sub) return json({ error: "Entry does not match the locked rotation" }, 409, corsHeaders);
    const result = await env.DB.prepare("UPDATE equb_ledger SET status = 'confirmed', acknowledged_by = ?, confirmed_at = ? WHERE id = ? AND group_id = ? AND status = 'submitted'")
      .bind(identity.sub, Date.now(), ledgerId, id).run();
    if (!result.meta.changes) return json({ error: "Entry already acknowledged or unavailable" }, 409, corsHeaders);
    return json({ success: true, realMoneyEnabled: false }, 200, corsHeaders);
  }

  const postsMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/posts$/.exec(path);
  if (postsMatch) {
    const id = postsMatch[1];
    const row = await env.DB.prepare("SELECT rowid AS group_number, * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    const member = await env.DB.prepare("SELECT pseudonym FROM equb_members WHERE group_id = ? AND uid = ? AND status = 'approved'")
      .bind(id, identity.sub).first();
    if (!member) return json({ error: "Approved room membership required" }, 403, corsHeaders);
    if (method === "GET") {
      const posts = await env.DB.prepare("SELECT * FROM equb_posts WHERE group_id = ? ORDER BY created_at DESC LIMIT 100").bind(id).all();
      return json({ posts: posts.results || [] }, 200, corsHeaders);
    }
    if (method === "POST") {
      let body;
      try { body = await readObject(request); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
      const text = cleanText(body.body, 2000, true);
      if (!text) return json({ error: "Post text is required" }, 400, corsHeaders);
      const idPost = randomId();
      await env.DB.prepare("INSERT INTO equb_posts (id,group_id,uid,pseudonym,body,created_at) VALUES (?,?,?,?,?,?)")
        .bind(idPost, id, identity.sub, member.pseudonym, text, Date.now()).run();
      return json({ success: true, id: idPost }, 201, corsHeaders);
    }
  }

  const commentMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/posts\/([0-9a-f]{32})\/comments$/.exec(path);
  if (commentMatch) {
    const [,id,postId]=commentMatch;
    const member=await env.DB.prepare("SELECT pseudonym FROM equb_members WHERE group_id=? AND uid=? AND status='approved'").bind(id,identity.sub).first();
    if(!member) return json({error:"Approved room membership required"},403,corsHeaders);
    const post=await env.DB.prepare("SELECT id FROM equb_posts WHERE id=? AND group_id=?").bind(postId,id).first();
    if(!post) return json({error:"Post not found"},404,corsHeaders);
    if(method==="GET") {
      const comments=await env.DB.prepare("SELECT id,pseudonym,body,created_at FROM equb_comments WHERE post_id=? ORDER BY created_at ASC LIMIT 100").bind(postId).all();
      return json({comments:comments.results||[]},200,corsHeaders);
    }
    if(method==="POST") {
      let body; try{body=await readObject(request);}catch{ return json({error:"Invalid JSON"},400,corsHeaders); }
      const comment=cleanText(body.body,1000,true);
      if(!comment) return json({error:"Comment required"},400,corsHeaders);
      await env.DB.prepare("INSERT INTO equb_comments(id,post_id,uid,pseudonym,body,created_at) VALUES (?,?,?,?,?,?)").bind(randomId(),postId,identity.sub,member.pseudonym,comment,Date.now()).run();
      return json({success:true},201,corsHeaders);
    }
  }

  return json({ error: "Equb route not found" }, 404, corsHeaders);
}
