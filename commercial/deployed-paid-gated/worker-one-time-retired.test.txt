import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {makeWorker,quote,ready,publishReady,verifyWebhook} from './worker.mjs';
function database(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('./migrations/0001_orders.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('./migrations/0002_publication.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('./migrations/0003_studio.sql',import.meta.url),'utf8'));
 return {prepare:(q)=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),run:async()=>sql.prepare(q).run(...args)})})};
}
const env=()=>({CHECKOUT_ENABLED:'true',MERCHANT_REVIEWED:'true',COMMERCE_ORIGIN:'https://example.com',STRIPE_ACCOUNT_ID:'acct_test',STRIPE_SECRET_KEY:'sk_live_mock',STRIPE_WEBHOOK_SECRET:'whsec_mock',COMMERCE_DB:database()});
const signed=(raw,secret='whsec_mock',t=Math.floor(Date.now()/1000))=>'t='+t+',v1='+createHmac('sha256',secret).update(t+'.'+raw).digest('hex');
function request(path,body,headers={}){
 return new Request('https://example.com'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)});
}
const auth={Authorization:'Bearer alice','Idempotency-Key':'unique-key-123456789'};
test('safe catalog and server pricing',()=>{
 assert.equal(quote({sku:'website',pages:1}).subtotal,0);
 assert.equal(quote({sku:'website',pages:3,subtotal:1}).subtotal,150000);
 for(const x of [{sku:'equb',pages:3},{sku:'vip',pages:3},{sku:'website',pages:1.2},{sku:'website',pages:101}])assert.throws(()=>quote(x));
 assert.equal(!!ready({}),false);
 assert.equal(!!ready({...env(),COMMERCE_ORIGIN:'https://faissalness.github.io'}),false);
 assert.equal(!!ready({...env(),CHECKOUT_ENABLED:'false'}),false);
});
test('signature validation and timestamp',async()=>{
 const raw='{"demo":true}';
 assert.equal(await verifyWebhook(raw,signed(raw),'whsec_mock'),true);
 assert.equal(await verifyWebhook(raw+' ',signed(raw),'whsec_mock'),false);
 assert.equal(await verifyWebhook(raw,signed(raw,'whsec_mock',100),'whsec_mock'),false);
});
test('disabled and unauthenticated routes make no provider calls',async()=>{
 const worker=makeWorker({authenticate:async()=>null,fetcher:()=>{throw Error('must not fetch')}});
 assert.equal((await worker.fetch(request('/checkout',{sku:'website',pages:2}),{})).status,503);
 assert.equal((await worker.fetch(request('/checkout',{sku:'website',pages:2},auth),env())).status,401);
 assert.equal((await worker.fetch(request('/quote',{sku:'equb',pages:3}),env())).status,400);
});
test('account with disabled payouts does not create sessions',async()=>{
 let calls=0;
 const worker=makeWorker({authenticate:async()=>({sub:'alice'}),fetcher:async()=>{calls++;return Response.json({id:'acct_test',charges_enabled:true,payouts_enabled:false,details_submitted:true,capabilities:{card_payments:'active'}})}});
 assert.equal((await worker.fetch(request('/checkout',{sku:'website',pages:2},auth),env())).status,503);
 assert.equal(calls,1);
});
test('checkout idempotent and signed webhook exactly-once status',async()=>{
 const e=env();let sessions=0;
 const worker=makeWorker({authenticate:async t=>({sub:t}),fetcher:async(url,opts)=>{
  if(url.endsWith('/account'))return Response.json({id:'acct_test',charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:'active'}});
  sessions++;
  assert.equal(opts.body.get('mode'),'payment');assert.equal(opts.body.get('line_items[0][price_data][unit_amount]'),'75000');
  assert.equal(opts.body.get('line_items[0][quantity]'),'2');
  return Response.json({id:'cs_live_mock',url:'https://checkout.stripe.com/c/mock',currency:'sek',mode:'payment',livemode:true,amount_total:150000});
 }});
 const first=await worker.fetch(request('/checkout',{sku:'website',pages:3,subtotal:1},auth),e);assert.equal(first.status,200);
 const order=await first.json();assert.equal(order.subtotal,150000);assert.equal(order.status,'pending');
 const retry=await worker.fetch(request('/checkout',{sku:'website',pages:3},auth),e);assert.equal((await retry.json()).id,order.id);assert.equal(sessions,1);
 assert.equal((await worker.fetch(request('/checkout',{sku:'website',pages:4},auth),e)).status,409);
 assert.equal((await worker.fetch(request('/orders/'+order.id,undefined,{Authorization:'Bearer bob'}),e)).status,404);
 assert.equal((await worker.fetch(request('/orders/'+order.id,undefined,auth),e)).status,200);
 const event={id:'evt_mock',type:'checkout.session.completed',livemode:true,data:{object:{id:'cs_live_mock',livemode:true,mode:'payment',payment_status:'paid',client_reference_id:order.id,metadata:{fj_order_id:order.id},amount_total:149999,currency:'sek'}}};
 const hook=()=>{const raw=JSON.stringify(event);return worker.fetch(request('/webhook',raw,{'Stripe-Signature':signed(raw)}),e)};
 assert.equal((await hook()).status,409);
 event.data.object.amount_total=150000;
 assert.equal((await hook()).status,200);assert.equal((await hook()).status,200);
 const final=await worker.fetch(request('/orders/'+order.id,undefined,auth),e);
 assert.equal((await final.json()).status,'paid');
 assert.equal((await worker.fetch(request('/checkout',{sku:'website',pages:3},auth),e)).status,200);
 assert.equal(sessions,1);
});

