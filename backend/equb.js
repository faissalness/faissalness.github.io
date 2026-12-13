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

async function passwordDigest(password) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return [...new Uint8Array(bytes)].map(v => v.toString(16).padStart(2, "0")).join("");
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

async function secureAccess(request, env, helpers) {
  const identity = await helpers.readIdentity();
  if (!identity) return { status: 401, error: "Sign in required" };
  if (identity.email_verified !== true) return { status: 403, error: "Verified email required" };
  if (!await helpers.accountIsActive(identity.sub)) return { status: 403, error: "Approved FJ account required" };
  return { identity };
}

async function serialGroup(env, row) {
  const members = await env.DB.prepare(
    "SELECT uid, pseudonym, role, status, joined_at AS joinedAt FROM equb_members WHERE group_id = ? ORDER BY joined_at ASC"
  ).bind(row.id).all();
  return {
    id: row.id,
    name: row.name,
    creatorUid: row.creator_uid,
    adminUid: row.admin_uid,
    contribution: Number(row.contribution),
    schedule: row.schedule,
    maxMembers: Number(row.max_members),
    rules: row.rules,
    status: row.status,
    cycle: Number(row.cycle),
    payoutOrder: JSON.parse(row.payout_order || "[]"),
    payoutLocked: Boolean(row.payout_locked),
    passwordProtected: Boolean(row.password_hash),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    members: (members.results || []).map(m => ({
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
      "SELECT * FROM equb_groups WHERE status != 'cancelled' ORDER BY created_at DESC LIMIT 100"
    ).all();
    const groups = [];
    for (const row of rows.results || []) groups.push(await serialGroup(env, row));
    return json({ groups }, 200, corsHeaders);
  }

  if (path === "/api/equb/groups" && method === "POST") {
    let body;
    try { body = await request.json(); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
    const name = cleanText(body.name, 80);
    const contribution = Number(body.contribution);
    const schedule = cleanText(body.schedule, 10).toLowerCase();
    const maxMembers = Number(body.maxMembers);
    const rules = cleanText(body.rules, 3000, true);
    const pseudonym = cleanText(body.pseudonym, 32) || "Member";
    const password = cleanText(body.password, 128);
    if (!name || name.length < 3) return json({ error: "Group name is required" }, 400, corsHeaders);
    if (!Number.isInteger(contribution) || contribution < 1 || contribution > 100000000) return json({ error: "Invalid fixed contribution" }, 400, corsHeaders);
    if (!["daily", "weekly", "monthly"].includes(schedule)) return json({ error: "Invalid schedule" }, 400, corsHeaders);
    if (!Number.isInteger(maxMembers) || maxMembers < 2 || maxMembers > 100) return json({ error: "Maximum members must be between 2 and 100" }, 400, corsHeaders);

    const now = Date.now();
    const id = randomId();
    const passwordHash = password ? await passwordDigest(password) : null;
    await env.DB.prepare(`INSERT INTO equb_groups
      (id,name,creator_uid,admin_uid,contribution,schedule,max_members,password_hash,rules,status,cycle,payout_order,payout_locked,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,'open',1,'[]',0,?,?)`)
      .bind(id, name, identity.sub, identity.sub, contribution, schedule, maxMembers, passwordHash, rules, now, now).run();
    await env.DB.prepare(`INSERT INTO equb_members
      (group_id,uid,pseudonym,role,status,joined_at) VALUES (?,?,?,?,?,?)`)
      .bind(id, identity.sub, pseudonym, "admin", "approved", now).run();
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, row) }, 201, corsHeaders);
  }

  const groupMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})$/.exec(path);
  if (groupMatch) {
    const id = groupMatch[1];
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (method === "GET") return json({ group: await serialGroup(env, row) }, 200, corsHeaders);
  }

  const joinMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/join$/.exec(path);
  if (joinMatch && method === "POST") {
    const id = joinMatch[1];
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (row.status !== "open") return json({ error: "Group is locked" }, 409, corsHeaders);
    let body;
    try { body = await request.json(); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
    if (row.password_hash) {
      if (await passwordDigest(cleanText(body.password, 128)) !== row.password_hash) return json({ error: "Incorrect room password" }, 403, corsHeaders);
    }
    const pseudonym = cleanText(body.pseudonym, 32) || "Member";
    const existing = await env.DB.prepare("SELECT uid FROM equb_members WHERE group_id = ? AND uid = ?").bind(id, identity.sub).first();
    if (existing) return json({ error: "Already a participant" }, 409, corsHeaders);
    const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM equb_members WHERE group_id = ? AND status = 'approved'").bind(id).first();
    if (Number(count.count) >= Number(row.max_members)) return json({ error: "Group is full" }, 409, corsHeaders);
    await env.DB.prepare("INSERT INTO equb_members (group_id,uid,pseudonym,role,status,joined_at) VALUES (?,?,?,?,?,?)")
      .bind(id, identity.sub, pseudonym, "member", "pending", Date.now()).run();
    const updated = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, updated) }, 200, corsHeaders);
  }

  const memberAction = /^\/api\/equb\/groups\/([0-9a-f]{32})\/members\/([A-Za-z0-9_-]+)\/(approve|remove|transfer)$/.exec(path);
  if (memberAction && ["POST", "PATCH"].includes(method)) {
    const [, id, uid, action] = memberAction;
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (row.admin_uid !== identity.sub) return json({ error: "Administrator access denied" }, 403, corsHeaders);
    if (row.payout_locked) return json({ error: "Member changes are locked for this cycle" }, 409, corsHeaders);
    if (action === "approve") {
      await env.DB.prepare("UPDATE equb_members SET status = 'approved' WHERE group_id = ? AND uid = ?").bind(id, uid).run();
    } else if (action === "remove") {
      await env.DB.prepare("DELETE FROM equb_members WHERE group_id = ? AND uid = ?").bind(id, uid).run();
    } else {
      await env.DB.prepare("UPDATE equb_members SET role = 'member' WHERE group_id = ?").bind(id).run();
      await env.DB.prepare("UPDATE equb_members SET role = 'admin' WHERE group_id = ? AND uid = ?").bind(id, uid).run();
      await env.DB.prepare("UPDATE equb_groups SET admin_uid = ?, updated_at = ? WHERE id = ?").bind(uid, Date.now(), id).run();
    }
    const updated = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, updated) }, 200, corsHeaders);
  }

  const lockMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/lock$/.exec(path);
  if (lockMatch && method === "POST") {
    const id = lockMatch[1];
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    if (row.admin_uid !== identity.sub) return json({ error: "Administrator access denied" }, 403, corsHeaders);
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
    await env.DB.prepare("UPDATE equb_groups SET payout_order = ?, payout_locked = 1, status = 'locked', updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(order), Date.now(), id).run();
    const updated = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    return json({ group: await serialGroup(env, updated), verification: "Cryptographically shuffled in the server runtime; no claim of administrator immunity." }, 200, corsHeaders);
  }

  const ledgerMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/ledger$/.exec(path);
  if (ledgerMatch) {
    const id = ledgerMatch[1];
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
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
      try { body = await request.json(); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
      const cycle = Number(body.cycle);
      const round = Number(body.round);
      const evidence = cleanText(body.evidence, 2000, true);
      if (!Number.isInteger(cycle) || cycle < 1 || !Number.isInteger(round) || round < 1) return json({ error: "Invalid cycle or round" }, 400, corsHeaders);
      if (!evidence) return json({ error: "Payment evidence is required" }, 400, corsHeaders);
      await env.DB.prepare(`INSERT OR REPLACE INTO equb_ledger
        (id,group_id,cycle,round,payer_uid,payer_pseudonym,recipient_uid,recipient_pseudonym,amount,evidence,status,acknowledged_by,confirmed_at,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(randomId(), id, cycle, round, identity.sub, member.pseudonym, String(body.recipientUid || ""), String(body.recipientPseudonym || ""), Number(row.contribution), evidence, "submitted", null, null, Date.now()).run();
      return json({ success: true }, 201, corsHeaders);
    }
  }

  const acknowledgeMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/ledger\/([0-9a-f]{32})\/acknowledge$/.exec(path);
  if (acknowledgeMatch && method === "POST") {
    const [, id, ledgerId] = acknowledgeMatch;
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Group not found" }, 404, corsHeaders);
    const entry = await env.DB.prepare("SELECT * FROM equb_ledger WHERE id = ? AND group_id = ?").bind(ledgerId, id).first();
    if (!entry) return json({ error: "Ledger entry not found" }, 404, corsHeaders);
    if (entry.recipient_uid !== identity.sub && row.admin_uid !== identity.sub) return json({ error: "Recipient or administrator acknowledgement required" }, 403, corsHeaders);
    await env.DB.prepare("UPDATE equb_ledger SET status = 'confirmed', acknowledged_by = ?, confirmed_at = ? WHERE id = ?")
      .bind(identity.sub, Date.now(), ledgerId).run();
    return json({ success: true }, 200, corsHeaders);
  }

  const postsMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/posts$/.exec(path);
  if (postsMatch) {
    const id = postsMatch[1];
    const row = await env.DB.prepare("SELECT * FROM equb_groups WHERE id = ?").bind(id).first();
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
      try { body = await request.json(); } catch (_) { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
      const text = cleanText(body.body, 2000, true);
      if (!text) return json({ error: "Post text is required" }, 400, corsHeaders);
      const idPost = randomId();
      await env.DB.prepare("INSERT INTO equb_posts (id,group_id,uid,pseudonym,body,created_at) VALUES (?,?,?,?,?,?)")
        .bind(idPost, id, identity.sub, member.pseudonym, text, Date.now()).run();
      return json({ success: true, id: idPost }, 201, corsHeaders);
    }
  }

  return json({ error: "Equb route not found" }, 404, corsHeaders);
}
