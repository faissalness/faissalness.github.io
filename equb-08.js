// Copyright (c) 2026 FJ. All Rights Reserved.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, ownerUid } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const API = "https://fj-api.jimyass.workers.dev";
let activeUser = null;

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
  const token = await activeUser.getIdToken();
  const headers = { Authorization: `Bearer ${token}`, ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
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
    card.append(
      element("p", "eyebrow", `GROUP ${index + 1} · ${group.status.toUpperCase()}`),
      element("h3", "", group.name)
    );
    const meta = element("div", "equb-meta");
    ["", "", ""].forEach(() => meta.append(element("span")));
    const spans = meta.querySelectorAll("span");
    spans[0].textContent = `${group.schedule} round`;
    spans[1].textContent = `${group.contribution.toLocaleString()} fixed contribution`;
    spans[2].textContent = `${group.members.filter(m => m.status === "approved").length}/${group.maxMembers} members`;
    card.append(meta);
    card.append(element("p", "", group.rules || "No rules recorded."));

    const members = element("div", "equb-members");
    members.textContent = group.members.length
      ? group.members.map(m => `${m.pseudonym}${m.status === "pending" ? " (pending)" : ""}`).join(" · ")
      : "No approved members.";
    card.append(members);

    if (group.payoutLocked) {
      card.append(element("p", "equb-members", `Rotation locked for cycle ${group.cycle}.`));
    }

    const actions = element("div", "equb-actions");
    const myMember = group.members.find(m => m.uid === activeUser.uid);
    if (!myMember) {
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

    if (myMember?.role === "admin" || group.adminUid === activeUser.uid || activeUser.uid === ownerUid) {
      for (const member of group.members.filter(m => m.status === "pending")) {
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
          api(`/api/equb/groups/${group.id}/lock`, { method:"POST" })
            .then(result => { setStatus("Rotation locked. " + result.verification); loadGroups(); })
            .catch(error => setStatus(error.message, "error"));
        });
        actions.append(lock);
      }
    }
    card.append(actions);

    if (myMember?.status === "approved") {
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
  const form = new FormData(event.currentTarget);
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
    event.currentTarget.reset();
    $("#equb-create").hidden = true;
    setStatus("Equb group created.");
    await loadGroups();
  } catch (error) {
    setStatus(error.message, "error");
  }
});

onAuthStateChanged(auth, async user => {
  document.body.classList.remove("auth-pending");
  activeUser = user;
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
