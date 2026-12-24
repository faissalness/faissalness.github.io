import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {firebaseConfig} from '/firebase-config.js';
const $=id=>document.getElementById(id),auth=getAuth(getApps().length?getApp():initializeApp(firebaseConfig));
let user=null,terms=null,busy=false,owner=false,ledgerBusy=false,ledgerEpoch=0,ledgerOffset=0,ledgerNext=null;
async function api(path,body){const u=user;if(!u?.emailVerified)throw Error('Verified sign-in required');const token=await u.getIdToken();if(user!==u)throw Error('Account changed');const r=await fetch('/starter/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});if(user!==u)throw Error('Account changed');if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Service unavailable');return r}
function show(o){$('download').hidden=o?.status!=='paid';$('refresh').hidden=!o;$('buy').hidden=!!o||!terms;$('status').textContent=o?'Order: '+o.status:terms?'Ready to purchase.':'Purchase unavailable.';if(o?.checkoutUrl){const u=new URL(o.checkoutUrl);if(u.origin==='https://checkout.stripe.com'){const a=document.createElement('a');a.textContent=' Resume checkout';a.href=u.href;$('status').append(a)}}}
async function load(){const u=user;if(!u?.emailVerified)return;const d=await (await api('status')).json();if(user!==u)return;if(!user?.emailVerified)return;owner=d.isOwner===true;$('owner-sales').hidden=!owner;terms=d.ready?d.terms:null;$('terms').textContent=terms?.text||'';show(d.order)}
async function action(fn){if(busy)return;busy=true;try{await fn()}catch(e){$('status').textContent=e.message}finally{busy=false}}
onAuthStateChanged(auth,u=>{user=u;owner=false;ledgerEpoch++;ledgerBusy=false;ledgerOffset=0;ledgerNext=null;$('owner-sales').open=false;$('owner-sales').hidden=true;$('sales-list').replaceChildren();$('sales-summary').textContent='Open to view verified receipts.';$('sales-prev').disabled=true;$('sales-next').disabled=true;$('sales-refresh').disabled=false;$('signin').hidden=!!u?.emailVerified;$('buy').hidden=true;$('download').hidden=true;$('refresh').hidden=true;$('terms').textContent='';terms=null;$('consent').checked=false;$('checkout').disabled=true;$('status').textContent='';if(u?.emailVerified)load().catch(e=>{if(user===u)$('status').textContent=e.message})});
$('consent').onchange=()=>{$('checkout').disabled=!$('consent').checked};
$('checkout').onclick=()=>action(async()=>{if(!$('consent').checked||!terms)return;const d=await(await api('checkout',{accepted:true,termsVersion:terms.version})).json();show(d.order);if(d.order?.checkoutUrl){const u=new URL(d.order.checkoutUrl);if(u.origin==='https://checkout.stripe.com')location.assign(u.href)}});
$('refresh').onclick=()=>action(async()=>show((await(await api('order')).json()).order));
$('download').onclick=()=>action(async()=>{const r=await api('download'),blob=await r.blob();const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='FJ-Small-Business-Website-Starter-Pack.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});

const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
async function loadSales(offset=0){
 if(!owner||!user?.emailVerified||!$('owner-sales').open||ledgerBusy)return;
 const u=user,t=++ledgerEpoch;ledgerBusy=true;$('sales-refresh').disabled=true;$('sales-prev').disabled=true;$('sales-next').disabled=true;
 try{
  const d=await(await api('ledger?offset='+offset)).json();
  if(user!==u||!owner||t!==ledgerEpoch)return;
  if(!Array.isArray(d.receipts)||!Number.isSafeInteger(d.grossMinor)||!Number.isSafeInteger(d.count)||!Number.isSafeInteger(d.reviewCount)||!Number.isSafeInteger(d.pendingCount)||!Number.isSafeInteger(d.checkDueCount))throw Error('Sales unavailable');
  ledgerOffset=offset;ledgerNext=Number.isSafeInteger(d.nextOffset)?d.nextOffset:null;
  $('sales-summary').textContent=money(d.grossMinor)+' gross · '+d.count+' verified payments · '+d.reviewCount+' need review · '+d.pendingCount+' pending ('+d.checkDueCount+' check due)';
  $('sales-list').replaceChildren();
  if(!d.receipts.length){const li=document.createElement('li');li.textContent='No receipts on this page.';$('sales-list').append(li)}
  for(const r of d.receipts){const li=document.createElement('li');const confirmed=Number.isSafeInteger(r.paid_at);const date=confirmed?new Date(r.paid_at*1000).toLocaleDateString('sv-SE'):'Payment unverified';li.textContent=[date,confirmed?money(r.amount_minor):money(r.amount_minor)+' order',r.status==='review'?'Refund/dispute review':r.status==='paid'?'Verified paid':'Review status',/^[A-Z]{2}$/.test(r.billing_country||'')?r.billing_country:'Country unknown'].join(' · ');$('sales-list').append(li)}
 }catch(e){if(user===u&&owner&&t===ledgerEpoch){$('sales-summary').textContent='Sales unavailable. Refresh to try again.';$('sales-list').replaceChildren()}}
 finally{if(t===ledgerEpoch){ledgerBusy=false;$('sales-refresh').disabled=false;$('sales-prev').disabled=ledgerOffset===0;$('sales-next').disabled=ledgerNext===null}}
}
$('owner-sales').addEventListener('toggle',()=>{if($('owner-sales').open)loadSales(0)});
$('sales-refresh').onclick=()=>loadSales(ledgerOffset);
$('sales-prev').onclick=()=>loadSales(Math.max(0,ledgerOffset-50));
$('sales-next').onclick=()=>{if(ledgerNext!==null)loadSales(ledgerNext)};
