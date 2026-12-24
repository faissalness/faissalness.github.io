import assert from 'node:assert/strict';import {privateMerchantRequest} from './merchant.mjs';
const request=b=>new Request('https://merchant.internal/internal/fj-merchant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const env={STRIPE:'sk_live_synthetic',ACCOUNT:'synthetic-account',FJ_MERCHANT_CHECKOUT_ENABLED:'true',FJ_MERCHANT_STARTER_ENABLED:'false'};
const id='11111111-2222-4333-8444-555555555555',ownerRef='a'.repeat(64),sku='starter_pack',expiresAt=Math.floor(Date.now()/1000)+3600,sessionId='cs_live_synthetic123456';
const create={op:'create',sku,orderId:id,siteId:id,ownerRef,expiresAt},read={op:'read',sku,orderId:id,siteId:id,ownerRef,sessionId};
let calls=0,mode='open',refund=0;const api=async(path,fields,key)=>{
 if(path==='account')return {id:env.ACCOUNT,charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:'active'}};
 if(path==='checkout/sessions'){calls++;assert.equal(key,'fj-merchant-'+id);assert.equal(fields.mode,'payment');assert.equal(fields['line_items[0][price_data][unit_amount]'],'700');assert.equal(fields['line_items[0][quantity]'],'1');assert.equal(fields.success_url,'https://fj-studio-commerce.jimyass.workers.dev/starter-pack/?order='+id);assert(!Object.keys(fields).some(k=>k.includes('recurring')))}
 else assert.equal(path,'checkout/sessions/'+sessionId+'?expand%5B%5D=payment_intent.latest_charge');
 return {id:sessionId,livemode:true,mode:'payment',currency:'usd',amount_total:700,client_reference_id:id,metadata:{fj_order_id:id,fj_product:sku,fj_site_id:id,fj_owner_ref:ownerRef},expires_at:expiresAt,status:mode==='paid'?'complete':'open',payment_status:mode==='paid'?'paid':'unpaid',url:'https://checkout.stripe.com/c/pay/'+sessionId,payment_intent:mode==='paid'?{id:'pi_synthetic123456',status:'succeeded',livemode:true,currency:'usd',amount:700,amount_received:700,latest_charge:{id:'ch_synthetic123456',payment_intent:'pi_synthetic123456',livemode:true,status:'succeeded',paid:true,currency:'usd',amount:700,amount_refunded:refund,refunded:refund>0,disputed:false}}:null};
};
assert.equal((await privateMerchantRequest(request(create),env,api)).status,503);assert.equal(calls,0);env.FJ_MERCHANT_STARTER_ENABLED='true';
let r=await privateMerchantRequest(request(create),env,api);assert.equal(r.status,200);assert.equal((await r.json()).paymentVerified,false);assert.equal(calls,1);
mode='paid';r=await privateMerchantRequest(request(read),env,api);assert.equal((await r.json()).paymentVerified,true);refund=700;r=await privateMerchantRequest(request(read),env,api);assert.equal((await r.json()).paymentVerified,false);
console.log('PASS independent gate, exact one-time USD700 Stripe payload, no recurring fields, exact return URL, expanded intent/charge proof and refunded denial');
