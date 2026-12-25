import {overlayList,applyMuseumOverlay} from './owner-content.mjs';
import {gallerySeed} from './gallery-seed.mjs';
import {billingCountry,recordReceipt} from './sales-ledger.mjs';
import {gateway,gatewayAvailable,ownerRef} from './merchant.mjs';
const enc=new TextEncoder(),now=()=>Math.floor(Date.now()/1000);
const OWNER_UID='hDbzbNTC7pOuU2UFCjFksopbgaG3', TERM_DAYS=30;
const isOwner=(e,user)=>user?.sub===OWNER_UID&&user.email_verified===true&&e.MUSEUM_OWNER_UID===OWNER_UID;
const err=(status,message)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const valid=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\x00-\x08\x0e-\x1f]/.test(s);
const active="('reserved','submitted','approved','checkout_pending','displaying','refund_review','dispute_review')";
export function museumTerms(e){
 if(e.MUSEUM_TERMS_REVIEWED!=='true'||e.PAID_TAX_REPORTING_ACCEPTED!=='true'||e.PAID_TERRITORY!=='INTERNATIONAL'||e.MUSEUM_TERM_DAYS!=='30'||
 !valid(e.PAID_SELLER_NAME,2,200)||!valid(e.PAID_SELLER_ADDRESS,5,500)||!valid(e.PAID_SELLER_CONTACT,5,300)||
 !valid(e.MUSEUM_TERMS_TEXT,100,3000)||!/^[a-zA-Z0-9._-]{1,64}$/.test(e.MUSEUM_TERMS_VERSION||''))return null;
 return {version:e.MUSEUM_TERMS_VERSION,text:'Museum rental: USD $5 total one-time for 30 days after approval and confirmed card payment; no automatic renewal. Seller: '+e.PAID_SELLER_NAME+' · '+e.PAID_SELLER_ADDRESS+' · Contact: '+e.PAID_SELLER_CONTACT+'. '+e.MUSEUM_TERMS_TEXT};
}
function ready(e){return gatewayAvailable(e)&&e.MUSEUM_ENABLED==='true'&&e.CHECKOUT_ENABLED==='true'&&e.MERCHANT_REVIEWED==='true'&&e.MUSEUM_OWNER_UID===OWNER_UID&&!!museumTerms(e);}
async function providerReady(e){if(!ready(e))return false;try{const a=await gateway(e,{op:'ready',sku:'museum_slot_rental'});return a.accountReady===true&&a.checkoutAllowed===true&&a.livemode===true&&a.charges_enabled===true&&a.payouts_enabled===true&&a.details_submitted===true&&a.card_payments_active===true}catch{return false}}
const byId=(db,id)=>db.prepare('SELECT * FROM museum_rentals WHERE id=?').bind(id).first();
const byOrder=(db,id)=>db.prepare('SELECT * FROM museum_rentals WHERE order_id=?').bind(id).first();
const ownerHash=r=>ownerRef({id:r.order_id,uid:r.uid});
async function limited(req,limit=360000){const rd=req.body?.getReader();if(!rd||Number(req.headers.get('Content-Length'))>limit)throw err(413,'Request too large');let size=0;const chunks=[];while(true){const {done,value}=await rd.read();if(done)break;size+=value.length;if(size>limit){await rd.cancel();throw err(413,'Request too large');}chunks.push(value)}const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length}try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all))}catch{throw err(400,'Invalid JSON')}}
function imageData(mime,b64){
 if(typeof b64!=='string'||b64.length>349528||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)||b64.length%4!==0)throw err(400,'Invalid image encoding');
 let bytes;try{bytes=Uint8Array.from(atob(b64),x=>x.charCodeAt(0))}catch{throw err(400,'Invalid image')};
 if(bytes.length<24||bytes.length>262144)throw err(400,'Image must be maximum 256 KiB');
 let w=0,h=0;
 if(mime==='image/png'){
  if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw err(400,'Invalid PNG');
  const v=new DataView(bytes.buffer);w=v.getUint32(16);h=v.getUint32(20);
  if(v.getUint32(8)!==13)throw err(400,'Invalid PNG header');
  let i=8,foundEnd=false,foundData=false;
  while(i+12<=bytes.length){const size=v.getUint32(i),type=String.fromCharCode(...bytes.slice(i+4,i+8));const end=i+size+12;if(end>bytes.length)throw err(400,'Invalid PNG chunk');if(type==='IDAT')foundData=true;if(type==='IEND'){if(size!==0||end!==bytes.length)throw err(400,'Invalid PNG end');foundEnd=true;break;}i=end;}
  if(!foundEnd||!foundData)throw err(400,'Incomplete PNG');
 }else if(mime==='image/jpeg'){
  if(bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw err(400,'Invalid JPEG');
  let i=2;
  while(i+9<bytes.length){if(bytes[i++]!==255)throw err(400,'Invalid JPEG');while(bytes[i]===255)i++;const m=bytes[i++];if(m===0xda||m===0xd9)break;const l=bytes[i]*256+bytes[i+1];if(l<2||i+l>bytes.length)throw err(400,'Invalid JPEG segment');if([0xc0,0xc1,0xc2].includes(m)){h=bytes[i+3]*256+bytes[i+4];w=bytes[i+5]*256+bytes[i+6];break}i+=l;}
 }else if(mime==='image/webp'){
  const str=(i,n)=>String.fromCharCode(...bytes.slice(i,i+n)),v=new DataView(bytes.buffer);
  if(str(0,4)!=='RIFF'||str(8,4)!=='WEBP'||v.getUint32(4,true)!==bytes.length-8)throw err(400,'Invalid WebP container');
  let i=12,actual=false;
  while(i+8<=bytes.length){const tag=str(i,4),len=v.getUint32(i+4,true),p=i+8,end=p+len+(len%2);if(end>bytes.length)throw err(400,'Invalid WebP chunk');
   if(tag==='ANIM'||tag==='ANMF')throw err(400,'Animated WebP not supported');
   if(tag==='VP8X'){if(len!==10||bytes[p]&2)throw err(400,'Invalid WebP header');w=1+bytes[p+4]+(bytes[p+5]<<8)+(bytes[p+6]<<16);h=1+bytes[p+7]+(bytes[p+8]<<8)+(bytes[p+9]<<16);}
   if(tag==='VP8 '){if(len<10||(bytes[p]&1)||bytes[p+3]!==157||bytes[p+4]!==1||bytes[p+5]!==42)throw err(400,'Invalid WebP frame');const fw=v.getUint16(p+6,true)&16383,fh=v.getUint16(p+8,true)&16383;if((w&&w!==fw)||(h&&h!==fh))throw err(400,'WebP dimension mismatch');w=fw;h=fh;actual=true;}
   if(tag==='VP8L'){if(len<5||bytes[p]!==47)throw err(400,'Invalid lossless WebP frame');const b=v.getUint32(p+1,true),fw=(b&16383)+1,fh=((b>>>14)&16383)+1;if((w&&w!==fw)||(h&&h!==fh))throw err(400,'WebP dimension mismatch');w=fw;h=fh;actual=true;}
   i=end;
  }if(!actual||i!==bytes.length)throw err(400,'Incomplete WebP');
 }else throw err(400,'Use locally re-encoded PNG, JPEG or WebP');
 if(!w||!h||w>1024||h>1024)throw err(400,'Image dimensions exceed 1024 pixels');
 return bytes;
}
export {imageData};
async function expire(db){
 const t=now();
 // Only release uncharged/unstarted holds or completed display terms; never unresolved checkout.
 await db.prepare("UPDATE museum_rentals SET status='expired',image_base64=NULL,mime_type=NULL WHERE status IN ('reserved','submitted','approved') AND reservation_expires_at<=?").bind(t).run();
 await db.prepare("UPDATE museum_rentals SET status='expired',image_base64=NULL,mime_type=NULL WHERE status='displaying' AND ends_at<=?").bind(t).run();
}
async function rate(db,uid,action,cap){
 const day=Math.floor(now()/86400);
 const result=await db.prepare(`INSERT INTO museum_rate_limits(uid,action,day,count) VALUES (?,?,?,1)
 ON CONFLICT(uid,action,day) DO UPDATE SET count=count+1 WHERE count<?`).bind(uid,action,day,cap).run();
 if(!result.meta.changes)throw err(429,'Daily Museum action limit reached');
}
async function matchSession(s,r){
 if(r.sku!=='museum_slot_rental'||r.price_minor!==500||r.currency!=='usd'||r.term_days!==30)throw err(409,'Invalid immutable rental terms');
 if(!s||!/^cs_live_[A-Za-z0-9]{8,200}$/.test(s.id)||s.mode!=='payment'||s.livemode!==true||s.currency!=='usd'||s.amount_total!==500||
 s.client_reference_id!==r.order_id||s.metadata?.fj_order_id!==r.order_id||s.metadata?.fj_product!=='museum_slot_rental'||s.metadata?.fj_site_id!==r.id||s.metadata?.fj_owner_ref!==await ownerHash(r)||s.expires_at!==r.checkout_expires_at||(r.stripe_session&&r.stripe_session!==s.id))throw err(409,'Provider session mismatch');
 return s;
}
async function reconcile(e,r){
 if(!r||!['checkout_pending','displaying','refund_review','dispute_review'].includes(r.status)||!r.stripe_session||!gatewayAvailable(e))return r;
 const db=e.COMMERCE_DB,s=await matchSession(await gateway(e,{op:'read',sku:'museum_slot_rental',orderId:r.order_id,siteId:r.id,ownerRef:await ownerHash(r),sessionId:r.stripe_session}),r),t=now();
 if(s.refunded===true||s.disputed===true){
  await db.prepare(`UPDATE museum_rentals SET status=?,provider_status=?,last_checked_at=?,image_base64=CASE WHEN ?='refunded' THEN NULL ELSE image_base64 END,mime_type=CASE WHEN ?='refunded' THEN NULL ELSE mime_type END WHERE id=? AND status IN ('checkout_pending','displaying','refund_review','dispute_review')`).bind(s.refunded?'refunded':'dispute_review',s.refunded?'refunded':'disputed',t,s.refunded?'refunded':'disputed',s.refunded?'refunded':'disputed',r.id).run();
 }else if(r.status==='checkout_pending'&&s.status==='complete'&&s.payment_status==='paid'&&s.paymentVerified===true&&s.refunded===false&&s.disputed===false){
  await recordReceipt(db,{ref:s.id,orderId:r.order_id,sku:'museum_slot_rental',amount:500,country:s.billingCountry,initialCountry:s.billingCountry,start:null,end:null});
  // Content was moderated before checkout. Term begins once verified, exactly once.
  await db.prepare("UPDATE museum_rentals SET status=CASE WHEN withdrawal_requested=1 THEN 'refund_review' ELSE 'displaying' END,provider_status='complete',paid_at=?,ends_at=?,last_checked_at=? WHERE id=? AND status='checkout_pending'").bind(t,t+TERM_DAYS*86400,t,r.id).run();
 }else if(r.status==='checkout_pending'&&s.status==='expired'&&s.payment_status==='unpaid'&&s.paymentVerified===false&&s.refunded===false&&s.disputed===false){
  await db.prepare("UPDATE museum_rentals SET status='expired',provider_status='expired',last_checked_at=?,image_base64=NULL,mime_type=NULL WHERE id=? AND status='checkout_pending'").bind(t,r.id).run();
 }else await db.prepare('UPDATE museum_rentals SET provider_status=?,last_checked_at=? WHERE id=? AND status IN (\'checkout_pending\',\'displaying\',\'refund_review\',\'dispute_review\')').bind(s.status,t,r.id).run();
 return byId(db,r.id);
}
const summary=r=>({id:r.id,orderId:r.order_id,slotId:r.slot_id,status:r.status,caption:r.caption||'',reservationExpiresAt:r.reservation_expires_at,endsAt:r.ends_at||null,paidAt:r.paid_at||null,acceptedTerms:r.accepted_terms_text,sku:r.sku,price:{amount:r.price_minor,currency:'USD'},termDays:r.term_days,moderationReason:r.moderation_reason||null,providerStatus:r.provider_status||null,withdrawalRequested:!!r.withdrawal_requested,
 ...(r.status==='checkout_pending'&&r.stripe_url&&r.checkout_expires_at>now()&&!r.withdrawal_requested?{checkoutUrl:r.stripe_url}:{})});
