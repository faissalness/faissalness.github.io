import {verifyFirebaseIdToken} from './auth.mjs';
const catalog = Object.freeze({website: {sku:'website', name:'FJ additional web pages', currency:'sek', unitAmount:75000, firstPageFree:true, maxPages:100}, publish:{sku:'publish',name:'FJ self-service publication',currency:'usd',unitAmount:1000,oneTime:true,hostingTermsRequired:true}});
const enc = new TextEncoder();
const error = (status,message) => Object.assign(new Error(message), {status});
const validOrigin = s => {try {const u=new URL(s);return u.protocol==='https:' && u.origin===s && !/(^|\.)github\.io\.?$/i.test(u.hostname);} catch{return false;}};
export function quote(body) {
  if(body?.sku==='publish'){
    if(body.pages!==undefined && body.pages!==1)throw error(400,'One site per self-service purchase');
    return {sku:'publish',pages:1,billablePages:1,subtotal:1000,currency:'usd',oneTime:true,scope:'one self-service site; hosting subject to agreed terms'};
  }
  if(!body || body.sku!=='website' || !Number.isSafeInteger(body.pages) || body.pages<1 || body.pages>catalog.website.maxPages) throw error(400,'Unknown service or invalid page count');
  return {sku:'website',pages:body.pages,billablePages:body.pages-1,subtotal:(body.pages-1)*75000,currency:'sek'};
}
export function ready(env) {
  return env.CHECKOUT_ENABLED==='true' && env.MERCHANT_REVIEWED==='true' && env.COMMERCE_DB &&
    validOrigin(env.COMMERCE_ORIGIN) && /^acct_[A-Za-z0-9]+$/.test(env.STRIPE_ACCOUNT_ID||'') &&
    /^(sk|rk)_live_[A-Za-z0-9]+$/.test(env.STRIPE_SECRET_KEY||'') && /^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET||'');
}
export function publishReady(env){
  return !!ready(env) && env.PUBLISH_ENABLED==='true' && env.HOSTING_REVIEWED==='true' &&
    /^[a-zA-Z0-9._-]{1,64}$/.test(env.PUBLISH_TERMS_VERSION||'') &&
    typeof env.PUBLISH_CAPACITY?.fetch==='function';
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function readBody(req,limit=32768) {
  if(Number(req.headers.get('content-length'))>limit)throw error(413,'Request too large');
  const reader=req.body?.getReader();if(!reader)return '';
  let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw error(413,'Request too large');}chunks.push(value);}
  const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
  return new TextDecoder('utf-8',{fatal:true}).decode(all);
}
async function bodyJSON(req){try{return JSON.parse(await readBody(req));}catch(e){if(e.status)throw e;throw error(400,'Invalid JSON');}}
export async function verifyWebhook(raw,header,secret,now=Math.floor(Date.now()/1000)){
  if(typeof header!=='string'||!secret)return false;
  const fields=header.split(',').map(p=>p.split('='));
  const ts=fields.filter(([k])=>k==='t');if(ts.length!==1||!/^\d+$/.test(ts[0][1]||''))return false;
  const t=Number(ts[0][1]);if(!Number.isSafeInteger(t)||Math.abs(now-t)>300)return false;
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  for(const [k,v] of fields){if(k!=='v1'||!v||!/^\p{ASCII_Hex_Digit}{64}$/u.test(v))continue;
    const sig=Uint8Array.from(v.match(/../g),x=>parseInt(x,16));
    if(await crypto.subtle.verify('HMAC',key,sig,enc.encode(ts[0][1]+'.'+raw)))return true;}
  return false;
}
async function stripe(env,path,opts={},fetcher=fetch){
  const response=await fetcher('https://api.stripe.com/v1/'+path,{...opts,headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Stripe-Version':'2024-06-20',...opts.headers}});
  if(!response.ok)throw error(503,'Payment provider unavailable');
  return response.json();
}
async function getAccount(env,fetcher){
  const a=await stripe(env,'account',{},fetcher);
  if(a.id!==env.STRIPE_ACCOUNT_ID || a.charges_enabled!==true || a.payouts_enabled!==true || a.details_submitted!==true || a.capabilities?.card_payments!=='active')throw error(503,'Merchant account not ready');
}
const byKey=(db,uid,key)=>db.prepare('SELECT * FROM merchant_orders WHERE uid=? AND request_key=?').bind(uid,key).first();
const byId=(db,id)=>db.prepare('SELECT * FROM merchant_orders WHERE id=?').bind(id).first();
const publicOrder=o=>({id:o.id,sku:o.sku,pages:o.pages,subtotal:o.subtotal,currency:o.currency,status:o.status,
  ...(o.sku==='publish'?{siteId:o.site_ref,termsVersion:o.terms_version,
    publicationEntitlement:o.status==='paid'&&o.capacity_ref?'publication_pending':'not_paid',
    hostingActive:false}: {})});
async function reserveCapacity(env,o){
  // Private service binding must verify site ownership, terms and capacity, and retain
  // its idempotent reservation until provider reconciliation. No public/user-supplied URL.
  const response=await env.PUBLISH_CAPACITY.fetch(new Request('https://capacity.internal/reserve',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({orderId:o.id,uid:o.uid,siteId:o.site_ref,termsVersion:o.terms_version,checkoutExpiresAt:o.created_at+3600})
  }));
  if(!response.ok)throw error(503,'Publishing capacity not available');
  const r=await response.json();
  if(r.orderId!==o.id || r.uid!==o.uid || r.siteId!==o.site_ref || r.termsVersion!==o.terms_version ||
     r.reserved!==true || !/^[a-zA-Z0-9_-]{16,128}$/.test(r.reservationId||'') ||
     !Number.isSafeInteger(r.reservedUntil)||r.reservedUntil<o.created_at+3600+86400)
    throw error(503,'Publishing reservation not verified');
  await env.COMMERCE_DB.prepare('UPDATE merchant_orders SET capacity_ref=? WHERE id=? AND (capacity_ref IS NULL OR capacity_ref=?)')
    .bind(r.reservationId,o.id,r.reservationId).run();
  const updated=await byId(env.COMMERCE_DB,o.id);
  if(updated?.capacity_ref!==r.reservationId)throw error(409,'Reservation mismatch');
  return updated;
}
async function checkout(req,env,identity,fetcher){
  if(!ready(env))throw error(503,'Checkout not enabled');
  const data=await bodyJSON(req);const q=quote(data);
  const publishing=q.sku==='publish';
  if(publishing&&!publishReady(env))throw error(503,'Self-service publishing is not yet enabled');
  if(publishing && (!/^[a-zA-Z0-9_-]{16,128}$/.test(data.siteId||'') || data.acceptedTermsVersion!==env.PUBLISH_TERMS_VERSION))
    throw error(400,'Verified site ID and current publishing terms are required');
  if(q.subtotal===0)return json({status:'free',...q});
  const key=req.headers.get('Idempotency-Key');
  if(!key||!/^[-_a-zA-Z0-9]{16,80}$/.test(key))throw error(400,'A unique request key is required');
  const db=env.COMMERCE_DB;
  const now=Math.floor(Date.now()/1000);
  let o=await byKey(db,identity.sub,key);
  if(o && (o.sku!==q.sku||o.pages!==q.pages||(publishing&&(o.site_ref!==data.siteId||o.terms_version!==data.acceptedTermsVersion))))throw error(409,'Request key belongs to a different order');
  if(o?.status==='paid')return json(publicOrder(o));
  // Retries only within one hour; never recreate a session after provider idempotency expiry.
  if(o && now-o.created_at>=3600)throw error(409,'Order expired; contact FJ before retrying');
  await getAccount(env,fetcher);
  if(!o){
    await db.prepare('INSERT OR IGNORE INTO merchant_orders(id,uid,request_key,sku,pages,subtotal,currency,created_at,site_ref,terms_version) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(),identity.sub,key,q.sku,q.pages,q.subtotal,q.currency,now,publishing?data.siteId:null,publishing?data.acceptedTermsVersion:null).run();
    o=await byKey(db,identity.sub,key);
  }
  if(!o||o.sku!==q.sku||o.pages!==q.pages||(publishing&&(o.site_ref!==data.siteId||o.terms_version!==data.acceptedTermsVersion)))throw error(409,'Order conflict');
  if(o.status==='paid')return json(publicOrder(o));
  if(publishing&&!o.capacity_ref)o=await reserveCapacity(env,o);
  if(o.stripe_url)return json({...publicOrder(o),checkoutUrl:o.stripe_url});
  const form=new URLSearchParams({
    mode:'payment','payment_method_types[0]':'card',
    'line_items[0][price_data][currency]':q.currency,
    'line_items[0][price_data][product_data][name]':catalog[q.sku].name,
    'line_items[0][price_data][unit_amount]':String(catalog[q.sku].unitAmount),
    'line_items[0][quantity]':String(q.billablePages),
    'metadata[fj_order_id]':o.id,client_reference_id:o.id,
    success_url:env.COMMERCE_ORIGIN+'/order?session_id={CHECKOUT_SESSION_ID}&id='+o.id,
    cancel_url:env.COMMERCE_ORIGIN+'/order?id='+o.id,
    expires_at:String(o.created_at+3600)
  });
  const session=await stripe(env,'checkout/sessions',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':'fj-order-'+o.id},body:form},fetcher);
  const target=new URL(session.url);
  if(session.livemode!==true || session.mode!=='payment'||session.amount_total!==q.subtotal||session.currency!==q.currency||!/^cs_live_/.test(session.id)||target.origin!=='https://checkout.stripe.com')throw error(503,'Unverified checkout session');
  await db.prepare('UPDATE merchant_orders SET stripe_session=?, stripe_url=? WHERE id=? AND (stripe_session IS NULL OR stripe_session=?)')
    .bind(session.id,session.url,o.id,session.id).run();
  o=await byId(db,o.id);
  if(o.stripe_session!==session.id)throw error(409,'Order session mismatch');
  return json({...publicOrder(o),checkoutUrl:o.stripe_url});
}
async function webhook(req,env){
  if(!ready(env))throw error(503,'Webhook unavailable');
  const raw=await readBody(req,262144);
  if(!await verifyWebhook(raw,req.headers.get('Stripe-Signature'),env.STRIPE_WEBHOOK_SECRET))throw error(400,'Invalid signature');
  let ev;try{ev=JSON.parse(raw);}catch{throw error(400,'Invalid event');}
  if(ev.type!=='checkout.session.completed'||ev.livemode!==true)return json({received:true});
  if(ev.account && ev.account!==env.STRIPE_ACCOUNT_ID)throw error(400,'Account mismatch');
  const s=ev.data?.object;const id=s?.metadata?.fj_order_id;
  if(!id)return json({received:true});
  const o=await byId(env.COMMERCE_DB,id);
  if(!o)throw error(409,'Order not found');
  if(s.payment_status!=='paid'||s.mode!=='payment'||s.livemode!==true||
     !/^cs_live_/.test(s.id)||s.client_reference_id!==o.id||
     s.amount_total!==o.subtotal||s.currency!==o.currency||
     (o.sku==='publish'&&!o.capacity_ref)||
     (o.stripe_session && o.stripe_session!==s.id)||!/^evt_/.test(ev.id))throw error(409,'Payment does not match order');
  // Atomic monotonic update. Duplicate signed delivery never creates fulfillment twice.
  await env.COMMERCE_DB.prepare("UPDATE merchant_orders SET status='paid', stripe_session=?, paid_at=?, paid_event=? WHERE id=? AND status='pending' AND (stripe_session IS NULL OR stripe_session=?)")
   .bind(s.id,Math.floor(Date.now()/1000),ev.id,o.id,s.id).run();
  return json({received:true});
}
export function makeWorker({authenticate=verifyFirebaseIdToken,fetcher=fetch}={}){
 return {async fetch(req,env){
  try{
    const url=new URL(req.url),path=url.pathname;
    if(env.COMMERCE_ORIGIN && url.origin!==env.COMMERCE_ORIGIN)throw error(403,'Host not allowed');
    if(path==='/webhook' && req.method==='POST')return await webhook(req,env);
    // Browser app and API must be same-origin. No cross-origin credentials.
    const origin=req.headers.get('Origin');
    if(origin && origin!==env.COMMERCE_ORIGIN)throw error(403,'Origin not allowed');
    if(path==='/catalog' && req.method==='GET')return json({services:Object.values(catalog),checkoutConfigured:!!ready(env),publishingConfigured:publishReady(env),equbPayments:false});
    if(path==='/quote' && req.method==='POST')return json(quote(await bodyJSON(req)));
    if(path==='/checkout'&&req.method==='POST'){
      if(!ready(env))throw error(503,'Checkout not enabled');
      const match=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/);
      const identity=match&&await authenticate(match[1]);
      if(!identity?.sub)throw error(401,'Sign in required');
      return await checkout(req,env,identity,fetcher);
    }
    const match=path.match(/^\/orders\/([0-9a-f-]{36})$/);
    if(match&&req.method==='GET'){
      const bearer=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/);
      const identity=bearer&&await authenticate(bearer[1]);
      if(!identity?.sub)throw error(401,'Sign in required');
      if(!env.COMMERCE_DB)throw error(503,'Order service unavailable');
      const o=await byId(env.COMMERCE_DB,match[1]);
      if(!o||o.uid!==identity.sub)throw error(404,'Order not found');
      return json(publicOrder(o));
    }
    return json({error:'Not found'},404);
  }catch(e){return json({error:e.status?e.message:'Service unavailable'},e.status||503);}
 }};
}
export default makeWorker();
