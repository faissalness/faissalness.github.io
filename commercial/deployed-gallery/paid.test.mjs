import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';import {makeWorker,ready,quote} from './worker.mjs';import publicWorker from './public-worker.mjs';
function database(){
 const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('./migrations/',import.meta.url)).sort())sql.exec(readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));
 return {sql,prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>sql.prepare(q).run(...args)})})};
}
const origin='https://fj-studio-commerce.jimyass.workers.dev',pub='https://fj-studio-public.jimyass.workers.dev';
const terms='The seller provides a finite 365-day hosting service. Consumer rights to withdraw and complain remain unaffected; request withdrawal by contacting the seller within the applicable legal period. Renewal is annual until canceled.';
import {FREE_TERMS,FREE_VERSION} from './studio.mjs';
const env=()=>({COMMERCE_DB:database(),COMMERCE_ORIGIN:origin,PUBLICATION_ORIGIN:pub,PUBLICATION_ENABLED:'true',STUDIO_ENABLED:'true',HOSTING_REVIEWED:'true',STUDIO_MAX_SITES:'10',PUBLISH_TERMS_VERSION:FREE_VERSION,PUBLISH_TERMS_TEXT:FREE_TERMS,FREE_PAGE_SINCE:'1704067200',CHECKOUT_ENABLED:'true',PUBLISH_ENABLED:'true',MERCHANT_REVIEWED:'true',PAID_TERMS_REVIEWED:'true',PAID_TAX_REPORTING_ACCEPTED:'true',PAID_TERRITORY:'INTERNATIONAL',PAID_HOSTING_DAYS:'365',PAID_SELLER_NAME:'FJ',FJ_CHECKOUT_SELLER_APPROVED:'true',FJ_CHECKOUT_SELLER_ADDRESS:'Synthetic authorized address (test only)',PAID_SELLER_CONTACT:'fj.ethio@gmail.com',PAID_TERMS_VERSION:'paid-v1',PAID_TERMS_TEXT:terms,PUBLICATION_PROBE:{fetch:async r=>Response.json({...await r.json(),verified:true})}});
const request=(path,body,user='alice',country='SE')=>{const r=new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+user,'Content-Type':'application/json',Origin:origin},body:body===undefined?undefined:JSON.stringify(body)});Object.defineProperty(r,'cf',{value:{country}});return r;};
const project={version:1,theme:'orbit',language:'en',name:'Test page',tagline:'Hello',blocks:[{title:'Test',body:'Public info'}]};
let paidVersion='paid-v1';const draft=(slug,paid=false)=>({slug,pageCount:1,project,acceptedTermsVersion:paid?paidVersion:FREE_VERSION,territoryConfirmed:paid,recurringConfirmed:paid});
import {owner as reviewer} from './studio-fixture.mjs';
async function reviewedPage(w,e){
 e.MUSEUM_OWNER_UID=reviewer;
 const call=(user,data)=>{const r=request('/studio/reviews',data,user);r.headers.set('Origin',origin);return w.fetch(r,e)};
 const review=await call('alice',{...draft('free-page'),operation:'request',confirm:true});
 assert.equal(review.status,200);
 return call(reviewer,{operation:'approve',id:(await review.json()).id,confirm:true});
}
const auth=async t=>({sub:t,email_verified:true});
test('free and paid gated, authoritative quote and no direct checkout',async()=>{
 const e=env();const w=makeWorker({authenticate:auth});
 assert.equal(ready(e),false);assert.equal(quote({sku:'publish',subtotal:1}).subtotal,1000);
 assert.throws(()=>quote({sku:'equb'}));
 assert.equal((await w.fetch(request('/checkout',{sku:'publish'}),e)).status,503);
 assert.equal((await reviewedPage(w,e)).status,200);
 assert.equal((await w.fetch(request('/studio/publish',draft('paid-page',true)),e)).status,503);
});
test('private provider, international scope, no payment on redirect, exact proof and idempotent fulfillment',async()=>{
 const e=env();e.MUSEUM_OWNER_UID='hDbzbNTC7pOuU2UFCjFksopbgaG3';let periodStart=Math.floor(Date.now()/1000)-365*86400+60,invoiceId='in_test123456789';let created=0,read=0,paid=false,verified=false,refund=false,cancelled=false,session=null;let billingCountry='SE',invoiceBillingCountry='SE';
 e.VIP_STRIPE={fetch:async r=>{
  const d=await r.json();assert.equal(new URL(r.url).pathname,'/internal/fj-merchant');if(d.op==='publicCheckoutProfile')return Response.json({profileComplete:true,country:'SE',displayName:'FJ',supportEmail:'fj.ethio@gmail.com',publicBusinessName:'Synthetic checkout profile',publicSupportAddress:{line1:'Synthetic address',city:'Synthetic city',postal_code:'12345',country:'SE'}});assert.equal(d.sku,'studio_annual_page');
  if(d.op==='ready')return Response.json({accountReady:true,checkoutAllowed:true,livemode:true,charges_enabled:true,payouts_enabled:true,details_submitted:true,card_payments_active:true});
  if(d.op==='create'){created++;session={id:'cs_live_test123456789',url:'https://checkout.stripe.com/c/mock',livemode:true,mode:'subscription',currency:'usd',amount_total:1000,client_reference_id:d.orderId,metadata:{fj_order_id:d.orderId,fj_product:'studio_annual_page',fj_site_id:d.siteId,fj_owner_ref:d.ownerRef},expires_at:d.expiresAt};return Response.json({...session,status:'open',payment_status:'unpaid'});}
  if(d.op==='read'||d.op==='cancel'){read++;assert.equal(d.sessionId,session.id);if(d.op==='cancel'){assert.equal(d.subscriptionId,'sub_test123456789');cancelled=true}return Response.json({...session,status:paid?'complete':'open',payment_status:paid?'paid':'unpaid',paymentVerified:verified,refunded:refund,disputed:false,subscriptionId:'sub_test123456789',subscriptionStatus:'active',invoiceId,billingCountry,invoiceBillingCountry,invoiceAmountPaid:1000,paidPeriodStart:periodStart,paidPeriodEnd:periodStart+365*86400,cancelAtPeriodEnd:cancelled});}
  throw Error('Unexpected private operation');
 }};
 const w=makeWorker({authenticate:auth});
 assert.equal((await reviewedPage(w,e)).status,200);
 const s=await (await w.fetch(request('/studio/status'),e)).json();assert.equal(s.checkoutReady,true);assert.match(s.termsVersion,/^paid-v1-[0-9a-f]{16}$/);paidVersion=s.termsVersion;assert.ok(s.termsText.includes('Synthetic authorized address (test only)'));const a=await (await w.fetch(new Request(origin+'/studio/status'),e)).json();assert.ok(!a.termsText.includes('Synthetic authorized address (test only)'));assert.equal(a.checkoutReady,false);
 const p=await (await w.fetch(request('/studio/publish',draft('paid-page',true),'alice','US'),e)).json();assert.equal(p.status,'checkout_required');assert.equal(created,1);
 assert.equal((await w.fetch(new Request(pub+'/s/paid-page'),e)).status,404);
 assert.equal((await w.fetch(request('/orders/'+p.orderId,undefined,'bob'),e)).status,404);
 assert.equal((await w.fetch(request('/orders/'+p.orderId),e)).status,200);
 paid=true;const unpaidProof=await (await w.fetch(request('/orders/'+p.orderId),e)).json();assert.equal(unpaidProof.status,'pending');
 verified=true;refund=true;const r=await (await w.fetch(request('/orders/'+p.orderId),e)).json();assert.equal(r.status,'pending');
 refund=false;billingCountry='US';invoiceBillingCountry='US';const result=await (await w.fetch(request('/orders/'+p.orderId),e)).json();assert.equal(result.status,'paid');assert.equal(result.url,pub+'/s/paid-page');assert.equal(result.hostingExpiresAt,periodStart+365*86400);
 assert.equal((await w.fetch(new Request(pub+'/s/paid-page'),e)).status,200);
 e.PUBLICATION_PROBE={fetch:async req=>{const d=await req.json(),r=await publicWorker.fetch(new Request(d.url),e);return Response.json({url:d.url,siteId:d.siteId,...d.projectRevision?{projectRevision:r.headers.get('X-FJ-Project-Revision')}:{},verified:r.ok&&r.headers.get('X-FJ-Publication-ID')===d.siteId&&(!d.projectRevision||r.headers.get('X-FJ-Project-Revision')===d.projectRevision)})}};
 const editStart=await (await w.fetch(request('/studio/sites/paid-page'),e)).json();
 const orderBefore=e.COMMERCE_DB.sql.prepare('SELECT * FROM merchant_orders').get();
 const paidEdit=await w.fetch(request('/studio/sites/paid-page',{operation:'update',confirm:true,pageCount:1,project:{...editStart.project,name:'Updated paid page'},projectRevision:editStart.projectRevision,visibilityRevision:editStart.site.visibilityRevision}),e);
 assert.equal(paidEdit.status,200);
 assert.equal((await paidEdit.json()).status,'published');assert.deepEqual(e.COMMERCE_DB.sql.prepare('SELECT * FROM merchant_orders').get(),orderBefore);assert.equal(created,1);
 assert.match(await(await publicWorker.fetch(new Request(pub+'/s/paid-page'),e)).text(),/Updated paid page/);
 const repeat=await (await w.fetch(request('/orders/'+p.orderId),e)).json();assert.equal(repeat.hostingExpiresAt,result.hostingExpiresAt);assert.equal(created,1);
 const hide=await w.fetch(request('/studio/sites',{slug:'paid-page',operation:'unpublish',confirm:true,visibilityRevision:0}),e);assert.equal(hide.status,200);assert.equal((await hide.json()).site.billing,'annual');
 assert.equal((await publicWorker.fetch(new Request(pub+'/s/paid-page'),e)).status,404);
 periodStart=result.hostingExpiresAt;invoiceId='in_renewal123456789';invoiceBillingCountry='NO';
 const renewed=await (await w.fetch(request('/orders/'+p.orderId),e)).json();
 assert.equal(renewed.hostingExpiresAt,periodStart+365*86400);assert.equal(renewed.hostingActive,true);assert.equal(renewed.visibility,'hidden');assert.equal(renewed.url,null);assert.equal((await publicWorker.fetch(new Request(pub+'/s/paid-page'),e)).status,404);const receipts=e.COMMERCE_DB.sql.prepare('SELECT buyer_billing_country,amount_minor FROM merchant_receipts ORDER BY period_start').all();assert.deepEqual(receipts.map(r=>[r.buyer_billing_country,r.amount_minor]),[['US',1000],['NO',1000]]);assert.equal((await w.fetch(request('/orders/review'),e)).status,403);assert.equal((await w.fetch(request('/orders/review',undefined,e.MUSEUM_OWNER_UID),e)).status,200);assert.equal((await w.fetch(request('/orders/ledger'),e)).status,403);const ledger=await(await w.fetch(request('/orders/ledger',undefined,e.MUSEUM_OWNER_UID),e)).json();assert.equal(ledger.receipts.length,2);assert.equal(created,1);assert.ok(read>=3);
 assert.equal((await w.fetch(request('/orders'),e)).status,200);
 assert.equal((await w.fetch(request('/orders/'+p.orderId+'/cancel',{confirmCancelRenewal:true},'bob'),e)).status,404);
 assert.equal((await w.fetch(request('/orders/'+p.orderId+'/cancel',{confirmCancelRenewal:false}),e)).status,400);
 const cancel=await (await w.fetch(request('/orders/'+p.orderId+'/cancel',{confirmCancelRenewal:true}),e)).json();
 assert.equal(cancel.cancelAtPeriodEnd,true);assert.equal(cancel.hostingExpiresAt,renewed.hostingExpiresAt);assert.equal(cancelled,true);assert.equal(created,1);assert.equal(cancel.visibility,'hidden');assert.equal(cancel.url,null);const restore=await w.fetch(request('/studio/sites',{slug:'paid-page',operation:'restore',confirm:true,visibilityRevision:1}),e);assert.equal(restore.status,200);assert.equal((await restore.json()).site.visibility,'public');
 // The separate public worker shares the same D1; it must enforce actual expiry, not a calendar estimate.
 assert.equal((await publicWorker.fetch(new Request(pub+'/s/paid-page'),e)).status,200);
 e.COMMERCE_DB.sql.prepare('UPDATE studio_sites SET hosting_expires_at=? WHERE slug=?').run(Math.floor(Date.now()/1000)-1,'paid-page');
 assert.equal((await publicWorker.fetch(new Request(pub+'/s/paid-page'),e)).status,404);
 assert.equal((await publicWorker.fetch(new Request(pub+'/s/free-page'),e)).status,200);
 // An unrelated free page has no renewal or scheduled expiry.
 e.COMMERCE_DB.sql.prepare('UPDATE studio_sites SET published_at=? WHERE slug=?').run(Math.floor(Date.now()/1000)-31*86400,'free-page');
 assert.equal((await publicWorker.fetch(new Request(pub+'/s/free-page'),e)).status,200);
});
