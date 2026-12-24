import encoded from './starter-private.mjs';
import {configuredSeller} from './checkout-profile.mjs';
import {gateway,ownerRef} from './merchant.mjs';
const sku='starter_pack',hash='835fde001e66134f0674d7495d7a82a7c0fd4ac459bff5c314dc06cfaa01a226';
const enc=new TextEncoder(),now=()=>Math.floor(Date.now()/1000),hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const sha=async v=>hex(await crypto.subtle.digest('SHA-256',v)),sql=(e,q,...a)=>e.COMMERCE_DB.prepare(q).bind(...a);
const err=(status,message)=>Object.assign(new Error(message),{status}),json=(d,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const idOK=s=>typeof s==='string'&&/^cs_live_[A-Za-z0-9_-]{8,240}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const own=(e,u)=>sql(e,'SELECT * FROM starter_orders WHERE uid=?',u).first();
const payReady=a=>a?.checkoutAllowed===true&&a.accountReady===true&&a.livemode===true&&a.charges_enabled===true&&a.payouts_enabled===true&&a.details_submitted===true&&a.card_payments_active===true;
const sellerTerms=async e=>{const s=configuredSeller(e);if(!s||e.STARTER_TERMS_REVIEWED!=='true'||e.PAID_TAX_REPORTING_ACCEPTED!=='true')return null;const text='USD $7 total, one-time. Three Swedish-first editable HTML templates, offline editor and publication instructions. No subscription, domain, hosting, support service, backend forms, online payments or bookings included. License permits your own or genuine customized client websites; no redistribution of the template pack. Digital ZIP download after payment. Applicable consumer rights, including withdrawal/refund rights, are preserved; no waiver is requested. Contact '+s.email+' for complaints, withdrawal or refund requests. Seller: '+s.name+' · '+s.address+' · '+s.email;return {text,version:'starter-v1-'+(await sha(enc.encode(text))).slice(0,20)}};
async function bytes(){try{const b=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));return b.length===26389&&await sha(b)===hash?b:null}catch{return null}}
const enabled=e=>e.STARTER_ENABLED==='true'&&e.CHECKOUT_ENABLED==='true'&&e.MERCHANT_REVIEWED==='true';
async function proof(e,o,sid,op='read'){
 const b={op,sku,orderId:o.id,siteId:o.id,ownerRef:await ownerRef(o),...(op==='create'?{expiresAt:o.created_at+3600}:{sessionId:sid})};
 const s=await gateway(e,b);
 if(!idOK(s.id)||s.mode!=='payment'||s.livemode!==true||s.currency!=='usd'||s.amount_total!==700||s.client_reference_id!==o.id||s.metadata?.fj_order_id!==o.id||s.metadata?.fj_site_id!==o.id||s.metadata?.fj_owner_ref!==b.ownerRef||s.metadata?.fj_product!==sku||s.expires_at!==o.created_at+3600||(sid&&s.id!==sid))throw err(409,'Payment evidence mismatch');
 return s;
}
async function reconcile(e,o,sid=o.session_id,requirePaid=false){
 if(!idOK(sid))return o;
 const s=await proof(e,o,sid);
 const status=s.refunded===true||s.disputed===true?'review':s.status==='complete'&&s.payment_status==='paid'&&s.paymentVerified===true&&s.refunded===false&&s.disputed===false?'paid':s.status==='expired'?'expired':'pending';
 await sql(e,"UPDATE starter_orders SET session_id=COALESCE(session_id,?),status=CASE WHEN status='review' THEN 'review' WHEN status='paid' AND ? IN ('pending','expired') THEN 'paid' ELSE ? END,paid_at=CASE WHEN ?='paid' THEN COALESCE(paid_at,?) ELSE paid_at END,billing_country=?,last_checked=? WHERE id=? AND (session_id IS NULL OR session_id=?)",sid,status,status,status,now(),/^[A-Z]{2}$/.test(s.billingCountry||'')?s.billingCountry:null,now(),o.id,sid).run();
 if(requirePaid&&status!=='paid')throw err(403,'Verified payment required');
 return own(e,o.uid);
}
// Existing hourly Worker cron: read-only provider proof, five oldest due sessions.
// Unverified, expired and refunded states never become newly fulfilled without proof.
export async function reconcileStarterPending(e){
 if(!e.COMMERCE_DB||!e.VIP_STRIPE?.fetch)return;
 const t=now();
 const due=await sql(e,"SELECT * FROM starter_orders WHERE status='pending' AND session_id IS NOT NULL AND COALESCE(last_checked,0)<=? ORDER BY COALESCE(last_checked,0),created_at,id LIMIT 5",t-3600).all();
 for(const o of due.results||[]){
  try{
   // Record attempts even on provider failure: rotate rather than starving newer rows.
   await sql(e,"UPDATE starter_orders SET last_checked=? WHERE id=? AND status='pending' AND COALESCE(last_checked,0)<=?",t,o.id,t-3600).run();
   await reconcile(e,o);
  }catch{/* No order identifiers or provider responses are logged. */}
 }
}
const expose=o=>o?{id:o.id,status:o.status,amountMinor:700,currency:'USD',terms:o.terms_text,paidAt:o.paid_at,checkoutUrl:o.status==='pending'&&now()<o.created_at+3600?o.checkout_url:null}:null;
async function body(req){const reader=req.body?.getReader();if(!reader)throw err(400,'JSON required');let s='',size=0;const d=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();throw err(413,'Request too large')}s+=d.decode(value,{stream:true})}try{return JSON.parse(s+d.decode())}catch{throw err(400,'Invalid JSON')}}
const isOwner=(e,u)=>u?.email_verified===true&&u.sub==='hDbzbNTC7pOuU2UFCjFksopbgaG3'&&e.MUSEUM_OWNER_UID===u.sub;
export async function starterRoute(req,e,user){
 const path=new URL(req.url).pathname;
 if(user?.email_verified!==true||!user.sub)throw err(401,'Verified email sign-in required');
 if(path==='/starter/ledger'&&req.method==='GET'){
  if(!isOwner(e,user))throw err(403,'Owner only');
  const offset=Number(new URL(req.url).searchParams.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0||offset>100000)throw err(400,'Invalid page');
  const summary=await sql(e,"SELECT COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN 1 ELSE 0 END),0) AS count,COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN amount_minor ELSE 0 END),0) AS gross,COALESCE(SUM(CASE WHEN status='review' THEN 1 ELSE 0 END),0) AS review,COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END),0) AS pending,COALESCE(SUM(CASE WHEN status='pending' AND session_id IS NOT NULL AND COALESCE(last_checked,0)<=? THEN 1 ELSE 0 END),0) AS due FROM starter_orders",now()-3600).first();
  const rows=await sql(e,"SELECT amount_minor,currency,status,paid_at,billing_country FROM starter_orders WHERE paid_at IS NOT NULL OR status='review' ORDER BY COALESCE(paid_at,last_checked,created_at) DESC,id LIMIT 51 OFFSET ?",offset).all();
  const receipts=(rows.results||[]).slice(0,50);return json({receipts,grossMinor:summary.gross,count:summary.count,reviewCount:summary.review,pendingCount:summary.pending,checkDueCount:summary.due,currency:'USD',nextOffset:(rows.results||[]).length>50?offset+50:null,offset});
 }
 if(path==='/starter/status'&&req.method==='GET'){
  const terms=await sellerTerms(e),draft=await own(e,user.sub);let ready=false;
  if(enabled(e)&&terms&&await bytes())try{ready=payReady(await gateway(e,{op:'ready',sku}))}catch{}
  return json({ready,price:700,currency:'USD',terms:ready?terms:null,order:expose(draft),isOwner:isOwner(e,user)});
 }
 if(path==='/starter/order'&&req.method==='GET'){let o=await own(e,user.sub);if(o?.session_id)o=await reconcile(e,o);return json({order:expose(o)})}
 if(path==='/starter/checkout'&&req.method==='POST'){
  const t=await sellerTerms(e);if(!enabled(e)||!t||!await bytes())throw err(503,'Pack not available for purchase');
  const d=await body(req);if(d?.accepted!==true||d.termsVersion!==t.version)throw err(400,'Current terms must be accepted');
  if(!payReady(await gateway(e,{op:'ready',sku})))throw err(503,'Merchant unavailable');
  await sql(e,'INSERT OR IGNORE INTO starter_orders(id,uid,created_at,terms_version,terms_text,amount_minor,currency) VALUES(?,?,?,?,?,700,?)',crypto.randomUUID(),user.sub,now(),t.version,t.text,'usd').run();
  let o=await own(e,user.sub);if(o.session_id){o=await reconcile(e,o);return json({order:expose(o)})}
  if(o.terms_version!==t.version||o.created_at+3600-now()<1800)throw err(409,'Existing order needs review; contact support');
  const s=await proof(e,o,null,'create');const u=new URL(s.url);
  if(s.status!=='open'||s.payment_status!=='unpaid'||u.origin!=='https://checkout.stripe.com'||u.username||u.password||u.pathname!=='/c/pay/'+s.id)throw err(503,'Checkout unavailable');
  await sql(e,"UPDATE starter_orders SET session_id=?,checkout_url=? WHERE id=? AND status='pending' AND (session_id IS NULL OR session_id=?)",s.id,s.url,o.id,s.id).run();
  o=await own(e,user.sub);if(o.session_id!==s.id)throw err(409,'Session mismatch');return json({order:expose(o)});
 }
 if(path==='/starter/download'&&req.method==='GET'){
  let o=await own(e,user.sub);if(!o?.session_id)throw err(404,'Purchase required');o=await reconcile(e,o,o.session_id,true);if(o.status!=='paid')throw err(403,'Verified payment required');const b=await bytes();if(!b)throw err(503,'Download unavailable; contact support');
  return new Response(b,{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="FJ-Small-Business-Website-Starter-Pack.zip"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 throw err(404,'Not found');
}
// Signed event is a wakeup only, never payment authority. No customer data retained.
export async function starterWebhook(req,e){
 if(req.method!=='POST'||!e.STARTER_WEBHOOK_SECRET)return json({error:'Not available'},404);
 const signature=req.headers.get('Stripe-Signature')||'',parts=signature.split(','),ts=parts.filter(p=>p.startsWith('t=')),sigs=parts.filter(p=>p.startsWith('v1=')).map(p=>p.slice(3));
 if(ts.length!==1||!/^t=\d{10}$/.test(ts[0])||Math.abs(now()-Number(ts[0].slice(2)))>300||!sigs.length)return json({error:'Unauthorized'},401);
 const reader=req.body?.getReader();if(!reader)return json({error:'Unauthorized'},401);let n=0,arr=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>65536){await reader.cancel();return json({error:'Too large'},413)}arr.push(value)}
 const raw=new Uint8Array(n),prefix=enc.encode(ts[0].slice(2)+'.');let offset=0;for(const c of arr){raw.set(c,offset);offset+=c.length}const msg=new Uint8Array(prefix.length+n);msg.set(prefix);msg.set(raw,prefix.length);
 const key=await crypto.subtle.importKey('raw',enc.encode(e.STARTER_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);let ok=false;for(const sig of sigs)if(/^[0-9a-f]{64}$/.test(sig)&&await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),msg))ok=true;
 if(!ok)return json({error:'Unauthorized'},401);
 let event;try{event=JSON.parse(new TextDecoder().decode(raw))}catch{return json({error:'Invalid event'},400)}
 const s=event.data?.object;if(event.livemode!==true||!['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.expired'].includes(event.type)||s?.metadata?.fj_product!==sku||!uuid(s.metadata.fj_order_id)||!idOK(s.id))return json({received:true});
 const o=await sql(e,'SELECT * FROM starter_orders WHERE id=?',s.metadata.fj_order_id).first();if(o&&(!o.session_id||o.session_id===s.id))await reconcile(e,o,s.id);return json({received:true});
}
