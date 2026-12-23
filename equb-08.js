// Copyright (c) 2026 FJ. All Rights Reserved.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, ownerUid } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const API = "https://fj-api.jimyass.workers.dev";
let activeUser = null, authEpoch = 0;

const $ = selector => document.querySelector(selector);
function setStatus(message, state = "info") {
  const el = $("#equb-status");
  if (!el) return;
  if (!message) { el.hidden = true; el.textContent = ""; return; }
  el.textContent = message;
  el.dataset.state = state;
  el.hidden = false;
}

async function api(path, options = {}) {
  if (!activeUser) throw new Error("Sign in required");
  const epoch = authEpoch;
  const token = await activeUser.getIdToken();
  if (epoch !== authEpoch) throw Error("Sign-in changed.");
  const headers = { Authorization: `Bearer ${token}`, ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (epoch !== authEpoch) throw Error("Sign-in changed.");
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function renderGroups(groups) {
  const host = $("#equb-groups");
  host.replaceChildren();
  if (!groups.length) {
    host.append(element("p", "equb-members", "No Equb rooms yet. Create the first coordination group."));
    return;
  }
  groups.forEach((group, index) => {
    const card = element("article", "equb-card");
    const myMember = group.members.find(m => m.uid === activeUser.uid);
    const inRoom = myMember?.status === "approved";
    card.append(
      element("p", "eyebrow", `GROUP ${index + 1} · ${group.status.toUpperCase()}`),
      element("h3", "", group.name)
    );
    const meta = element("div", "equb-meta");
    ["", "", ""].forEach(() => meta.append(element("span")));
    const spans = meta.querySelectorAll("span");
    spans[0].textContent = `${group.schedule} round`;
    spans[1].textContent = `${group.contribution.toLocaleString()} fixed contribution`;
    spans[2].textContent = `${(group.approvedCount ?? group.members.filter(m => m.status === "approved").length)}/${group.maxMembers} members`;
    card.append(meta);
    if (inRoom) card.append(element("p", "", group.rules || "No rules recorded."));

    const members = element("div", "equb-members");
    members.textContent = inRoom && group.members.length
      ? group.members.map(m => `${m.pseudonym}${m.status === "pending" ? " (pending)" : ""}`).join(" · ")
      : myMember?.status === "pending" ? "Join request pending." : "Member details are private to the room.";
    card.append(members);

    if (group.payoutLocked) {
      card.append(element("p", "equb-members", `Rotation locked for cycle ${group.cycle}.`));
    }

    const actions = element("div", "equb-actions");
    if (!myMember && group.status === "open" && !group.payoutLocked && (group.approvedCount ?? 0) < group.maxMembers) {
      const join = element("button", "", "Request to join");
      join.type = "button";
      join.addEventListener("click", () => {
        const pseudonym = window.prompt("Choose a pseudonym (visible inside this room)", "Member");
        if (!pseudonym) return;
        const password = group.passwordProtected ? window.prompt("Enter the room password") : "";
        api(`/api/equb/groups/${group.id}/join`, {
          method: "POST",
          body: JSON.stringify({ pseudonym, password })
        }).then(() => { setStatus("Join request submitted."); loadGroups(); })
          .catch(error => setStatus(error.message, "error"));
      });
      actions.append(join);
    }

    if (inRoom && (myMember?.role === "admin" || group.adminUid === activeUser.uid)) {
      for (const member of group.members.filter(m => !group.payoutLocked && m.status === "pending")) {
        const approve = element("button", "", `Approve ${member.pseudonym}`);
        approve.type = "button";
        approve.addEventListener("click", () => {
          api(`/api/equb/groups/${group.id}/members/${member.uid}/approve`, { method:"POST" })
            .then(loadGroups).catch(error => setStatus(error.message, "error"));
        });
        actions.append(approve);
      }
      if (!group.payoutLocked) {
        const lock = element("button", "", "Lock cryptographic rotation");
        lock.type = "button";
        lock.addEventListener("click", () => {
          if (!confirm("Lock this roster and rotation for the entire cycle? Pending members will be excluded.")) return;
          api(`/api/equb/groups/${group.id}/lock`, { method:"POST" })
            .then(result => { setStatus("Rotation locked. " + result.verification); loadGroups(); })
            .catch(error => setStatus(error.message, "error"));
        });
        actions.append(lock);
      }
    }
    card.append(actions);

    if (inRoom) {
      if (group.realMoneyEnabled === false && group.payoutLocked) card.append(renderLedger(group));
      const postbox = element("form", "equb-postbox");
      const input = element("input");
      input.name = "body";
      input.maxLength = 2000;
      input.required = true;
      input.placeholder = "Post to this room…";
      input.setAttribute("aria-label", "Room post");
      const submit = element("button", "", "Post");
      submit.type = "submit";
      postbox.append(input, submit);
      postbox.addEventListener("submit", event => {
        event.preventDefault();
        api(`/api/equb/groups/${group.id}/posts`, { method:"POST", body: JSON.stringify({ body: input.value }) })
          .then(() => { setStatus("Post shared in the room."); input.value = ""; })
          .catch(error => setStatus(error.message, "error"));
      });
      card.append(postbox);
    }
    host.append(card);
  });
}

function renderLedger(group) {
  const panel = element("section", "equb-panel");
  panel.append(element("h4", "", "Locked rotation & external contribution records"));
  panel.append(element("p", "equb-members", "Record only an external payment already made by you. No money moves through FJ. Never enter account numbers, credentials or sensitive receipt images. Confirmation records a recipient's acknowledgement only."));
  const list = element("ol");
  const order = Array.isArray(group.payoutOrder) ? group.payoutOrder : [];
  for (const uid of order) list.append(element("li", "equb-members", group.members.find(m => m.uid === uid)?.pseudonym || "Member"));
  panel.append(list);
  const records = element("div", "equb-members", "Loading records…");
  const form = element("form", "equb-form");
  const round = element("select");
  round.setAttribute("aria-label", "Round to record");
  order.forEach((uid,i) => {if(uid!==activeUser.uid){const opt=element("option", "", "Round "+(i+1)+" → "+(group.members.find(m=>m.uid===uid)?.pseudonym||"Member"));opt.value=i+1;round.append(opt);}});
  const evidence=element("input"); evidence.setAttribute("aria-label","External payment reference (not sensitive)");evidence.placeholder="Non-sensitive reference or note";evidence.required=true;evidence.maxLength=200;
  const submit=element("button","primary-button","Record external contribution");submit.type="submit";
  form.append(round,evidence,submit);
  async function refresh() {
    try {
      const data = await api(`/api/equb/groups/${group.id}/ledger`);
      records.replaceChildren();
      if (!data.ledger?.length) records.append(element("p","","No external contributions recorded."));
      for (const entry of data.ledger || []) {
        const row=element("div","equb-actions");
        row.append(element("span","",`Round ${entry.round} · ${entry.payer_pseudonym} → ${entry.recipient_pseudonym} · ${entry.amount} · ${entry.status}`));
        if(entry.status==="submitted"&&entry.recipient_uid===activeUser.uid){
          const acknowledge=element("button","","Acknowledge receipt");acknowledge.type="button";
          acknowledge.addEventListener("click",async()=>{if(!confirm("Acknowledge only if the external contribution has actually arrived."))return;try{acknowledge.disabled=true;await api(`/api/equb/groups/${group.id}/ledger/${entry.id}/acknowledge`,{method:"POST"});await refresh();}catch(err){setStatus(err.message,"error");acknowledge.disabled=false;}});
          row.append(acknowledge);
        }
        records.append(row);
      }
    } catch(err) {records.textContent="Records unavailable: "+err.message;}
  }
  form.addEventListener("submit",async ev=>{ev.preventDefault();try{submit.disabled=true;await api(`/api/equb/groups/${group.id}/ledger`,{method:"POST",body:JSON.stringify({cycle:group.cycle,round:Number(round.value),evidence:evidence.value})});evidence.value="";await refresh();setStatus("External contribution recorded, awaiting recipient acknowledgement.");}catch(err){setStatus(err.message,"error");}finally{submit.disabled=false;}});
  if(round.options.length)panel.append(form);
  panel.append(records);refresh();return panel;
}

async function loadGroups() {
  try {
    const data = await api("/api/equb/groups");
    renderGroups(data.groups || []);
  } catch (error) {
    setStatus(error.message, "error");
  }
}

$("#equb-new").addEventListener("click", () => { $("#equb-create").hidden = false; });
$("#equb-close-create").addEventListener("click", () => { $("#equb-create").hidden = true; });
$("#equb-create-form").addEventListener("submit", async event => {
  event.preventDefault();
  const creator = event.currentTarget;
  const form = new FormData(creator);
  const submit = creator.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await api("/api/equb/groups", {
      method: "POST",
      body: JSON.stringify({
        name: form.get("name"),
        pseudonym: form.get("pseudonym"),
        contribution: Number(form.get("contribution")),
        schedule: form.get("schedule"),
        maxMembers: Number(form.get("maxMembers")),
        password: form.get("password"),
        rules: form.get("rules")
      })
    });
    creator.reset();
    $("#equb-create").hidden = true;
    setStatus("Equb group created.");
    await loadGroups();
  } catch (error) {
    setStatus(error.message, "error");
  } finally { submit.disabled = false; }
});

onAuthStateChanged(auth, async user => {
  document.body.classList.remove("auth-pending");
  authEpoch++;
  activeUser = user;
  $("#equb-groups").replaceChildren();
  $("#equb-create").hidden = true;
  $("#equb-create-form").reset();
  setStatus("");
  if (!user) {
    $("#equb-auth").hidden = false;
    $("#equb-app").hidden = true;
    setStatus("Sign in to participate in Equb.", "error");
    return;
  }
  $("#equb-auth").hidden = true;
  $("#equb-app").hidden = false;
  await loadGroups();
});
