import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {firebaseConfig} from '/firebase-config.js';
const $=id=>document.getElementById(id),auth=getAuth(getApps().length?getApp():initializeApp(firebaseConfig));
let user=null,terms=null,busy=false;
async function api(path,body){const u=user;if(!u?.emailVerified)throw Error('Verified sign-in required');const token=await u.getIdToken();if(user!==u)throw Error('Account changed');const r=await fetch('/starter/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});if(user!==u)throw Error('Account changed');if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Service unavailable');return r}
function show(o){$('download').hidden=o?.status!=='paid';$('refresh').hidden=!o;$('buy').hidden=!!o||!terms;$('status').textContent=o?'Order: '+o.status:terms?'Ready to purchase.':'Purchase unavailable.';if(o?.checkoutUrl){const u=new URL(o.checkoutUrl);if(u.origin==='https://checkout.stripe.com'){const a=document.createElement('a');a.textContent=' Resume checkout';a.href=u.href;$('status').append(a)}}}
async function load(){if(!user?.emailVerified)return;const d=await (await api('status')).json();terms=d.ready?d.terms:null;$('terms').textContent=terms?.text||'';show(d.order)}
async function action(fn){if(busy)return;busy=true;try{await fn()}catch(e){$('status').textContent=e.message}finally{busy=false}}
onAuthStateChanged(auth,u=>{user=u;$('signin').hidden=!!u?.emailVerified;$('buy').hidden=true;$('download').hidden=true;$('refresh').hidden=true;$('terms').textContent='';terms=null;$('consent').checked=false;$('checkout').disabled=true;$('status').textContent='';if(u?.emailVerified)load().catch(e=>{if(user===u)$('status').textContent=e.message})});
$('consent').onchange=()=>{$('checkout').disabled=!$('consent').checked};
$('checkout').onclick=()=>action(async()=>{if(!$('consent').checked||!terms)return;const d=await(await api('checkout',{accepted:true,termsVersion:terms.version})).json();show(d.order);if(d.order?.checkoutUrl){const u=new URL(d.order.checkoutUrl);if(u.origin==='https://checkout.stripe.com')location.assign(u.href)}});
$('refresh').onclick=()=>action(async()=>show((await(await api('order')).json()).order));
$('download').onclick=()=>action(async()=>{const r=await api('download'),blob=await r.blob();const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='FJ-Small-Business-Website-Starter-Pack.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
