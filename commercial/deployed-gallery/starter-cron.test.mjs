import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {reconcileStarterPending,starterRoute} from './starter.mjs';
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./migrations/0011_starter_pack.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('./migrations/0023_starter_retry_history.sql',import.meta.url),'utf8'));
const id='hDbzbNTC7pOuU2UFCjFksopbgaG3',owner={sub:id,email_verified:true},t=Math.floor(Date.now()/1000);
const e={COMMERCE_ORIGIN:'https://fj-studio-commerce.jimyass.workers.dev',MUSEUM_OWNER_UID:id,COMMERCE_DB:{prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a),all:async()=>({results:db.prepare(q).all(...a)})})})}};
const modes=['paid','expired','unpaid','wrong','failure','refunded','paid','paid','paid'];let calls=[];
for(let i=0;i<9;i++){
 const key=String(i).padStart(12,'0'),o='11111111-2222-4333-8444-'+key;
 db.prepare('INSERT INTO starter_orders(id,uid,created_at,terms_version,terms_text,amount_minor,currency,session_id,status,last_checked) VALUES(?,?,?,?,?,700,?,?,?,?)').run(o,'buyer'+i,t-7200+i,'test','test','usd',i===8?null:'cs_live_session'+key,i===7?'expired':'pending',null);
}
e.VIP_STRIPE={fetch:async r=>{
 const b=await r.json();assert.equal(b.op,'read');assert.equal(b.sku,'starter_pack');const i=Number(b.orderId.slice(-12));calls.push(i);
 const o=db.prepare('SELECT * FROM starter_orders WHERE id=?').get(b.orderId),mode=modes[i];
 if(mode==='failure')return Response.json({error:'Synthetic provider failure'},{status:503});
 return Response.json({id:b.sessionId,livemode:true,mode:'payment',currency:'usd',amount_total:mode==='wrong'?1:700,client_reference_id:b.orderId,metadata:{fj_order_id:b.orderId,fj_site_id:b.siteId,fj_product:b.sku,fj_owner_ref:b.ownerRef},expires_at:o.created_at+3600,status:mode==='expired'?'expired':mode==='unpaid'?'open':'complete',payment_status:mode==='unpaid'?'unpaid':'paid',paymentVerified:mode==='paid',refunded:mode==='refunded',disputed:false,billingCountry:'SE'});
}};
const ledger=async()=>await(await starterRoute(new Request(e.COMMERCE_ORIGIN+'/starter/ledger'),e,owner)).json();
assert.equal((await ledger()).pendingCount,8);assert.equal((await ledger()).checkDueCount,7);
await reconcileStarterPending(e);assert.deepEqual(calls,[0,1,2,3,4]);let rows=db.prepare('SELECT status,paid_at,last_checked FROM starter_orders ORDER BY uid').all();
assert.equal(rows[0].status,'paid');assert(rows[0].paid_at);assert.equal(rows[1].status,'expired');
for(let i=2;i<=4;i++){assert.equal(rows[i].status,'pending');assert.equal(rows[i].paid_at,null);assert(rows[i].last_checked>=t)}
let l=await ledger();assert.equal(l.grossMinor,700);assert.equal(l.checkDueCount,2);
await reconcileStarterPending(e);assert.deepEqual(calls,[0,1,2,3,4,5,6]);rows=db.prepare('SELECT status,paid_at,last_checked FROM starter_orders ORDER BY uid').all();
assert.equal(rows[5].status,'review');assert.equal(rows[5].paid_at,null);assert.equal(rows[6].status,'paid');assert(rows[6].paid_at);
assert.equal(rows[7].status,'expired');assert.equal(rows[8].last_checked,null);
l=await ledger();assert.equal(l.grossMinor,1400);assert.equal(l.count,2);assert.equal(l.reviewCount,1);assert.equal(l.pendingCount,4);assert.equal(l.checkDueCount,0);assert.equal(l.receipts.length,3);
await reconcileStarterPending(e);assert.equal(calls.length,7);
// After failed/unpaid rows become due again, they rotate but completed/expired/review never re-poll.
db.prepare("UPDATE starter_orders SET last_checked=? WHERE status='pending'").run(t-7200);await reconcileStarterPending(e);assert.deepEqual(calls,[0,1,2,3,4,5,6,2,3,4]);assert.equal((await ledger()).grossMinor,1400);
console.log('PASS paid without browser return, expired, unpaid, wrong proof, provider failure, refund review, max five due, fair retry, no create, no expired/paid/review re-poll, pending and due counts');
// Test the actual scheduled Worker wrapper, including prior maintenance tasks.
const {makeWorker}=await import('./worker.mjs');
const {readdirSync}=await import('node:fs');
const whole=new DatabaseSync(':memory:');
for(const f of readdirSync(new URL('./migrations/',import.meta.url)).sort())whole.exec(readFileSync(new URL('./migrations/'+f,import.meta.url),'utf8'));
const maintenance=[];let failStarter=false;
const runtime={...e,COMMERCE_DB:{prepare:q=>{maintenance.push(q);if(failStarter&&q.includes('FROM starter_orders'))throw Error('Synthetic D1 failure');return {bind:(...a)=>({first:async()=>whole.prepare(q).get(...a),run:async()=>whole.prepare(q).run(...a),all:async()=>({results:whole.prepare(q).all(...a)})}),all:async()=>({results:whole.prepare(q).all()})}}}};
for(const fail of [false,true]){
 failStarter=fail;maintenance.length=0;await makeWorker().scheduled({},runtime);
 assert(maintenance.some(q=>q.includes('FROM merchant_orders')));
 assert(maintenance.some(q=>q.includes('UPDATE museum_rentals')));
 assert(maintenance.some(q=>q.includes('DELETE FROM fj_custom_site_requests')));
 assert(maintenance.some(q=>q.includes('FROM starter_orders')));
}
console.log('PASS actual Worker cron preserves Studio, Museum, custom maintenance and isolates Starter D1 failure');
