import {initializeApp,getApps,getApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {firebaseConfig} from "/firebase-config.js";
const candidate=new URLSearchParams(location.search).get("next")||"/studio/";const next=/^\/(studio|museum|custom-sites|order|bot|starter-pack)\/$/.test(candidate)||/^\/museum\/\?slot=[123]$/.test(candidate)||/^\/studio\/\?step=publish$/.test(candidate)?candidate:"/studio/";
const a=getAuth(getApps().length?getApp():initializeApp(firebaseConfig));
const form=document.querySelector("#login"),status=document.querySelector("#status"),logout=document.querySelector("#logout");
onAuthStateChanged(a,u=>{form.hidden=!!u;logout.hidden=!u;status.textContent=u?(u.emailVerified?"Signed in. Choose a tool.":"Email must be verified via the main FJ account before publishing."):"Sign in with your existing FJ account.";});
form.addEventListener("submit",async e=>{e.preventDefault();status.textContent="Signing in…";try{const u=(await signInWithEmailAndPassword(a,document.querySelector("#email").value,document.querySelector("#password").value)).user;document.querySelector("#password").value="";if(u.emailVerified)location.assign(next);else status.textContent="Email verification required."}catch{document.querySelector("#password").value="";status.textContent="Sign-in unavailable. Verify your FJ credentials and account settings."}});
logout.onclick=()=>signOut(a);
