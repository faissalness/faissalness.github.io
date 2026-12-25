import {initializeApp,getApps,getApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {firebaseConfig} from "/firebase-config.js";
const candidate=new URLSearchParams(location.search).get("next")||"/studio/";const next=/^\/bot\/\?site=(?:[a-z0-9][a-z0-9-]{1,39}|x_[a-f0-9]{32})$/.test(candidate)||/^\/(studio|museum|custom-sites|order|bot|starter-pack)\/$/.test(candidate)||/^\/museum\/\?slot=[123]$/.test(candidate)||/^\/studio\/\?step=publish$/.test(candidate)?candidate:"/studio/";
const a=getAuth(getApps().length?getApp():initializeApp(firebaseConfig));
const form=document.querySelector("#login"),status=document.querySelector("#status"),logout=document.querySelector("#logout");
const studio=next==="/studio/?step=publish";
const guided=(studio||next==="/starter-pack/") && !!document.getElementById("buyer");
const copy={
 en:{
  back:"Back to Starter Pack",toggle:"Svenska",title:"Sign in",
  info:"$7 USD once. Sign in with the verified FJ account you’ll use for your download. You can review the terms before paying.",
  email:"Email",password:"Password",logout:"Sign out",
  help:"New to FJ? How to get an account",
  membership:"Creating an account also sends a membership request to FJ. Private tools need separate approval. Buying the pack does not grant access.",
  request:"Open FJ Home in a new tab. Complete the quick check and choose “Request access”.",
  verify:"Enter your email and a new password. Follow the verification link in your email. It leads to FJ Home.",
  returnHere:"Come back to this tab and sign in with the same email. If you closed it, open Starter Pack and select “Sign in to buy”.",
  register:"Open FJ Home in a new tab",
  out:"",verified:"Signed in. Use “Back to Starter Pack” to continue.",
  pending:"Verify your email, then sign out and sign back in here to continue.",
  busy:"Signing in…",error:"Couldn’t sign in. Check your email and password and try again."
 },
 sv:{
  back:"Tillbaka till Starter Pack",toggle:"English",title:"Logga in",
  info:"Engångspris 7 USD. Logga in med det FJ-konto du vill använda för nedladdningen. E-postadressen måste vara bekräftad. Du kan läsa villkoren innan du betalar.",
  email:"E-post",password:"Lösenord",logout:"Logga ut",
  help:"Ny hos FJ? Så skapar du ett konto",
  membership:"När du skapar ett konto skickas även en medlemsansökan till FJ. Privata verktyg kräver separat godkännande. Köpet ger ingen sådan åtkomst.",
  request:"Öppna FJ:s startsida i en ny flik. Gör den enkla kontrollen och välj ”Request access”.",
  verify:"Ange din e-postadress och ett nytt lösenord. Följ bekräftelselänken i mejlet. Den leder till FJ:s startsida.",
  returnHere:"Återvänd till den här fliken och logga in med samma e-postadress. Om du har stängt fliken öppnar du Starter Pack och väljer ”Logga in för att köpa”.",
  register:"Öppna FJ:s startsida i en ny flik",
  out:"",verified:"Du är inloggad. Välj ”Tillbaka till Starter Pack” för att fortsätta.",
  pending:"Bekräfta din e-postadress. Logga sedan ut och in igen här för att fortsätta.",
  busy:"Loggar in…",error:"Det gick inte att logga in. Kontrollera e-postadressen och lösenordet och försök igen."
 }
};
if(studio){
 Object.assign(copy.en,{
  back:"Back to Studio",info:"Sign in with your verified FJ email to publish.",
  membership:"Creating an FJ account also requests membership. Free FJ hosting and private tools have separate approvals.",
  returnHere:"Return to this tab and sign in. If you closed it, reopen Studio in this browser and choose Publish.",
  verified:"Signed in. Choose “Back to Studio” to continue."
 });
 Object.assign(copy.sv,{
  back:"Tillbaka till Studio",info:"Logga in med din bekräftade FJ-e-postadress för att publicera.",
  membership:"När du skapar ett FJ-konto ansöker du också om medlemskap. Gratis webbhotell hos FJ och privata verktyg har separata godkännanden.",
  returnHere:"Gå tillbaka till den här fliken och logga in. Om du stängt fliken öppnar du Studio i samma webbläsare och väljer Publish.",
  verified:"Du är inloggad. Välj ”Tillbaka till Studio” för att fortsätta."
 });
 document.querySelector("#buyer h1").textContent="FJ Studio";
 document.getElementById("pack-link").href=next;
}
let language=/^sv(?:-|$)/i.test(navigator.language)?"sv":"en",state="out";
function message(key,defaultText){
 state=key;
 status.textContent=guided?copy[language][key]:defaultText;
}
function renderGuide(){
 const t=copy[language],el=id=>document.getElementById(id);
 el("studio-intro").hidden=true;
 el("buyer").hidden=false;
 document.querySelector("a.small").hidden=true;
 document.title=(studio?"FJ Studio":"Starter Pack")+" · "+t.title;
 el("buyer").lang=form.closest("section").lang=language;
 el("buyer-language").lang=language==="sv"?"en":"sv";
 for(const [id,key] of Object.entries({"pack-link":"back","buyer-language":"toggle","buyer-info":"info","buyer-membership":"membership","buyer-request":"request","buyer-verify":"verify","buyer-return":"returnHere","buyer-register":"register","email-label":"email","password-label":"password","logout":"logout"})){
   el(id).textContent=t[key];
 }
 document.querySelector("#buyer-help summary").textContent=t.help;
 document.querySelector("section h2").textContent=form.querySelector("button").textContent=t.title;
 status.textContent=t[state];
 el("buyer-help").hidden=form.hidden;
}
if(guided){
 renderGuide();
 document.getElementById("buyer-language").onclick=()=>{
  language=language==="sv"?"en":"sv";
  renderGuide();
 };
}
onAuthStateChanged(a,u=>{
 form.hidden=!!u;
 logout.hidden=!u;
 if(guided)document.getElementById("buyer-help").hidden=!!u;
 if(u?.emailVerified)message("verified","Signed in. Choose a tool.");
 else if(u)message("pending","Email must be verified via the main FJ account before publishing.");
 else message("out","Sign in with your existing FJ account.");
});
form.addEventListener("submit",async e=>{
 e.preventDefault();
 message("busy","Signing in…");
 try{
  const u=(await signInWithEmailAndPassword(a,document.querySelector("#email").value,document.querySelector("#password").value)).user;
  document.querySelector("#password").value="";
  if(u.emailVerified)location.assign(next);
  else message("pending","Email verification required.");
 }catch{
  document.querySelector("#password").value="";
  message("error","Sign-in unavailable. Verify your FJ credentials and account settings.");
 }
});
logout.onclick=()=>signOut(a);
