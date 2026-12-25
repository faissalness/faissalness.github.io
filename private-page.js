import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { connectAuthEmulator, getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { connectFirestoreEmulator, getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, ownerUid } from "./firebase-config.js";

const mark = document.querySelector("#fj");
const colors = ["#d2ff5a", "#ff70b7", "#86d9ff", "#f3f2ee", "#c6a7ff"];
function recolor() { if (mark) mark.style.color = colors[Math.floor(Math.random() * colors.length)]; }
if (mark) {
  mark.addEventListener("pointerenter", recolor);
  mark.addEventListener("touchstart", recolor, { passive: true });
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const signoutBtn = document.querySelector("#sign-out");
if (signoutBtn) {
  signoutBtn.addEventListener("click", async event => {
    event.currentTarget.disabled = true;
    try { await signOut(auth); } catch (_) { /* ignore */ }
    location.replace("/");
  });
}
const db = getFirestore(app);
if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
const access = document.querySelector("#frequency-access");
const accessStatus = document.querySelector("#frequency-access-status");
const content = document.querySelector("#protected-content");
const siteNav = document.querySelector("#site-nav");
let authVersion = 0;
function showAccess(message, checking = false) {
  content.hidden = true;
  siteNav.hidden = true;
  access.hidden = false;
  accessStatus.textContent = message;
  const link = access.querySelector("a.primary-button");
  if (link) link.hidden = checking;
}
onAuthStateChanged(auth, async user => {
  const version = ++authVersion;
  showAccess(user ? "Checking access…" : "Sign in to view this frequency.", Boolean(user));
  if (!user) return;
  if (!user.emailVerified) { showAccess("Verify your email to continue."); return; }
  try {
    const profile = user.uid === ownerUid ? null : await getDoc(doc(db, "users", user.uid));
    const isApproved = user.uid === ownerUid || (profile?.exists() && profile.data().approved === true);
    if (authVersion !== version || auth.currentUser?.uid !== user.uid) return;
    if (!isApproved) { showAccess("Waiting for approval."); return; }
    siteNav.hidden = false;
    content.hidden = false;
    content.classList.add("home-reveal");
    access.hidden = true;
    document.dispatchEvent(new Event("fj:frequency-authorized"));
  } catch {
    if (authVersion === version) showAccess("Could not check access. Reload to try again.");
  }
}, () => showAccess("Could not check your session. Reload to try again."));

for (const button of document.querySelectorAll(".filter-button")) {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    for (const other of document.querySelectorAll(".filter-button")) other.setAttribute("aria-pressed", String(other === button));
    for (const card of document.querySelectorAll(".inspiration-card")) {
      card.hidden = filter !== "all" && !card.dataset.category.split(" ").includes(filter);
    }
  });
}