export async function museumReconcilePending(e){
 if(!e.COMMERCE_DB)return;await expire(e.COMMERCE_DB);
 await e.COMMERCE_DB.prepare('DELETE FROM museum_rate_limits WHERE day<?').bind(Math.floor(now()/86400)-7).run();
 if(!gatewayAvailable(e))return;
 const q=await e.COMMERCE_DB.prepare("SELECT * FROM museum_rentals WHERE status IN ('checkout_pending','displaying','refund_review','dispute_review') AND stripe_session IS NOT NULL ORDER BY COALESCE(last_checked_at,0) LIMIT 3").all();
 for(const r of q.results||[])try{await reconcile(e,r)}catch{}
}
async function media(r){
 const bytes=imageData(r.mime_type,r.image_base64);
 return new Response(bytes,{headers:{'Content-Type':r.mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}});
}
export async function museumRoute(req,e,user){
 const path=new URL(req.url).pathname,db=e.COMMERCE_DB;
 if(!db)throw err(503,'Museum unavailable');await expire(db);
 if(path==='/museum/spaces'&&req.method==='GET'){
  const q=await db.prepare("SELECT id,slot_id,status,caption,ends_at FROM museum_rentals WHERE status IN "+active).all();
  const t=museumTerms(e),available=!!(ready(e)&&await providerReady(e));
  return json({ready:available,price:{amount:500,currency:'USD'},termDays:TERM_DAYS,termsVersion:t?.version||null,termsText:t?.text||null,
   spaces:[1,2,3].map(slotId=>{const r=(q.results||[]).find(x=>x.slot_id===slotId);return !r?{slotId,status:'available'}:r.status==='displaying'&&r.ends_at>now()?{slotId,status:'displaying',rentalId:r.id,caption:r.caption,imageUrl:'/museum/image/'+r.id,endsAt:r.ends_at}:{slotId,status:'reserved'}})});
 }
 const pub=path.match(/^\/museum\/image\/([0-9a-f-]{36})$/);
 if(pub&&req.method==='GET'){const r=await byId(db,pub[1]);if(!r||r.status!=='displaying'||r.ends_at<=now())throw err(404,'Image unavailable');return media(r)}
 if(path==='/museum/exhibits'&&req.method==='GET'){
  const q=await db.prepare('SELECT id,caption,created_at,credit,source_url,license_url FROM museum_exhibits ORDER BY created_at DESC LIMIT 40').all();
  const stored=(q.results||[]).map(r=>({id:r.id,caption:r.caption,createdAt:r.created_at,credit:r.credit||null,sourceUrl:r.source_url||null,licenseUrl:r.license_url||null,imageUrl:'/museum/exhibit-image/'+r.id,seed:gallerySeed.some(s=>s.id===r.id),overridden:true}));
  const ids=new Set(stored.map(x=>x.id));const base=[...gallerySeed.filter(s=>!ids.has(s.id)).map(({sha256,...s})=>s),...stored];const edits=await overlayList(db,'museum',isOwner(e,user));return json({exhibits:applyMuseumOverlay(base,edits,isOwner(e,user))});
 }
 const exhibit=path.match(/^\/museum\/exhibit-image\/([0-9a-f-]{36})$/);
 if(exhibit&&req.method==='GET'){const r=await db.prepare('SELECT * FROM museum_exhibits WHERE id=?').bind(exhibit[1]).first();if(!r||(await overlayList(db,'museum')).find(x=>x.id===exhibit[1])?.hidden)throw err(404,'Exhibit unavailable');return media(r);}
 if(!user?.sub||user.email_verified!==true)throw err(401,'Verified email sign-in required');
 const owner=isOwner(e,user);
 if(path.startsWith('/museum/owner/')&&!owner)throw err(403,'Owner only');
 if(path==='/museum/my-rentals'&&req.method==='GET'){
  const q=await db.prepare('SELECT * FROM museum_rentals WHERE uid=? ORDER BY reserved_at DESC LIMIT 20').bind(user.sub).all();
  const rentals=[];for(let r of q.results||[]){if(['checkout_pending','displaying','refund_review','dispute_review'].includes(r.status))try{r=await reconcile(e,r)}catch{}rentals.push(summary(r))}
  return json({rentals});
 }
 const order=path.match(/^\/museum\/orders\/([0-9a-f-]{36})$/);
 if(order&&req.method==='GET'){let r=await byOrder(db,order[1]);if(!r||r.uid!==user.sub)throw err(404,'Order not found');if(['checkout_pending','displaying','refund_review','dispute_review'].includes(r.status))try{r=await reconcile(e,r)}catch{}return json(summary(r));}
 if(path==='/museum/owner/moderation'&&req.method==='GET'){
  const q=await db.prepare("SELECT id,slot_id,status,caption,reservation_expires_at,ends_at,moderation_reason,paid_at FROM museum_rentals WHERE status IN "+active+" ORDER BY reserved_at").all();return json({rentals:q.results||[]});
 }
 const preview=path.match(/^\/museum\/owner\/image\/([0-9a-f-]{36})$/);
 if(preview&&req.method==='GET'){const r=await byId(db,preview[1]);if(!r||!r.image_base64)throw err(404,'Image unavailable');return media(r)}
 if(req.method!=='POST')throw err(404,'Not found');
 const d=await limited(req),terms=museumTerms(e),t=now();
 if(!d||typeof d!=='object'||Array.isArray(d))throw err(400,'Invalid object');
 if(path==='/museum/owner/exhibits'||path==='/museum/owner/exhibit-replace'){
  if(!owner)throw err(403,'Owner only');
  if(d.rightsConfirmed!==true||!valid(d.caption,1,400)||/https?:\/\/|www\.|javascript:|data:/i.test(d.caption))throw err(400,'Valid caption and permissions required');
  if(d.credit!=null&&(!valid(d.credit,1,300)||/https?:\/\/|www\.|javascript:|data:/i.test(d.credit)))throw err(400,'Valid attribution required');
  const credit=d.credit?.trim()||null;
  imageData(d.mimeType,d.imageBase64);await rate(db,user.sub,'exhibit',25);
  if(path==='/museum/owner/exhibit-replace'){
    if(!uuid(d.exhibitId))throw err(400,'Valid exhibit required');
    const original=gallerySeed.find(s=>s.id===d.exhibitId);
    const result=original?await db.prepare("INSERT INTO museum_exhibits(id,caption,mime_type,image_base64,created_at,credit) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM museum_exhibits)<40 OR EXISTS(SELECT 1 FROM museum_exhibits WHERE id=?) ON CONFLICT(id) DO UPDATE SET caption=excluded.caption,mime_type=excluded.mime_type,image_base64=excluded.image_base64,credit=excluded.credit,source_url=NULL,license_url=NULL").bind(d.exhibitId,d.caption.trim(),d.mimeType,d.imageBase64,original.createdAt,credit,d.exhibitId).run():await db.prepare('UPDATE museum_exhibits SET caption=?,mime_type=?,image_base64=?,credit=?,source_url=NULL,license_url=NULL WHERE id=?').bind(d.caption.trim(),d.mimeType,d.imageBase64,credit,d.exhibitId).run();
    if(!result.meta.changes)throw err(original?409:404,original?'Main exhibit limit reached':'Exhibit not found');
    return json({id:d.exhibitId,caption:d.caption.trim(),credit,imageUrl:'/museum/exhibit-image/'+d.exhibitId});
  }

  const id=crypto.randomUUID(),r=await db.prepare('INSERT INTO museum_exhibits(id,caption,mime_type,image_base64,created_at,credit) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM museum_exhibits)<40').bind(id,d.caption.trim(),d.mimeType,d.imageBase64,t,credit).run();
  if(!r.meta.changes)throw err(409,'Main exhibit limit reached; remove an exhibit first');
  return json({id,caption:d.caption.trim(),imageUrl:'/museum/exhibit-image/'+id},201);
 }
 if(path==='/museum/owner/exhibit-remove'){
  if(!owner||!uuid(d.exhibitId)||d.confirm!==true)throw err(400,'Confirm removal of this exhibit');
  const r=await db.prepare('DELETE FROM museum_exhibits WHERE id=?').bind(d.exhibitId).run();if(!r.meta.changes)throw err(404,'Exhibit not found');
  return json({removed:true});
 }

 if(path==='/museum/reserve'){
  await rate(db,user.sub,'reserve',5);
  if(!ready(e)||!terms||d.territoryConfirmed!==true||d.acceptedTermsVersion!==terms.version||!Number.isInteger(d.slotId)||d.slotId<1||d.slotId>3||!await providerReady(e))throw err(503,'Rental unavailable or terms not accepted');
  const id=crypto.randomUUID(),oid=crypto.randomUUID();
  await db.prepare("INSERT OR IGNORE INTO museum_rentals(id,order_id,uid,slot_id,status,reserved_at,reservation_expires_at,terms_version,accepted_terms_text,customer_territory) VALUES(?,?,?,?, 'reserved',?,?,?,?,?)").bind(id,oid,user.sub,d.slotId,t,t+86400,terms.version,terms.text,'INTERNATIONAL').run();
  const r=await byId(db,id);if(!r)throw err(409,'Slot unavailable or you already have an active rental');return json(summary(r));
 }
 if(!uuid(d.rentalId))throw err(400,'Invalid rental');
 let r=await byId(db,d.rentalId);if(!r||(!owner&&r.uid!==user.sub))throw err(404,'Rental not found');
 if(path==='/museum/submission'){
  await rate(db,user.sub,'submission',10);
  if(r.uid!==user.sub||r.status!=='reserved'||r.reservation_expires_at<=t||d.rightsConfirmed!==true||!valid(d.caption,1,400)||/https?:\/\/|www\.|javascript:|data:/i.test(d.caption))throw err(400,'Invalid or late submission');
  imageData(d.mimeType,d.imageBase64);
  await db.prepare("UPDATE museum_rentals SET status='submitted',caption=?,mime_type=?,image_base64=?,rights_confirmed=1 WHERE id=? AND uid=? AND status='reserved' AND reservation_expires_at>?").bind(d.caption.trim(),d.mimeType,d.imageBase64,r.id,user.sub,t).run();
  return json(summary(await byId(db,r.id)));
 }
 if(path==='/museum/owner/moderate'){
  if(!owner)throw err(403,'Owner only');if(!['approve','reject','remove'].includes(d.action))throw err(400,'Invalid action');
  if(d.action==='approve'&&r.status==='submitted'&&r.rights_confirmed===1&&r.reservation_expires_at>t){
   await db.prepare("UPDATE museum_rentals SET status='approved',moderated_at=?,reservation_expires_at=? WHERE id=? AND status='submitted'").bind(t,t+86400,r.id).run();
  }else if(d.action==='reject'&&['reserved','submitted','approved'].includes(r.status)){
   await db.prepare("UPDATE museum_rentals SET status='rejected',moderated_at=?,moderation_reason=?,image_base64=NULL,mime_type=NULL WHERE id=? AND status IN ('reserved','submitted','approved')").bind(t,valid(d.reason,1,400)?d.reason:'Content not approved',r.id).run();
  }else if(d.action==='remove'&&['displaying','checkout_pending'].includes(r.status)){
   await db.prepare("UPDATE museum_rentals SET withdrawal_requested=1,status=CASE WHEN status='displaying' THEN 'refund_review' ELSE status END,moderation_reason=? WHERE id=? AND status IN ('displaying','checkout_pending')").bind(valid(d.reason,1,400)?d.reason:'Removed for review',r.id).run();
  }else throw err(409,'Moderation action invalid');
  return json(summary(await byId(db,r.id)));
 }
 if(path==='/museum/withdraw'){
  if(r.uid!==user.sub)throw err(403,'Renter only');
  if(['reserved','submitted','approved'].includes(r.status))await db.prepare("UPDATE museum_rentals SET status='expired',withdrawal_requested=1,image_base64=NULL,mime_type=NULL WHERE id=? AND uid=? AND status IN ('reserved','submitted','approved')").bind(r.id,user.sub).run();
  else if(['displaying','checkout_pending'].includes(r.status))await db.prepare("UPDATE museum_rentals SET withdrawal_requested=1,status=CASE WHEN status='displaying' THEN 'refund_review' ELSE status END WHERE id=? AND uid=? AND status IN ('displaying','checkout_pending')").bind(r.id,user.sub).run();
  return json(summary(await byId(db,r.id)));
 }
 if(path==='/museum/checkout'){
  await rate(db,user.sub,'checkout',12);
  if(r.uid!==user.sub||!ready(e)||!terms||d.territoryConfirmed!==true||d.acceptedTermsVersion!==r.terms_version||r.terms_version!==terms.version||!r.moderated_at||r.withdrawal_requested)throw err(503,'Approved rental and current terms required');
  if(r.status==='checkout_pending'&&r.stripe_session)return json(summary(await reconcile(e,r)));
  if(r.status==='approved'){
   if(r.reservation_expires_at<=t||!await providerReady(e))throw err(503,'Checkout unavailable');
   await db.prepare("UPDATE museum_rentals SET status='checkout_pending',checkout_expires_at=? WHERE id=? AND status='approved' AND reservation_expires_at>?").bind(t+3600,r.id,t).run();
   r=await byId(db,r.id);
  }
  if(r.status!=='checkout_pending'||r.checkout_expires_at-t<1800)throw err(409,'Reservation expired or unresolved; contact support');
  const s=await matchSession(await gateway(e,{op:'create',sku:'museum_slot_rental',orderId:r.order_id,siteId:r.id,ownerRef:await ownerHash(r),expiresAt:r.checkout_expires_at}),r);
  const target=new URL(s.url);if(s.status!=='open'||s.payment_status!=='unpaid'||target.origin!=='https://checkout.stripe.com'||target.username||target.password)throw err(503,'Invalid checkout URL');
  await db.prepare("UPDATE museum_rentals SET stripe_session=?,stripe_url=?,provider_status='open',last_checked_at=? WHERE id=? AND status='checkout_pending' AND (stripe_session IS NULL OR stripe_session=?)").bind(s.id,s.url,t,r.id,s.id).run();
  r=await byId(db,r.id);if(r.stripe_session!==s.id)throw err(409,'Session mismatch');return json(summary(r));
 }
 throw err(404,'Not found');
}
