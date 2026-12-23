function bufferToHex(buffer){return Array.from(new Uint8Array(buffer)).map(b=>b.toString(16).padStart(2,"0")).join("")}
function hexToBuffer(h){const b=new Uint8Array(h.length/2);for(let i=0;i<b.length;i++)b[i]=parseInt(h.substr(i*2,2),16);return b}
async function computePbkdf2Hash(password,saltBytes){const keyMaterial=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),{name:"PBKDF2"},false,["deriveBits"]);return bufferToHex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:saltBytes,iterations:100000,hash:"SHA-256"},keyMaterial,256))}
async function sha256Hex(text){return bufferToHex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)))}
async function secureUintBelow(n){const limit=0x100000000-(0x100000000%n);while(true){const value=new DataView(crypto.getRandomValues(new Uint32Array(1)).buffer).getUint32(0);if(value<limit)return value%n}}
async function unbiasedFisherYates(values){const result=[...values];for(let i=result.length-1;i>0;i--){const j=await secureUintBelow(i+1);[result[i],result[j]]=[result[j],result[i]]}return result}

export async function handleProductionEqub(request,env,url,corsHeaders,helpers){const {readIdentity,accountIsActive}=helpers;
    // Equb 08: authenticated, non-custodial rotating savings coordination.
    if (url.pathname === "/api/equb/groups" && request.method === "GET") {
      try {
        const identity = await readIdentity();
        if (!identity || identity.email_verified !== true || !await accountIsActive(identity.sub)) {
          return new Response(JSON.stringify({ error: "Verified active PIP account required" }), { status: identity ? 403 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const result = await env.DB.prepare(
          "SELECT id,sequence_number AS sequenceNumber,title,description,rules,contribution_amount AS contributionAmount,currency,frequency,max_members AS maxMembers,status,cycle_number AS cycleNumber,deadline_at AS deadlineAt,created_at AS createdAt,(SELECT COUNT(*) FROM equb_members WHERE equb_members.group_id=equb_groups.id AND status='active') AS activeMembers FROM equb_groups ORDER BY sequence_number ASC LIMIT 100"
        ).all();
        return new Response(JSON.stringify({ groups: (result.results || []).map(({rules, ...g})=>g), equbProtocol:2 }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      } catch (_) {
        return new Response(JSON.stringify({ error: "Equb groups unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    if (url.pathname === "/api/equb/groups" && request.method === "POST") {
      try {
        const identity = await readIdentity();
        if (!identity || identity.email_verified !== true || !await accountIsActive(identity.sub)) {
          return new Response(JSON.stringify({ error: "Verified active PIP account required" }), { status: identity ? 403 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const body = await request.json();
        const title = String(body.title || "").trim();
        const description = String(body.description || "").trim();
        const rules = String(body.rules || "").trim();
        const currency = String(body.currency || "").trim().toUpperCase().slice(0, 8);
        const frequency = ["daily","weekly","monthly"].includes(body.frequency) ? body.frequency : "";
        const amount = Number(body.contributionAmount);
        const maxMembers = Number(body.maxMembers);
        const passphrase = typeof body.passphrase === "string" ? body.passphrase : "";
        if (title.length < 2 || title.length > 80 || description.length > 1000 || rules.length > 3000
          || !frequency || !/^[A-Z]{3,8}$/.test(currency) || !Number.isSafeInteger(amount) || amount < 1 || amount > 100000000
          || !Number.isInteger(maxMembers) || maxMembers < 2 || maxMembers > 100
          || passphrase.length < 10 || passphrase.length > 128) {
          return new Response(JSON.stringify({ error: "Check group details and passphrase" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const sequence = await env.DB.prepare("UPDATE equb_sequence SET next_number=next_number+1 WHERE id=1 RETURNING next_number AS nextNumber").first();
        const displayNumber = Number(sequence?.nextNumber);
        if (!Number.isSafeInteger(displayNumber) || displayNumber < 2) throw new Error("Sequence unavailable");
        const sequenceNumber = displayNumber - 1;
        const id = bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hash = await computePbkdf2Hash(passphrase, salt);
        const now = Date.now();
        await env.DB.batch([
          env.DB.prepare("INSERT INTO equb_groups (id,sequence_number,title,description,rules,contribution_amount,currency,frequency,max_members,creator_uid,admin_uid,passphrase_salt_hex,passphrase_hash_hex,status,cycle_number,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'forming',1,?,?)")
            .bind(id,sequenceNumber,title,description,rules,amount,currency,frequency,maxMembers,identity.sub,identity.sub,bufferToHex(salt),hash,now,now),
          env.DB.prepare("INSERT INTO equb_members (group_id,uid,alias,role,status,joined_at) VALUES (?,?,?,?, 'active',?)")
            .bind(id,identity.sub,`GroupHost-${bufferToHex(crypto.getRandomValues(new Uint8Array(3))).slice(0,6)}`,"admin",now)
        ]);
        await env.DB.prepare("INSERT INTO equb_membership_logs (id,group_id,actor_uid,target_uid,action,details,created_at) VALUES (?,?,?,?,?,?,?)")
          .bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),id,identity.sub,identity.sub,"created","Creator became initial Admin",now).run();
        return new Response(JSON.stringify({ success:true, id, displayName:`Group ${sequenceNumber}` }), { status:201, headers:{...corsHeaders,"Content-Type":"application/json"} });
      } catch (_) {
        return new Response(JSON.stringify({ error:"Equb group could not be created" }), { status:503, headers:{...corsHeaders,"Content-Type":"application/json"} });
      }
    }

    const equbJoinMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/join$/.exec(url.pathname);
    if (equbJoinMatch && request.method === "POST") {
      try {
        const identity = await readIdentity();
        if (!identity || identity.email_verified !== true || !await accountIsActive(identity.sub)) {
          return new Response(JSON.stringify({ error:"Verified active PIP account required" }), { status:identity ? 403 : 401, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        const body = await request.json();
        if (body.termsAccepted !== true || body.termsVersion !== "Equb 08 Terms v1" || typeof body.passphrase !== "string") {
          return new Response(JSON.stringify({ error:"Passphrase and mandatory terms acceptance are required" }), { status:400, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        const group = await env.DB.prepare("SELECT * FROM equb_groups WHERE id=?").bind(equbJoinMatch[1]).first();
        if (!group) return new Response(JSON.stringify({ error:"Group not found" }), { status:404, headers:{...corsHeaders,"Content-Type":"application/json"} });
        if (group.status !== "forming") return new Response(JSON.stringify({ error:"This group is locked" }), { status:409, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const existing = await env.DB.prepare("SELECT status FROM equb_members WHERE group_id=? AND uid=?").bind(group.id,identity.sub).first();
        if (existing) return new Response(JSON.stringify({ error:"Membership already exists", status:existing.status }), { status:409, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const candidateHash = await computePbkdf2Hash(body.passphrase, hexToBuffer(group.passphrase_salt_hex));
        if (candidateHash !== group.passphrase_hash_hex) return new Response(JSON.stringify({ error:"Incorrect group passphrase" }), { status:401, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const activeCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM equb_members WHERE group_id=? AND status='active'").bind(group.id).first();
        const pendingCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM equb_members WHERE group_id=? AND status='pending'").bind(group.id).first();
        if (Number(activeCount?.count || 0) + Number(pendingCount?.count || 0) >= group.max_members) {
          return new Response(JSON.stringify({ error:"Group member limit reached" }), { status:409, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        const now=Date.now();
        const alias=`Member-${bufferToHex(crypto.getRandomValues(new Uint8Array(4))).slice(0,8)}`;
        const joined=await env.DB.prepare(`INSERT OR IGNORE INTO equb_members(group_id,uid,alias,role,status,terms_version,terms_accepted_at,joined_at)
          SELECT id,?,?,'member','pending',?,?,? FROM equb_groups g WHERE id=? AND status='forming'
          AND (SELECT COUNT(*) FROM equb_members WHERE group_id=g.id AND status IN ('active','pending'))<max_members`)
          .bind(identity.sub,alias,body.termsVersion,now,now,group.id).run();
        if(!joined.meta.changes)return new Response(JSON.stringify({error:"Membership exists, full or locked"}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
        await env.DB.prepare("INSERT INTO equb_membership_logs (id,group_id,actor_uid,target_uid,action,details,created_at) VALUES (?,?,?,?,?,?,?)").bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),group.id,identity.sub,identity.sub,"join_requested","Terms accepted; awaiting Admin approval",now).run();
        return new Response(JSON.stringify({ success:true,status:"pending",alias }), { status:201, headers:{...corsHeaders,"Content-Type":"application/json"} });
      } catch (_) {
        return new Response(JSON.stringify({ error:"Could not join Equb group" }), { status:503, headers:{...corsHeaders,"Content-Type":"application/json"} });
      }
    }

    const equbDetailMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})$/.exec(url.pathname);
    if (equbDetailMatch && request.method === "GET") {
      try {
        const identity=await readIdentity();
        if (!identity || identity.email_verified !== true || !await accountIsActive(identity.sub)) {
          return new Response(JSON.stringify({ error:"Verified active PIP account required" }), { status:identity ? 403 : 401, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        const group=await env.DB.prepare("SELECT * FROM equb_groups WHERE id=?").bind(equbDetailMatch[1]).first();
        if (!group) return new Response(JSON.stringify({ error:"Group not found" }), { status:404, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const membership=await env.DB.prepare("SELECT uid,alias,role,status,terms_version AS termsVersion,terms_accepted_at AS termsAcceptedAt FROM equb_members WHERE group_id=? AND uid=?").bind(group.id,identity.sub).first();
        if (!membership || membership.status !== "active") return new Response(JSON.stringify({ error:membership?.status === "pending" ? "Membership awaiting approval" : "Join this group to enter the room" }), { status:403, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const members=((await env.DB.prepare("SELECT uid,alias,role,status,terms_accepted_at AS termsAcceptedAt,joined_at AS joinedAt FROM equb_members WHERE group_id=? ORDER BY joined_at ASC").bind(group.id).all()).results || []).filter(m=>m.status==="active" || (m.status==="pending" && membership.role==="admin"));
        const cycle=await env.DB.prepare("SELECT * FROM equb_cycles WHERE group_id=? AND cycle_number=?").bind(group.id,group.cycle_number).first();
        const ledger=(await env.DB.prepare("SELECT id,event_type AS eventType,actor_uid AS actorUid,subject_uid AS subjectUid,amount,fee_amount AS feeAmount,details,created_at AS createdAt FROM equb_ledger WHERE group_id=? ORDER BY created_at DESC LIMIT 200").bind(group.id).all()).results || [];
        const posts=(await env.DB.prepare("SELECT id,author_uid AS authorUid,author_alias AS authorAlias,kind,parent_id AS parentId,body,created_at AS createdAt FROM equb_posts WHERE group_id=? ORDER BY created_at ASC LIMIT 300").bind(group.id).all()).results || [];
        const contributions=(await env.DB.prepare("SELECT id,uid,status,receipt_ref AS receiptRef,evidence,fee_amount AS feeAmount,adjustment_amount AS adjustmentAmount,submitted_at AS submittedAt,confirmed_at AS confirmedAt FROM equb_contributions WHERE group_id=? AND cycle_number=? AND round_number=COALESCE((SELECT round_number FROM equb_cycles WHERE group_id=? AND cycle_number=?),1) ORDER BY created_at ASC").bind(group.id,group.cycle_number,group.id,group.cycle_number).all()).results || [];
        const publicGroup={id:group.id,displayName:`Group ${group.sequence_number}`,title:group.title,description:group.description,rules:group.rules,contributionAmount:group.contribution_amount,currency:group.currency,frequency:group.frequency,maxMembers:group.max_members,status:group.status,cycleNumber:group.cycle_number,deadlineAt:group.deadline_at,adminUid:group.admin_uid};
        return new Response(JSON.stringify({group:publicGroup,membership,members,cycle,ledger,posts,contributions,equbProtocol:2}), { status:200, headers:{...corsHeaders,"Content-Type":"application/json"} });
      } catch (_) {
        return new Response(JSON.stringify({ error:"Equb room unavailable" }), { status:503, headers:{...corsHeaders,"Content-Type":"application/json"} });
      }
    }

    const equbActionMatch = /^\/api\/equb\/groups\/([0-9a-f]{32})\/action$/.exec(url.pathname);
    if (equbActionMatch && request.method === "POST") {
      try {
        const identity=await readIdentity();
        if (!identity || identity.email_verified !== true || !await accountIsActive(identity.sub)) {
          return new Response(JSON.stringify({ error:"Verified active PIP account required" }), { status:identity ? 403 : 401, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        const group=await env.DB.prepare("SELECT * FROM equb_groups WHERE id=?").bind(equbActionMatch[1]).first();
        if (!group) return new Response(JSON.stringify({ error:"Group not found" }), { status:404, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const membership=await env.DB.prepare("SELECT * FROM equb_members WHERE group_id=? AND uid=?").bind(group.id,identity.sub).first();
        if (!membership || membership.status !== "active") return new Response(JSON.stringify({ error:"Active membership required" }), { status:403, headers:{...corsHeaders,"Content-Type":"application/json"} });
        const body=await request.json();
        const action=String(body.action || "");
        const now=Date.now();
        const isAdmin=group.admin_uid===identity.sub;
        if (["approve","remove","transfer","start"].includes(action) && !isAdmin) {
          return new Response(JSON.stringify({ error:"Admin access required" }), { status:403, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        if (action==="approve" || action==="remove") {
          if (group.status!=="forming") return new Response(JSON.stringify({ error:"Membership changes are locked for this cycle" }), { status:409, headers:{...corsHeaders,"Content-Type":"application/json"} });
          const targetUid=typeof body.targetUid==="string" ? body.targetUid : "";
          if (!/^[A-Za-z0-9_-]{1,128}$/.test(targetUid)) return new Response(JSON.stringify({ error:"Invalid member" }), { status:400, headers:{...corsHeaders,"Content-Type":"application/json"} });
          const target=await env.DB.prepare("SELECT * FROM equb_members WHERE group_id=? AND uid=?").bind(group.id,targetUid).first();
          if (!target) return new Response(JSON.stringify({ error:"Member not found" }), { status:404, headers:{...corsHeaders,"Content-Type":"application/json"} });
          if (action==="approve" && target.status==="pending") {
            const result=await env.DB.prepare(`UPDATE equb_members SET status='active' WHERE group_id=? AND uid=? AND status='pending' AND EXISTS (SELECT 1 FROM equb_groups g WHERE g.id=? AND g.status='forming' AND g.admin_uid=? AND (SELECT COUNT(*) FROM equb_members WHERE group_id=g.id AND status='active')<g.max_members)`).bind(group.id,targetUid,group.id,identity.sub).run();
            if(!result.meta.changes)return new Response(JSON.stringify({error:"Membership state changed or member cap reached"}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
          } else if (action==="remove" && targetUid!==identity.sub && target.status!=="removed") {
            const result=await env.DB.prepare(`UPDATE equb_members SET status='removed' WHERE group_id=? AND uid=? AND status<>'removed' AND EXISTS (SELECT 1 FROM equb_groups WHERE id=? AND status='forming' AND admin_uid=?)`).bind(group.id,targetUid,group.id,identity.sub).run();
            if(!result.meta.changes)return new Response(JSON.stringify({error:"Group state changed"}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
          } else return new Response(JSON.stringify({ error:"Membership state cannot change" }), { status:409, headers:{...corsHeaders,"Content-Type":"application/json"} });
          await env.DB.prepare("INSERT INTO equb_membership_logs (id,group_id,actor_uid,target_uid,action,details,created_at) VALUES (?,?,?,?,?,?,?)").bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),group.id,identity.sub,targetUid,action,action==="approve"?"Approved before cycle lock":"Removed before cycle lock",now).run();
          return new Response(JSON.stringify({ success:true }), { status:200, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        if (action==="transfer") {
          if(group.status!=="forming") return new Response(JSON.stringify({error:"Membership locked"}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
          const targetUid=typeof body.targetUid==="string" ? body.targetUid : "";
          const target=await env.DB.prepare("SELECT role,status FROM equb_members WHERE group_id=? AND uid=?").bind(group.id,targetUid).first();
          if (!target || target.status!=="active" || targetUid===identity.sub) return new Response(JSON.stringify({ error:"Active target member required" }), { status:400, headers:{...corsHeaders,"Content-Type":"application/json"} });
          const changed=await env.DB.batch([
            env.DB.prepare(`UPDATE equb_groups SET admin_uid=?,updated_at=? WHERE id=? AND admin_uid=? AND status='forming' AND EXISTS(SELECT 1 FROM equb_members WHERE group_id=? AND uid=? AND status='active')`).bind(targetUid,now,group.id,identity.sub,group.id,targetUid),
            env.DB.prepare(`UPDATE equb_members SET role=CASE WHEN uid=? THEN 'admin' ELSE 'member' END WHERE group_id=? AND EXISTS(SELECT 1 FROM equb_groups WHERE id=? AND admin_uid=?)`).bind(targetUid,group.id,group.id,targetUid)
          ]);
          if(!changed[0].meta.changes)return new Response(JSON.stringify({error:"Administration changed or group locked"}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
          await env.DB.prepare("INSERT INTO equb_membership_logs (id,group_id,actor_uid,target_uid,action,details,created_at) VALUES (?,?,?,?,?,?,?)").bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),group.id,identity.sub,targetUid,"admin_transferred","Creator/Admin role transferred",now).run();
          return new Response(JSON.stringify({ success:true }), { status:200, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        if (action==="start") {
          if (group.status!=="forming") return new Response(JSON.stringify({ error:"Cycle already locked" }), { status:409, headers:{...corsHeaders,"Content-Type":"application/json"} });
          const members=(await env.DB.prepare("SELECT uid FROM equb_members WHERE group_id=? AND status='active'").bind(group.id).all()).results || [];
          if (members.length<2) return new Response(JSON.stringify({ error:"At least two active members are required" }), { status:400, headers:{...corsHeaders,"Content-Type":"application/json"} });
          const seed=bufferToHex(crypto.getRandomValues(new Uint8Array(32)));
          const commitment=await sha256Hex(`${group.id}:${group.cycle_number}:${seed}`);
          const rotation=await unbiasedFisherYates(members.map(member=>member.uid));
          const deadline=Number.isSafeInteger(body.deadlineAt)&&body.deadlineAt>now ? body.deadlineAt : now+(group.frequency==="daily"?86400000:group.frequency==="weekly"?604800000:2592000000);
          const cycleId=bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
          const rosterJson=JSON.stringify(rotation);
          const statements=[
            env.DB.prepare(`INSERT INTO equb_cycles (id,group_id,cycle_number,status,draw_commitment,draw_seed,draw_committed_at,draw_revealed_at,rotation_json,deadline_at,round_amount,recipient_uid,created_at,updated_at)
              SELECT ?,id,cycle_number,'locked',?,?,?,?,?,?,?,?,?,? FROM equb_groups g WHERE id=? AND status='forming' AND admin_uid=?
              AND (SELECT COUNT(*) FROM equb_members WHERE group_id=g.id AND status='active')=?
              AND NOT EXISTS(SELECT 1 FROM equb_members WHERE group_id=g.id AND status='active' AND uid NOT IN(SELECT value FROM json_each(?)))`)
              .bind(cycleId,commitment,seed,now,now,rosterJson,deadline,members.length*group.contribution_amount,rotation[0],now,now,group.id,identity.sub,rotation.length,rosterJson),
            env.DB.prepare(`UPDATE equb_groups SET status='locked',locked_at=?,deadline_at=?,updated_at=? WHERE id=? AND status='forming' AND EXISTS(SELECT 1 FROM equb_cycles WHERE id=? AND group_id=? AND cycle_number=equb_groups.cycle_number)`).bind(now,deadline,now,group.id,cycleId,group.id)
          ];
          for(const uid of rotation)statements.push(env.DB.prepare(`INSERT OR IGNORE INTO equb_contributions(id,group_id,cycle_number,round_number,uid,status,created_at)
            SELECT ?,group_id,cycle_number,1,?,'pending',? FROM equb_cycles WHERE id=?`).bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),uid,now,cycleId));
          const result=await env.DB.batch(statements);
          if(!result[0].meta.changes)return new Response(JSON.stringify({error:"Group roster changed or already locked"}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
          await env.DB.prepare("INSERT INTO equb_ledger (id,group_id,cycle_number,round_number,event_type,actor_uid,subject_uid,amount,details,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
            .bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),group.id,group.cycle_number,1,"cycle_locked",identity.sub,rotation[0],members.length*group.contribution_amount,`Random Fisher-Yates order locked; seed disclosure does not prove randomness`,now).run();
          return new Response(JSON.stringify({ success:true,seed,commitment,rotation,deadlineAt:deadline }), { status:200, headers:{...corsHeaders,"Content-Type":"application/json"} });
        }
        if (action==="post" || action==="comment") {
          const bodyText=String(body.body||"").trim();
          if (!bodyText || bodyText.length>2000) return new Response(JSON.stringify({error:"Post text must be 1-2000 characters"}),{status:400,headers:{...corsHeaders,"Content-Type":"application/json"}});
          if(action==="comment"){
            const parent=await env.DB.prepare("SELECT id FROM equb_posts WHERE id=? AND group_id=? AND kind='post'").bind(body.parentId||"",group.id).first();
            if(!parent)return new Response(JSON.stringify({error:"Room post not found"}),{status:404,headers:{...corsHeaders,"Content-Type":"application/json"}});
          }
          const postId=bufferToHex(crypto.getRandomValues(new Uint8Array(16)));
          await env.DB.prepare("INSERT INTO equb_posts (id,group_id,author_uid,author_alias,kind,parent_id,body,created_at) VALUES (?,?,?,?,?,?,?,?)")
            .bind(postId,group.id,identity.sub,membership.alias,action==="comment"?"comment":"post",action==="comment"&&(typeof body.parentId==="string"?body.parentId:null)||null,bodyText,now).run();
          return new Response(JSON.stringify({success:true,id:postId}),{status:201,headers:{...corsHeaders,"Content-Type":"application/json"}});
        }
        const respond=(payload,status=200)=>new Response(JSON.stringify(payload),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
        const cycle=await env.DB.prepare("SELECT * FROM equb_cycles WHERE group_id=? AND cycle_number=?").bind(group.id,group.cycle_number).first();
        if(!cycle || group.status!=="locked") return respond({error:"Start and lock a cycle first"},409);
        const round=Number(cycle.round_number),order=JSON.parse(cycle.rotation_json||"[]"),isRecipient=cycle.recipient_uid===identity.sub;
        if(!order.includes(identity.sub)||order[round-1]!==cycle.recipient_uid||round<1||round>order.length) return respond({error:"Invalid or private rotation"},409);
        const base=[group.id,group.cycle_number,round];
        const rows=(await env.DB.prepare("SELECT * FROM equb_contributions WHERE group_id=? AND cycle_number=? AND round_number=?").bind(...base).all()).results||[];
        const others=order.filter(uid=>uid!==cycle.recipient_uid);
        const allConfirmed=others.every(uid=>rows.some(r=>r.uid===uid&&r.status==="confirmed"));
        if(action==="receipt"){
          if(isRecipient||cycle.payout_status==="confirmed") return respond({error:"Recipient retains own share; round closed or self payment not required"},409);
          const ref=String(body.receiptRef||"").trim();if(ref.length<4||ref.length>180)return respond({error:"Non-sensitive external reference required"},400);
          const duplicate=await env.DB.prepare("SELECT id FROM equb_contributions WHERE receipt_ref=? AND receipt_ref IS NOT NULL").bind(ref).first();
          if(duplicate)return respond({error:"Reference already recorded"},409);
          const result=await env.DB.prepare("UPDATE equb_contributions SET status='proof_submitted',receipt_ref=?,evidence=?,fee_amount=0,submitted_at=? WHERE group_id=? AND cycle_number=? AND round_number=? AND uid=? AND status='pending'")
            .bind(ref,String(body.evidence||"").trim().slice(0,200),now,...base,identity.sub).run();
          if(!result.meta.changes)return respond({error:"Contribution not pending or already recorded"},409);
          return respond({success:true,realMoneyEnabled:false});
        }
        if(action==="receipt_confirm"||action==="dispute"){
          if(!isRecipient||cycle.payout_status==="confirmed")return respond({error:"Current recipient acknowledgement required"},403);
          const target=String(body.targetUid||"");
          if(!others.includes(target))return respond({error:"Invalid contribution member"},400);
          const result=await env.DB.prepare("UPDATE equb_contributions SET status=?,confirmed_at=? WHERE group_id=? AND cycle_number=? AND round_number=? AND uid=? AND status='proof_submitted'")
            .bind(action==="receipt_confirm"?"confirmed":"disputed",action==="receipt_confirm"?now:null,...base,target).run();
          if(!result.meta.changes)return respond({error:"No pending proof"},409);
          return respond({success:true,realMoneyEnabled:false});
        }
        if(action==="payout_confirm"){
          if(!isRecipient)return respond({error:"Only designated recipient may acknowledge"},403);
          if(!allConfirmed||cycle.payout_status==="confirmed")return respond({error:"All other contributions must be acknowledged first"},409);
          const evidence=String(body.evidence||"").trim();
          if(evidence.length<4)return respond({error:"Acknowledgement note required"},400);
          const result=await env.DB.prepare("UPDATE equb_cycles SET payout_status='confirmed',payout_evidence=?,status='completed',updated_at=? WHERE id=? AND round_number=? AND payout_status<>'confirmed'")
            .bind(evidence.slice(0,200),now,cycle.id,round).run();
          if(!result.meta.changes)return respond({error:"Round already changed"},409);
          return respond({success:true,realMoneyEnabled:false});
        }
        if(action==="resolve_deadline"){
          if(cycle.payout_status==="confirmed")return respond({error:"Round complete"},409);
          if(Number(cycle.deadline_at)>now)return respond({success:true,status:"not_due"});
          await env.DB.prepare("UPDATE equb_cycles SET status='awaiting_payout',payout_status='awaiting_confirmation',updated_at=? WHERE id=? AND round_number=? AND payout_status<>'confirmed'").bind(now,cycle.id,round).run();
          return respond({success:true,status:"awaiting_payout",realMoneyEnabled:false});
        }
        if(action==="reset_vote"){
          if(round!==order.length||cycle.payout_status!=="confirmed")return respond({error:"Voting opens when every member has received the pot"},409);
          let votes={};try{votes=JSON.parse(cycle.reset_vote_json||"{}")}catch{}
          votes[identity.sub]=body.reset===true;
          await env.DB.prepare("UPDATE equb_cycles SET reset_vote_json=?,updated_at=? WHERE id=? AND round_number=?").bind(JSON.stringify(votes),now,cycle.id,round).run();
          return respond({success:true,yesCount:order.filter(uid=>votes[uid]===true).length,quorum:order.length});
        }
        if(action==="advance_round"){
          if(!isAdmin)return respond({error:"Administrator required"},403);
          if(!allConfirmed||cycle.payout_status!=="confirmed")return respond({error:"Current round must be acknowledged"},409);
          const nextCycle=round===order.length;
          const nextRound=nextCycle?1:round+1;
          const nextNumber=nextCycle?Number(group.cycle_number)+1:Number(group.cycle_number);
          const deadline=now+(group.frequency==="daily"?86400000:group.frequency==="weekly"?604800000:2592000000);
          let nextOrder=order;
          if(nextCycle){let votes={};try{votes=JSON.parse(cycle.reset_vote_json||"{}")}catch{}if(order.every(uid=>votes[uid]===true))nextOrder=await unbiasedFisherYates(order);}
          const nextId=nextCycle?bufferToHex(crypto.getRandomValues(new Uint8Array(16))):cycle.id;
          const recipient=nextOrder[nextRound-1];
          const statements=[];
          if(nextCycle){
            statements.push(env.DB.prepare("INSERT INTO equb_cycles(id,group_id,cycle_number,round_number,status,rotation_json,deadline_at,round_amount,recipient_uid,created_at,updated_at) SELECT ?,?,?,1,'locked',?,?,?, ?,?,? FROM equb_groups WHERE id=? AND cycle_number=?").bind(nextId,group.id,nextNumber,JSON.stringify(nextOrder),deadline,order.length*group.contribution_amount,recipient,now,now,group.id,group.cycle_number));
            statements.push(env.DB.prepare("UPDATE equb_groups SET cycle_number=?,deadline_at=?,updated_at=? WHERE id=? AND cycle_number=?").bind(nextNumber,deadline,now,group.id,group.cycle_number));
          }else{
            statements.push(env.DB.prepare("UPDATE equb_cycles SET round_number=?,status='locked',recipient_uid=?,deadline_at=?,payout_status='not_started',payout_evidence=NULL,updated_at=? WHERE id=? AND round_number=? AND payout_status='confirmed'").bind(nextRound,recipient,deadline,now,cycle.id,round));
            statements.push(env.DB.prepare("UPDATE equb_groups SET deadline_at=?,updated_at=? WHERE id=? AND cycle_number=?").bind(deadline,now,group.id,group.cycle_number));
          }
          for(const uid of nextOrder)statements.push(env.DB.prepare("INSERT OR IGNORE INTO equb_contributions(id,group_id,cycle_number,round_number,uid,status,created_at) VALUES (?,?,?,?,?,'pending',?)").bind(bufferToHex(crypto.getRandomValues(new Uint8Array(16))),group.id,nextNumber,nextRound,uid,now));
          const results=await env.DB.batch(statements);
          if(!results[0].meta.changes)return respond({error:"Round already changed"},409);
          return respond({success:true,cycleNumber:nextNumber,roundNumber:nextRound,realMoneyEnabled:false});
        }
        return new Response(JSON.stringify({error:"Unknown Equb action"}),{status:400,headers:{...corsHeaders,"Content-Type":"application/json"}});
      } catch (_) {
        return new Response(JSON.stringify({ error:"Equb action could not be completed" }), { status:500, headers:{...corsHeaders,"Content-Type":"application/json"} });
      }
    }


return new Response('Not found',{status:404})
}