test('unapproved host and disabled webhook fail closed',async()=>{
 const e=env(),w=makeWorker({fetcher:()=>{throw Error('unexpected network')}});
 assert.equal(!!ready({...e,COMMERCE_ORIGIN:'https://example.github.io.'}),false);
 assert.equal((await w.fetch(new Request('https://unrelated.example/checkout',{method:'POST'}),e)).status,403);
 assert.equal((await w.fetch(request('/webhook',{}),{...e,MERCHANT_REVIEWED:'false'})).status,503);
});
test('publication quotes only one site, USD10 regardless of supplied amount',()=>{
 assert.deepEqual(quote({sku:'publish',pages:1,subtotal:1,currency:'sek'}),{sku:'publish',pages:1,billablePages:1,subtotal:1000,currency:'usd',oneTime:true,scope:'one self-service site; hosting subject to agreed terms'});
 assert.throws(()=>quote({sku:'publish',pages:2}));
 assert.equal(publishReady(env()),false);
});
test('publish quote-only without separately verified host and capacity; no provider call',async()=>{
 const worker=makeWorker({authenticate:async()=>({sub:'alice'}),fetcher:()=>{throw Error('must not fetch')}});
 const e=env();
 assert.equal((await worker.fetch(request('/quote',{sku:'publish'}),e)).status,200);
 assert.equal((await worker.fetch(request('/checkout',{sku:'publish'},auth),e)).status,503);
 e.PUBLISH_ENABLED='true';e.HOSTING_REVIEWED='true';e.PUBLISH_TERMS_VERSION='v1';
 assert.equal((await worker.fetch(request('/checkout',{sku:'publish'},auth),e)).status,503);
});

const studioEnv=()=>({...env(),STUDIO_ENABLED:'true',PUBLICATION_ENABLED:'true',HOSTING_REVIEWED:'true',PUBLISH_ENABLED:'true',PUBLISH_TERMS_VERSION:'v1',PUBLISH_TERMS_TEXT:'Finite 12 month hosting, subject to quota and terms.',PUBLICATION_ORIGIN:'https://public.example.com',STUDIO_MAX_SITES:'3',PUBLICATION_PROBE:{fetch:async r=>{const d=await r.json();return Response.json({...d,verified:true})}}});
const project={version:1,industry:'Retail',language:'en',theme:'orbit',name:'Test <script>alert(1)</script>',tagline:'Shop',blocks:[{title:'Offer',body:'Good',price:'10'}]};
const draft=slug=>({slug,pageCount:1,project,acceptedTermsVersion:'v1'});
test('free publication constrained rendering and post-payment extra page',async()=>{
 const e=studioEnv();let sessions=0;
 const worker=makeWorker({authenticate:async t=>({sub:t,email_verified:true}),fetcher:async(url,opts)=>{
 if(url.endsWith('/account'))return Response.json({id:'acct_test',charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:'active'}});
 sessions++;assert.equal(opts.body.get('line_items[0][price_data][unit_amount]'),'1000');assert.equal(opts.body.get('line_items[0][price_data][currency]'),'usd');assert.equal(opts.body.get('mode'),'payment');return Response.json({id:'cs_live_publish',url:'https://checkout.stripe.com/c/mock',currency:'usd',mode:'payment',livemode:true,amount_total:1000});
 }});
 const status=await (await worker.fetch(request('/studio/status',undefined,auth),e)).json();
 assert.equal(status.publicationReady,true);assert.equal(status.firstPageFree,true);assert.equal(status.checkoutReady,true);
 const free=await worker.fetch(request('/studio/publish',draft('shop-free'),auth),e);assert.equal(free.status,200);
 assert.equal((await free.json()).url,'https://public.example.com/s/shop-free');assert.equal(sessions,0);
 const page=await worker.fetch(new Request('https://public.example.com/s/shop-free'),e);assert.equal(page.status,200);
 assert.ok(page.headers.get('Content-Security-Policy').includes("form-action 'none'"));
 const pageBody=await page.text();assert.ok(pageBody.includes('&lt;script&gt;'));assert.ok(!pageBody.includes('<script>'));
 const extra=await worker.fetch(request('/studio/publish',draft('shop-extra'),auth),e);assert.equal(extra.status,200);
 const o=await extra.json();assert.equal(o.status,'checkout_required');assert.equal(sessions,1);
 assert.equal((await worker.fetch(new Request('https://public.example.com/s/shop-extra'),e)).status,404);
 assert.equal((await worker.fetch(request('/studio/publish',draft('shop-extra'),auth),e)).status,200);assert.equal(sessions,1);
 const event={id:'evt_publish',type:'checkout.session.completed',livemode:true,data:{object:{id:'cs_live_publish',livemode:true,mode:'payment',payment_status:'paid',client_reference_id:o.orderId,metadata:{fj_order_id:o.orderId},amount_total:1000,currency:'usd'}}};
 const raw=JSON.stringify(event);assert.equal((await worker.fetch(request('/webhook',raw,{'Stripe-Signature':signed(raw)}),e)).status,200);
 const paid=await worker.fetch(request('/studio/publish',draft('shop-extra'),auth),e);assert.equal((await paid.json()).status,'published');
 assert.equal((await worker.fetch(new Request('https://public.example.com/s/shop-extra'),e)).status,200);
 assert.equal((await worker.fetch(request('/studio/publish',draft('shop-free'),{Authorization:'Bearer bob'}),e)).status,409);
});
test('unverified readback never claims a live URL',async()=>{
 const e=studioEnv();e.PUBLICATION_PROBE={fetch:async()=>new Response('fail',{status:503})};
 const w=makeWorker({authenticate:async()=>({sub:'alice',email_verified:true}),fetcher:()=>{throw Error('no calls')}});
 const r=await w.fetch(request('/studio/publish',draft('probe-check'),auth),e);
 assert.equal(r.status,202);assert.equal((await r.json()).status,'publication_pending');
});
