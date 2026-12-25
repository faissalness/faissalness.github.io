import {billingCountry,recordReceipt} from './sales-ledger.mjs';
const enc=new TextEncoder();
const error=(status,message)=>Object.assign(new Error(message),{status});
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const host='https://fj-studio-commerce.jimyass.workers.dev';
const sessionID=s=>typeof s==='string'&&/^cs_live_[A-Za-z0-9]{8,200}$/.test(s);
const nowSec=()=>Math.floor(Date.now()/1000);
const bytesHex=data=>Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,'0')).join('');
const clean=(s,min=1,max=4000)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\x00-\x08\x0e-\x1f]/.test(s);
export function paidTerms(e){
 // New sales are deliberately disabled until compliant seller/territory/tax terms are verified.
 if(e.PAID_TERMS_REVIEWED!=='true'||e.PAID_TAX_REPORTING_ACCEPTED!=='true'||e.PAID_TERRITORY!=='INTERNATIONAL'||e.PAID_HOSTING_DAYS!=='365'||
 !clean(e.PAID_SELLER_NAME,2,200)||!clean(e.PAID_SELLER_ADDRESS,5,500)||
 !clean(e.PAID_SELLER_CONTACT,5,300)||!clean(e.PAID_TERMS_TEXT,100,3000)||
 !/^[a-zA-Z0-9._-]{1,64}$/.test(e.PAID_TERMS_VERSION||'')||e.PAID_TERMS_VERSION===e.PUBLISH_TERMS_VERSION)return null;
 return {version:e.PAID_TERMS_VERSION,text:'Paid additional standalone page: USD $10 total per year including any applicable reviewed tax; renews automatically every year until cancelled. Cancel renewal at any time before the next charge; access continues through the paid term. Seller: '+e.PAID_SELLER_NAME+' · '+e.PAID_SELLER_ADDRESS+' · Contact: '+e.PAID_SELLER_CONTACT+'. '+e.PAID_TERMS_TEXT};
}
export function ready(e){
 return e.CHECKOUT_ENABLED==='true'&&e.PUBLISH_ENABLED==='true'&&e.MERCHANT_REVIEWED==='true'&&e.COMMERCE_ORIGIN===host&&
 typeof e.COMMERCE_DB?.prepare==='function'&&typeof e.VIP_STRIPE?.fetch==='function'&&!!paidTerms(e);
}
export function gatewayAvailable(e){return e.COMMERCE_ORIGIN===host&&typeof e.VIP_STRIPE?.fetch==='function'&&typeof e.COMMERCE_DB?.prepare==='function'}
export async function gateway(e,data){
 if(!gatewayAvailable(e))throw error(503,'Payment provider unavailable');
 // Cloudflare named private entrypoint binding only. No public VIP route or Stripe credential here.
 const response=await e.VIP_STRIPE.fetch(new Request('https://merchant.internal/internal/fj-merchant',{method:'POST',
 headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}));
 if(!response.ok)throw error(503,'Payment provider unavailable');
 return response.json();
}
export async function freshMerchantReady(e){
 if(!ready(e))return false;
 try{const a=await gateway(e,{op:'ready',sku:'studio_annual_page'});
 return a.checkoutAllowed===true&&a.accountReady===true&&a.livemode===true&&a.charges_enabled===true&&a.payouts_enabled===true&&a.details_submitted===true&&a.card_payments_active===true;
 }catch{return false;}
}
export const ownerRef=async o=>bytesHex(await crypto.subtle.digest('SHA-256',enc.encode(o.uid+'|'+o.id)));
export const byId=(db,id)=>db.prepare('SELECT * FROM merchant_orders WHERE id=?').bind(id).first();
const byKey=(db,uid,key)=>db.prepare('SELECT * FROM merchant_orders WHERE uid=? AND request_key=?').bind(uid,key).first();
const siteById=(db,id)=>db.prepare('SELECT * FROM studio_sites WHERE id=?').bind(id).first();
function orderValid(o){return o&&uuid(o.id)&&uuid(o.site_ref)&&typeof o.uid==='string'&&o.sku==='publish'&&o.pages===1&&o.subtotal===1000&&o.currency==='usd'&&o.capacity_ref==='studio-'+o.site_ref&&o.hosting_days===365&&o.billing_kind==='annual_subscription'&&['SE','INTERNATIONAL'].includes(o.customer_territory)&&typeof o.accepted_terms_text==='string'&&o.accepted_terms_text.length>100;}
async function verifySession(s,o){
 if(!orderValid(o)||!s||!sessionID(s.id)||s.livemode!==true||s.mode!=='subscription'||s.currency!=='usd'||s.amount_total!==1000||
    s.client_reference_id!==o.id||s.metadata?.fj_order_id!==o.id||s.metadata?.fj_product!=='studio_annual_page'||s.metadata?.fj_site_id!==o.site_ref||
    s.metadata?.fj_owner_ref!==await ownerRef(o)||s.expires_at!==o.created_at+3600||
    (o.stripe_session&&s.id!==o.stripe_session))throw error(409,'Provider session does not match order');
 return s;
}
function paidPeriod(s,o){
 if(s.status!=='complete'||s.payment_status!=='paid'||s.paymentVerified!==true||s.refunded!==false||s.disputed!==false||
 !/^sub_[A-Za-z0-9]{6,200}$/.test(s.subscriptionId||'')||!/^in_[A-Za-z0-9]{6,200}$/.test(s.invoiceId||'')||
 s.invoiceAmountPaid!==1000||!Number.isSafeInteger(s.paidPeriodStart)||!Number.isSafeInteger(s.paidPeriodEnd)||
 s.paidPeriodEnd<=s.paidPeriodStart||s.paidPeriodEnd-s.paidPeriodStart<364*86400||s.paidPeriodEnd-s.paidPeriodStart>367*86400||
 s.paidPeriodStart>nowSec()+600||!['active','canceled'].includes(s.subscriptionStatus)||
 typeof s.cancelAtPeriodEnd!=='boolean'||(o.stripe_subscription&&o.stripe_subscription!==s.subscriptionId))return false;
 return true;
}
async function fulfill(e,o,s){
 if(!paidPeriod(s,o))return o;
 const db=e.COMMERCE_DB,site=await siteById(db,o.site_ref),t=nowSec();
 if(!site||site.uid!==o.uid||site.free_slot!==0||site.terms_version==='owner-open-v2'||site.terms_version!==o.terms_version||site.state==='suspended')throw error(409,'Hosting reservation unavailable; contact support');
 await recordReceipt(db,{ref:s.invoiceId,orderId:o.id,sku:'studio_annual_page',amount:s.invoiceAmountPaid,country:s.invoiceBillingCountry,initialCountry:s.billingCountry,start:s.paidPeriodStart,end:s.paidPeriodEnd});
 // Initial purchase and renewals use only verified paid invoice periods. Never extend from a redirect or calendar estimate.
 await db.prepare(`UPDATE merchant_orders SET status='paid',paid_event=COALESCE(paid_event,?),paid_at=COALESCE(paid_at,?),provider_status=?,last_checked_at=?,
 stripe_subscription=?,paid_period_start=?,paid_period_end=?,invoice_id=?,cancel_at_period_end=?
 WHERE id=? AND stripe_session=? AND (stripe_subscription IS NULL OR stripe_subscription=?) AND (paid_period_end IS NULL OR paid_period_end<=?)`)
 .bind('stripe-invoice:'+s.invoiceId,t,s.subscriptionStatus,t,s.subscriptionId,s.paidPeriodStart,s.paidPeriodEnd,s.invoiceId,s.cancelAtPeriodEnd?1:0,o.id,s.id,s.subscriptionId,s.paidPeriodEnd).run();
 o=await byId(db,o.id);
 if(o.status!=='paid'||o.stripe_session!==s.id||o.stripe_subscription!==s.subscriptionId)throw error(409,'Payment receipt unavailable');
 // On retries recover an interrupted renewal/publication update without extending beyond durable paid invoice.
 await db.prepare(`UPDATE studio_sites SET state='published',published_at=COALESCE(published_at,?),hosting_expires_at=?
 WHERE id=? AND uid=? AND free_slot=0 AND state IN ('reserved','published') AND (hosting_expires_at IS NULL OR hosting_expires_at<=?)`)
 .bind(o.paid_period_start,o.paid_period_end,o.site_ref,o.uid,o.paid_period_end).run();
 return o;
}
export async function reconcile(e,o){
 if(!orderValid(o))throw error(409,'Invalid publication order');
 if(o.status==='paid'&&Number.isSafeInteger(o.paid_period_end)&&Number.isSafeInteger(o.paid_period_start)&&o.stripe_subscription&&o.invoice_id){
  const site=await siteById(e.COMMERCE_DB,o.site_ref);
  if(site?.uid===o.uid&&site.free_slot===0&&site.terms_version===o.terms_version&&['reserved','published'].includes(site.state)&&(!site.hosting_expires_at||site.hosting_expires_at<o.paid_period_end)){
    await e.COMMERCE_DB.prepare("UPDATE studio_sites SET state='published',published_at=COALESCE(published_at,?),hosting_expires_at=? WHERE id=? AND uid=? AND free_slot=0 AND state IN ('reserved','published') AND (hosting_expires_at IS NULL OR hosting_expires_at<=?)").bind(o.paid_period_start,o.paid_period_end,o.site_ref,o.uid,o.paid_period_end).run();
  }
 }
 if(!gatewayAvailable(e)||!sessionID(o.stripe_session))return o;
 const s=await verifySession(await gateway(e,{op:'read',sku:'studio_annual_page',orderId:o.id,siteId:o.site_ref,ownerRef:await ownerRef(o),sessionId:o.stripe_session}),o);
 if(!['open','complete','expired'].includes(s.status))throw error(409,'Unverified payment status');
 const status=s.refunded===true?'refund_review':s.disputed===true?'dispute_review':s.subscriptionStatus||s.status;
 // Preserve existing paid entitlement through already verified term even if renewal is unpaid or provider unavailable.
 await e.COMMERCE_DB.prepare('UPDATE merchant_orders SET provider_status=?,last_checked_at=? WHERE id=?').bind(status,nowSec(),o.id).run();
 return fulfill(e,await byId(e.COMMERCE_DB,o.id),s);
}
export async function cancelRenewal(e,o){
 if(!orderValid(o)||o.status!=='paid'||!o.stripe_subscription||!sessionID(o.stripe_session))throw error(409,'No verified active subscription');
 if(o.cancel_at_period_end===1)return o;
 if(!gatewayAvailable(e))throw error(503,'Payment provider unavailable');
 const s=await verifySession(await gateway(e,{op:'cancel',sku:'studio_annual_page',orderId:o.id,siteId:o.site_ref,ownerRef:await ownerRef(o),sessionId:o.stripe_session,subscriptionId:o.stripe_subscription}),o);
 if(s.subscriptionId!==o.stripe_subscription||!(s.cancelAtPeriodEnd===true||s.subscriptionStatus==='canceled'))throw error(503,'Cancellation not confirmed');
 await e.COMMERCE_DB.prepare('UPDATE merchant_orders SET cancel_at_period_end=1,provider_status=?,last_checked_at=? WHERE id=? AND stripe_subscription=?').bind(s.subscriptionStatus,nowSec(),o.id,o.stripe_subscription).run();
 return byId(e.COMMERCE_DB,o.id);
}
export async function publicOrder(e,o,{verifyURL=false}={}){
 const site=await siteById(e.COMMERCE_DB,o.site_ref);
 const result={id:o.id,sku:'publish',subtotal:o.subtotal,currency:o.currency,status:o.status,providerStatus:o.provider_status||'pending',
 siteId:o.site_ref,paidAt:o.paid_at||null,invoiceId:o.invoice_id||null,billing:'annual_subscription',hostingDays:o.hosting_days,cancelAtPeriodEnd:o.cancel_at_period_end===1,nextRenewalAt:o.cancel_at_period_end===1?null:o.paid_period_end,termsVersion:o.terms_version,acceptedTerms:o.accepted_terms_text,hostingActive:false,url:null};
 if(o.status==='pending'&&(!o.provider_status||o.provider_status==='open')&&o.stripe_url&&nowSec()<o.created_at+3600)result.checkoutUrl=o.stripe_url;
 if(o.status==='paid'&&site?.state==='published'&&site.uid===o.uid&&site.hosting_expires_at>nowSec()){
   result.hostingActive=true;result.hostingExpiresAt=site.hosting_expires_at;result.visibility=site.owner_hidden_at!=null?'hidden':'public';
   if(verifyURL&&site.owner_hidden_at==null){
    try{const url=e.PUBLICATION_ORIGIN+'/s/'+site.slug;const r=await e.PUBLICATION_PROBE.fetch(new Request('https://probe.internal/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,siteId:site.id})}));const v=r.ok&&await r.json();if(v?.verified===true&&v.url===url&&v.siteId===site.id)result.url=url;}catch{}
   }
 }
 return result;
}
export async function checkout(req,e,identity){
 if(!ready(e))throw error(503,'Paid publication not configured');
 if(!identity?.sub||identity.email_verified!==true)throw error(401,'Verified email sign-in required');
 const d=await req.json(),terms=paidTerms(e);
 if(!d||d.sku!=='publish'||!uuid(d.siteId)||d.acceptedTermsVersion!==terms.version||d.territoryConfirmed!==true||d.recurringConfirmed!==true)throw error(400,'Current paid terms and billing details confirmation required');
 const db=e.COMMERCE_DB,site=await siteById(db,d.siteId);
 if(!site||site.uid!==identity.sub||site.free_slot!==0||site.terms_version==='owner-open-v2'||site.terms_version!==terms.version||site.state==='suspended')throw error(409,'Invalid reserved page');
 const key='studio-'+site.id,now=nowSec();
 let o=await byKey(db,identity.sub,key);
 if(!o){
   // Authoritative order, immutable term and price, same reservation never charges twice.
   await db.prepare('INSERT OR IGNORE INTO merchant_orders(id,uid,request_key,sku,pages,subtotal,currency,created_at,site_ref,terms_version,capacity_ref,hosting_days,accepted_terms_text,customer_territory,billing_kind) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),identity.sub,key,'publish',1,1000,'usd',now,site.id,terms.version,'studio-'+site.id,365,terms.text,'INTERNATIONAL','annual_subscription').run();
   o=await byKey(db,identity.sub,key);
 }
 if(!orderValid(o)||o.site_ref!==site.id||o.terms_version!==terms.version)throw error(409,'Order conflict');
 if(o.status==='paid'||o.stripe_session){o=await reconcile(e,o);return Response.json(await publicOrder(e,o,{verifyURL:true}));}
 // If create succeeded but response/storage failed, retry the same exact provider idempotency key
 // only while original expiration remains valid. Never generate a replacement or charge again.
 if(o.created_at+3600-now<1800)throw error(409,'Checkout reservation expired; contact support before retrying');
 if(!await freshMerchantReady(e))throw error(503,'Merchant account not ready');
 const s=await verifySession(await gateway(e,{op:'create',sku:'studio_annual_page',orderId:o.id,siteId:o.site_ref,ownerRef:await ownerRef(o),expiresAt:o.created_at+3600}),o);
 const target=new URL(s.url);
 if(s.status!=='open'||s.payment_status!=='unpaid'||target.origin!=='https://checkout.stripe.com'||target.username||target.password)throw error(503,'Unverified checkout URL');
 await db.prepare('UPDATE merchant_orders SET stripe_session=?,stripe_url=?,provider_status=\'open\',last_checked_at=? WHERE id=? AND status=\'pending\' AND (stripe_session IS NULL OR stripe_session=?)')
 .bind(s.id,s.url,nowSec(),o.id,s.id).run();
 o=await byId(db,o.id);
 if(o.stripe_session!==s.id)throw error(409,'Order session mismatch');
 return Response.json(await publicOrder(e,o));
}
export async function reconcilePending(e){
 if(!gatewayAvailable(e))return;
 // Read-only provider reconciliation of pending purchases and existing subscriptions, even when new sales are disabled.
 const r=await e.COMMERCE_DB.prepare("SELECT * FROM merchant_orders WHERE sku='publish' AND billing_kind='annual_subscription' AND stripe_session IS NOT NULL AND ((status='pending' AND COALESCE(provider_status,'') NOT IN ('expired','refund_review','dispute_review')) OR status='paid') ORDER BY COALESCE(last_checked_at,0) LIMIT 5").all();
 for(const o of r.results||[])try{await reconcile(e,o);}catch{}
}
