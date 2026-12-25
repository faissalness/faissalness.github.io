import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {starterRoute,starterWebhook,reconcileStarterPending} from './starter.mjs';
import encoded from './starter-private.mjs';
const ownerId='hDbzbNTC7pOuU2UFCjFksopbgaG3',owner={sub:ownerId,email_verified:true},buyer={sub:'buyer-fixture',email_verified:true};
const positive=!!encoded;
function setup(){
 const db=new DatabaseSync(':memory:');for(const n of ['0011_starter_pack.sql','0023_starter_retry_history.sql'])db.exec(readFileSync(new URL('./migrations/'+n,import.meta.url),'utf8'));
 const bind=(q,a)=>({first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a),all:async()=>({results:db.prepare(q).all(...a)}),q,a});
 const d1={prepare:q=>({bind:(...a)=>bind(q,a)}),batch:async statements=>{db.exec('BEGIN');try{const results=statements.map(x=>({meta:{changes:Number(db.prepare(x.q).run(...x.a).changes)}}));db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
 const calls=[],sessions=new Map();let failCreate=false,denyRead=false,ready=true;
 const e={COMMERCE_ORIGIN:'https://fj-studio-commerce.jimyass.workers.dev',MUSEUM_OWNER_UID:ownerId,COMMERCE_DB:d1,STARTER_ENABLED:'true',STARTER_TERMS_REVIEWED:'true',CHECKOUT_ENABLED:'true',MERCHANT_REVIEWED:'true',FJ_CHECKOUT_SELLER_APPROVED:'true',PAID_SELLER_NAME:'FJ',PAID_SELLER_CONTACT:'fj.ethio@gmail.com',FJ_CHECKOUT_SELLER_ADDRESS:'Synthetic test address only',PAID_TAX_REPORTING_ACCEPTED:'true',STARTER_WEBHOOK_SECRET:'fixture-signature-only',VIP_STRIPE:{fetch:async r=>{
  const b=await r.json();calls.push(b);assert.equal(b.sku,'starter_pack');
  if(b.op==='ready')return Response.json({checkoutAllowed:ready,accountReady:true,livemode:true,charges_enabled:true,payouts_enabled:true,details_submitted:true,card_payments_active:true});
  if(b.op==='create'){if(failCreate)return Response.json({}, {status:503});if(!sessions.has(b.orderId)){const id='cs_live_'+b.orderId.replaceAll('-','');sessions.set(b.orderId,{id,livemode:true,mode:'payment',currency:'usd',amount_total:700,client_reference_id:b.orderId,metadata:{fj_order_id:b.orderId,fj_site_id:b.siteId,fj_product:b.sku,fj_owner_ref:b.ownerRef},expires_at:b.expiresAt,url:'https://checkout.stripe.com/c/pay/'+id,status:'open',payment_status:'unpaid',paymentVerified:false,refunded:false,disputed:false,billingCountry:'SE'})}}
  if(b.op==='read'&&denyRead)return Response.json({}, {status:503});
  return Response.json(sessions.get(b.orderId)||{}, {status:sessions.has(b.orderId)?200:404});
 }}};
 const route=async(path,body,user=buyer)=>{let r=await starterRoute(new Request(e.COMMERCE_ORIGIN+'/starter/'+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)}),e,user);return r.json()};
 const accept=async()=>({accepted:true,termsVersion:(await route('status')).terms.version});
 const paid=s=>Object.assign(s,{status:'complete',payment_status:'paid',paymentVerified:true});
 const expired=s=>Object.assign(s,{status:'expired',payment_status:'unpaid',paymentVerified:false});
 const open=async()=>{const d=await accept(),o=(await route('checkout',d)).order;return {d,o,s:sessions.get(o.id)}};
 const finishExpired=async o=>{expired(sessions.get(o.id));return (await route('order')).order};
 const webhook=async(s,type='checkout.session.completed')=>{const body=JSON.stringify({livemode:true,type,data:{object:{id:s.id,metadata:s.metadata}}});const t=Math.floor(Date.now()/1000),key=await crypto.subtle.importKey('raw',new TextEncoder().encode(e.STARTER_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);const sig=Buffer.from(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(t+'.'+body))).toString('hex');return starterWebhook(new Request(e.COMMERCE_ORIGIN+'/starter/webhook',{method:'POST',headers:{'Stripe-Signature':'t='+t+',v1='+sig},body}),e)};
 return {db,e,route,accept,open,expired,paid,finishExpired,sessions,calls,webhook,fail:v=>failCreate=v,deny:v=>denyRead=v,ready:v=>ready=v};
}
test('migration additive; source stub blocks real sale',async()=>{const x=setup();assert.equal(x.db.prepare("SELECT count(*) n FROM starter_order_history").get().n,0);if(!positive){assert.equal((await x.route('status')).ready,false);assert.equal(x.calls.length,0)}});
test('expired checkout explicit retry archives full row with unique new order; stale replay never creates again',{skip:!positive},async()=>{
 const x=setup(),{d,o}=await x.open();assert.equal((await x.finishExpired(o)).retryAllowed,true);const old=x.db.prepare('SELECT * FROM starter_orders').get();
 assert.equal((await x.route('status')).order.retryAllowed,true);assert.equal(x.calls.filter(c=>c.op==='create').length,1);
 await assert.rejects(()=>x.route('checkout',{...d,accepted:false,retryOrderId:o.id}),e=>e.status===400);
 assert.equal((await x.route('checkout',{...d,retryOrderId:o.id},{sub:'other-fixture',email_verified:true})).order,null);
 const next=(await x.route('checkout',{...d,retryOrderId:o.id})).order;assert.notEqual(next.id,o.id);assert.equal(next.status,'pending');
 const history=x.db.prepare('SELECT * FROM starter_order_history').get();for(const k of Object.keys(old))assert.deepEqual(history[k],old[k],k);
 assert.equal(x.db.prepare('SELECT count(*) n FROM starter_orders').get().n,1);
 assert.equal((await x.route('checkout',{...d,retryOrderId:o.id})).order.id,next.id);
 assert.equal(x.calls.filter(c=>c.op==='create').length,2);
});
test('parallel retry is CAS/idempotent; one archived row and one new checkout',{skip:!positive},async()=>{
 const x=setup(),{d,o}=await x.open();await x.finishExpired(o);
 const results=await Promise.all([x.route('checkout',{...d,retryOrderId:o.id}),x.route('checkout',{...d,retryOrderId:o.id})]);
 assert.equal(results[0].order.id,results[1].order.id);assert.equal(x.db.prepare('SELECT count(*) n FROM starter_order_history').get().n,1);assert.equal(x.calls.filter(c=>c.op==='create').length,2);
});
test('paid, pending, refund/dispute and unverified expired never replaced',{skip:!positive},async()=>{
 for(const mode of ['paid','open','refund','dispute','wrong','failure','changed']){
  const x=setup(),{d,o,s}=await x.open();if(mode==='paid'){x.paid(s);await x.route('order')}else if(mode!=='open'){await x.finishExpired(o);if(mode==='refund')s.refunded=true;if(mode==='dispute')s.disputed=true;if(mode==='wrong')s.amount_total=701;if(mode==='failure')x.deny(true);if(mode==='changed')x.paid(s)}
  await assert.rejects(()=>x.route('checkout',{...d,retryOrderId:o.id}));assert.equal(x.db.prepare('SELECT count(*) n FROM starter_order_history').get().n,0);assert.equal(x.db.prepare('SELECT id FROM starter_orders').get().id,o.id);assert.equal(x.calls.filter(c=>c.op==='create').length,1);if(mode==='changed')assert.equal(x.db.prepare('SELECT status FROM starter_orders').get().status,'paid');if(mode==='refund'||mode==='dispute')assert.equal(x.db.prepare('SELECT status FROM starter_orders').get().status,'review');
 }
});
test('failed new session stays same-order explicit resume, never new UUID; old session cannot be reused',{skip:!positive},async()=>{
 const x=setup(),{d,o}=await x.open();await x.finishExpired(o);x.fail(true);
 await assert.rejects(()=>x.route('checkout',{...d,retryOrderId:o.id}));const pending=(await x.route('status')).order;assert(pending.resumeAllowed);assert.notEqual(pending.id,o.id);assert.equal(x.db.prepare('SELECT count(*) n FROM starter_order_history').get().n,1);
 x.fail(false);assert.equal((await x.route('checkout',d)).order.id,pending.id);assert.equal(x.db.prepare('SELECT count(*) n FROM starter_order_history').get().n,1);
});
test('historical signed late payment evidence flags review and blocks unpaid new checkout, ledger records verified late gross',{skip:!positive},async()=>{
 const x=setup(),{d,o,s}=await x.open();await x.finishExpired(o);const next=(await x.route('checkout',{...d,retryOrderId:o.id})).order;
 assert.equal((await x.webhook(s,'checkout.session.expired')).status,200);assert.equal(x.db.prepare('SELECT late_review FROM starter_order_history').get().late_review,0);
 x.paid(s);assert.equal((await x.webhook(s)).status,200);const row=x.db.prepare('SELECT * FROM starter_order_history').get();assert.equal(row.id,o.id);assert.equal(row.late_review,1);assert.equal(row.late_paid_verified,1);assert.equal(row.late_reason,'late_paid');
 const st=await x.route('status');assert.equal(st.ready,false);assert.equal(st.order.id,next.id);assert.equal(st.order.checkoutUrl,null);assert(st.order.needsReview);
 await assert.rejects(()=>x.route('checkout',d),e=>e.status===409);assert.equal(x.db.prepare('SELECT id,status FROM starter_orders').get().status,'pending');
 const ledger=await x.route('ledger',undefined,owner);assert.equal(ledger.historicalReviewCount,1);assert.equal(ledger.historicalVerifiedPaidMinor,700);assert.equal(ledger.grossMinor,0);
});
test('bounded cron checks archived recent sessions even without webhook; no create',{skip:!positive},async()=>{
 const x=setup(),{d,o,s}=await x.open();await x.finishExpired(o);await x.route('checkout',{...d,retryOrderId:o.id});x.paid(s);
 const before=x.calls.filter(c=>c.op==='create').length;await reconcileStarterPending(x.e);
 assert.equal(x.db.prepare('SELECT late_review FROM starter_order_history').get().late_review,1);assert.equal(x.calls.filter(c=>c.op==='create').length,before);
});
