import {askConfirm,askReason,informPanel} from '../inline-dialog.mjs';
import {initializeApp,getApps,getApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {firebaseConfig} from "/firebase-config.js";
const a=getAuth(getApps().length?getApp():initializeApp(firebaseConfig));
const $=id=>document.getElementById(id);
let user=null;
const elem=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x};
const time=t=>Number.isSafeInteger(t)?new Date(t*1000).toLocaleDateString():'Not verified';
async function req(path,options={}){
 const u=user;if(!u?.emailVerified)throw Error('Sign in with verified FJ email');
 const r=await fetch(path,{...options,headers:{'Authorization':'Bearer '+await u.getIdToken(),'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(u!==user)throw Error('Sign-in changed');
 const j=await r.json();if(!r.ok)throw Error(j.error||'Order unavailable');return j;
}
function link(text,url,allowed){try{const u=new URL(url);if(u.origin!==allowed||u.username||u.password)return null;const a=elem('a',text);a.href=u.href;return a}catch{return null}}
function draw(o){
 const box=elem('article','');box.append(elem('h2','Studio annual page · '+(o.status==='paid'?'Paid':'Pending')),elem('p','USD $10/year, automatically renewing until cancelled.'),elem('p','Provider status: '+(o.providerStatus||'Pending')));
 if(o.status==='paid'){
  box.append(elem('p','Verified paid access through: '+time(o.hostingExpiresAt)),elem('p',o.cancelAtPeriodEnd?'Renewal cancelled. No future renewal expected.':'Expected next renewal: '+time(o.nextRenewalAt)));
  if(o.url){const a=link('Open verified published site',o.url,'https://fj-studio-public.jimyass.workers.dev');if(a)box.append(a)}
  if(!o.cancelAtPeriodEnd){const b=elem('button','Cancel future renewal');b.onclick=async()=>{if(!await askConfirm('Cancel annual renewal? Your existing paid term remains. This is not a refund request.'))return;b.disabled=true;try{await req('/orders/'+encodeURIComponent(o.id)+'/cancel',{method:'POST',body:JSON.stringify({confirmCancelRenewal:true})});await load()}catch(e){$('status').textContent=e.message;b.disabled=false}};box.append(b)}
 }else if(o.checkoutUrl){const a=link('Resume secure Stripe checkout',o.checkoutUrl,'https://checkout.stripe.com');if(a)box.append(a)}
 if(['territory_review','refund_review','dispute_review'].includes(o.providerStatus))box.append(elem('p','Payment needs support review. Contact fj.ethio@gmail.com promptly; do not make a duplicate payment.'));
 if(o.status==='paid'&&o.acceptedTerms){const b=elem('button','Download order receipt');b.onclick=()=>downloadReceipt('Studio annual page',o.id,'USD 10.00 yearly',o.paidAt,o.invoiceId,o.acceptedTerms);box.append(b)}
 if(o.acceptedTerms){const details=elem('details','');details.append(elem('summary','Accepted terms and support'),elem('p',o.acceptedTerms));box.append(details)}
 $('orders').append(box);
}
function drawMuseum(r){
 const box=elem('article','');box.append(elem('h2','Museum slot '+r.slotId+' · '+r.status),elem('p','USD $5, 30 days, one-time. No automatic renewal.'));
 if(r.endsAt)box.append(elem('p','Display term ends: '+time(r.endsAt)));
 if(r.checkoutUrl){const a=link('Review existing Stripe checkout',r.checkoutUrl,'https://checkout.stripe.com');if(a)box.append(a)}
 const a=elem('a','Manage submission or withdrawal in Museum');a.href='/museum/';box.append(a);
 if(r.endsAt&&r.acceptedTerms){const b=elem('button','Download order receipt');b.onclick=()=>downloadReceipt('Museum 30-day rental',r.orderId,'USD 5.00 one-time',r.paidAt||null,null,r.acceptedTerms);box.append(b)}
 if(r.acceptedTerms){const details=elem('details','');details.append(elem('summary','Accepted terms and support'),elem('p',r.acceptedTerms));box.append(details)}
 $('orders').append(box);
}
async function load(){
 $('orders').replaceChildren();$('review').hidden=true;$('review-items').replaceChildren();if(!user?.emailVerified){$('status').textContent='Sign in on FJ Studio with your verified account, then return to Orders.';return}
 $('status').textContent='Checking verified order records…';
 try{
  // URL order ID is a lookup hint only. Server requires Firebase owner and checks Stripe.
  const id=new URL(location.href).searchParams.get('id');const list=await req('/orders');
  if(id&&/^[a-f0-9-]{36}$/.test(id)&&list.orders.some(o=>o.id===id)){draw(await req('/orders/'+id))}
  for(const o of list.orders||[]){if(o.id===id)continue;try{draw(await req('/orders/'+o.id))}catch{draw(o)}}
  let rentals=[];try{rentals=(await req('/museum/my-rentals')).rentals||[]}catch{}
  for(const r of rentals){if(r.orderId===id){try{drawMuseum(await req('/museum/orders/'+r.orderId))}catch{drawMuseum(r)}}else drawMuseum(r)}
  try{const exceptions=await req('/orders/review');$('review').hidden=false;for(const [kind,rows] of Object.entries(exceptions)){if(!Array.isArray(rows))continue;for(const x of rows){const row=elem('article','');row.append(elem('h3',kind+' · '+x.reason),elem('p','Order: '+x.orderId),elem('p','Stripe Checkout session: '+(x.checkoutSession||'not yet verified')));if(x.subscriptionId)row.append(elem('p','Stripe subscription: '+x.subscriptionId));$('review-items').append(row)}}if(!$('review-items').children.length)$('review-items').append(elem('p','No payment review items.'));}catch{}
  $('status').textContent=list.orders?.length||rentals.length?'Orders checked. Payment and renewal status are provider-verified where available.':'No Studio orders or Museum rentals yet.';
 }catch(e){$('status').textContent=e.message}
}
$('refresh').onclick=load;onAuthStateChanged(a,u=>{user=u;$('profile-check').hidden=!(u?.emailVerified&&u.uid==='hDbzbNTC7pOuU2UFCjFksopbgaG3');$('profile-check-result').textContent='';load()});

$('check-profile').onclick=async()=>{try{const p=await req('/orders/profile-readiness');$('profile-check-result').textContent='Profile complete: '+(p.profileComplete?'YES':'NO')+' | Public business name: '+(p.hasPublicName?'YES':'NO')+' | Public support address: '+(p.hasPublicAddress?'YES':'NO')+' | Seller details configured for checkout: '+(p.checkoutSellerConfigured?'YES':'NO')+' | Studio merchant ready: '+(p.studioMerchantReady?'YES':'NO')+' | Studio checkout allowed: '+(p.studioCheckoutAllowed?'YES':'NO')+' | Museum merchant ready: '+(p.museumMerchantReady?'YES':'NO')+' | Museum checkout allowed: '+(p.museumCheckoutAllowed?'YES':'NO');}catch(e){$('profile-check-result').textContent=e.message;}};
$('ledger-export').onclick=async()=>{try{const cols=['provider_ref','order_id','sku','amount_minor','currency','buyer_billing_country','initial_billing_country','period_start','period_end','recorded_at'];const rows=[];let offset=0;do{const page=await req('/orders/ledger?offset='+offset);rows.push(...page.receipts);offset=page.nextOffset;}while(offset!==null&&rows.length<20000);function q(v){return '"'+String(v??'').replaceAll('"','""')+'"'};const blob=new Blob([[cols.join(','),...rows.map(r=>cols.map(c=>q(r[c])).join(','))].join('\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=elem('a','');a.href=url;a.download='fj-gross-receipts.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}catch(e){$('status').textContent=e.message;}};

function downloadReceipt(product,id,total,paidAt,invoice,terms){const data=['FJ | Customer order receipt',product,'Order: '+id,'Total: '+total,'Verified paid date: '+time(paidAt),invoice?'Stripe invoice reference: '+invoice:'','Accepted terms and seller contact:',terms,'This is the FJ order record. Stripe provides the authoritative payment receipt and any subsequent refund or tax document.'].filter(Boolean).join('\n');const blob=new Blob([data],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=elem('a','');a.href=url;a.download='fj-receipt-'+id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
