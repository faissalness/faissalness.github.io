import assert from "node:assert/strict";
import {privateMerchantRequest} from "./merchant.mjs";
const endpoint="https://merchant.internal/internal/fj-merchant";
const env={STRIPE:"sk_"+"live_"+"synthetic",ACCOUNT:"synthetic-account",FJ_MERCHANT_CHECKOUT_ENABLED:"true",FJ_MERCHANT_MUSEUM_ENABLED:"false"};
const orderId="11111111-2222-4333-8444-555555555555",siteId="aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",ownerRef="a".repeat(64),sessionId="cs_live_synthetic123456",subscriptionId="sub_synthetic123456",invoiceId="in_synthetic123456",intentId="pi_synthetic123456",subitemId="si_synthetic123456",priceId="price_synthetic123456";
const now=Math.floor(Date.now()/1000),expiresAt=now+3600,periodStart=now-300,periodEnd=periodStart+365*86400;
const sku="studio_annual_page",meta={fj_order_id:orderId,fj_product:sku,fj_site_id:siteId,fj_owner_ref:ownerRef};
const create={op:"create",sku,orderId,siteId,ownerRef,expiresAt},read={op:"read",sku,orderId,siteId,ownerRef,sessionId},cancel={...read,op:"cancel",subscriptionId};
let a,s,sub,invoice,payments,intent,calls;
function reset(){
 a={id:env.ACCOUNT,charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:"active"}};
 s={id:sessionId,livemode:true,mode:"subscription",currency:"usd",amount_total:1000,client_reference_id:orderId,metadata:{...meta},expires_at:expiresAt,status:"complete",payment_status:"paid",url:null,subscription:subscriptionId};
 sub={id:subscriptionId,livemode:true,metadata:{...meta},collection_method:"charge_automatically",status:"active",cancel_at_period_end:false,customer:"cus_synthetic",latest_invoice:invoiceId,items:{has_more:false,data:[{id:subitemId,quantity:1,price:{id:priceId,livemode:true,currency:"usd",unit_amount:1000,type:"recurring",recurring:{interval:"year",interval_count:1,usage_type:"licensed"}},current_period_start:periodStart,current_period_end:periodEnd}]}};
 invoice={id:invoiceId,livemode:true,customer:sub.customer,currency:"usd",status:"paid",amount_paid:1000,amount_due:1000,total:1000,amount_remaining:0,billing_reason:"subscription_create",lines:{has_more:false,data:[{amount:1000,currency:"usd",quantity:1,livemode:true,parent:{type:"subscription_item_details",subscription_item_details:{subscription:subscriptionId,subscription_item:subitemId,proration:false}},pricing:{price_details:{price:priceId}},period:{start:periodStart,end:periodEnd}}]}};
 payments={has_more:false,data:[{status:"paid",invoice:invoiceId,livemode:true,currency:"usd",amount_paid:1000,payment:{type:"payment_intent",payment_intent:intentId}}]};
 intent={id:intentId,status:"succeeded",livemode:true,currency:"usd",amount:1000,amount_received:1000,latest_charge:{id:"ch_synthetic123456",payment_intent:intentId,livemode:true,status:"succeeded",paid:true,currency:"usd",amount:1000,amount_refunded:0,refunded:false,disputed:false}};
 calls=[];
}
async function api(path,fields,key){
 calls.push({path,fields,key});
 if(path==="account")return a;
 if(path==="checkout/sessions"){
  assert.equal(fields.billing_address_collection,"required");assert.equal(fields.mode,"subscription");assert.equal(fields["line_items[0][price_data][unit_amount]"],"1000");assert.equal(fields["line_items[0][price_data][currency]"],"usd");assert.equal(fields["line_items[0][quantity]"],"1");assert.equal(fields["line_items[0][price_data][recurring][interval]"],"year");assert.equal(fields["line_items[0][price_data][recurring][interval_count]"],"1");
  for(const [k,v] of Object.entries(meta)){assert.equal(fields["metadata["+k+"]"],v);assert.equal(fields["subscription_data[metadata]["+k+"]"],v)}
  assert.equal(key,"fj-merchant-"+orderId);assert.equal(fields.success_url,"https://fj-studio-commerce.jimyass.workers.dev/order?id="+orderId);assert.equal(fields.cancel_url,fields.success_url);assert.equal(fields.expires_at,String(expiresAt));return {...s,status:"open",payment_status:"unpaid",url:"https://checkout.stripe.com/c/pay/"+sessionId+"#synthetic",subscription:null};
 }
 if(path==="checkout/sessions/"+sessionId)return s;
 if(path==="subscriptions/"+subscriptionId){
  if(fields){assert.deepEqual(fields,{cancel_at_period_end:"true",proration_behavior:"none"});assert.equal(key,"fj-merchant-cancel-"+orderId);sub.cancel_at_period_end=true}
  return sub;
 }
 if(path==="invoices/"+invoiceId)return invoice;
 if(path==="invoice_payments?invoice="+invoiceId+"&limit=10")return payments;
 if(path==="payment_intents/"+intentId+"?expand%5B%5D=latest_charge")return intent;
 throw Error("Unexpected provider API");
}
async function call(body,e=env){const r=await privateMerchantRequest(new Request(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),e,api);return {status:r.status,body:await r.json()}}
const writes=()=>calls.filter(x=>x.fields);
reset();assert.equal((await call({...create,sku:"studio_additional_page"})).status,400);assert.equal(calls.length,0);
reset();assert.equal((await call(create,{...env,FJ_MERCHANT_CHECKOUT_ENABLED:"false"})).status,503);assert.equal(calls.length,0);
reset();let result=await call(create);assert.equal(result.status,200);assert.equal(result.body.mode,"subscription");assert.equal(result.body.paymentVerified,false);assert.equal(writes().length,1);
reset();result=await call(read);assert.equal(result.status,200);assert.equal(result.body.subscriptionId,subscriptionId);assert.equal(result.body.subscriptionStatus,"active");assert.equal(result.body.invoiceId,invoiceId);assert.equal(result.body.invoiceAmountPaid,1000);assert.equal(result.body.paymentVerified,true);assert.equal(result.body.paidPeriodStart,periodStart);assert.equal(result.body.paidPeriodEnd,periodEnd);assert.equal(writes().length,0);
reset();invoice.billing_reason="subscription_cycle";result=await call(read);assert.equal(result.body.paymentVerified,true);
for(const mutate of [
 ()=>invoice.status="open",
 ()=>invoice.amount_paid=999,
 ()=>invoice.lines.data[0].period.end=periodEnd-1,
 ()=>invoice.lines.data[0].parent.subscription_item_details.subscription="sub_other",
 ()=>invoice.lines.data[0].parent.subscription_item_details.proration=true,
 ()=>invoice.lines.data[0].pricing.price_details.price="price_other",
 ()=>payments.has_more=true,
 ()=>payments.data[0].invoice="in_other",
 ()=>payments.data[0].amount_paid=999,
 ()=>payments.data.push({...payments.data[0]}),
 ()=>intent.latest_charge.amount_refunded=1,
 ()=>intent.latest_charge.disputed=true,
 ()=>intent.latest_charge.payment_intent="pi_other",
 ()=>sub.status="past_due",
 ()=>sub.items.data[0].current_period_end=now-1
]){reset();mutate();result=await call(read);assert.equal(result.body.paymentVerified,false);assert.equal(result.body.paidPeriodEnd,null);assert.equal(writes().length,0)}
for(const mutate of [()=>sub.metadata.fj_owner_ref="b".repeat(64),()=>sub.metadata.fj_product="museum_slot_rental",()=>sub.items.data[0].price.recurring.interval="month",()=>sub.items.data[0].price.unit_amount=500,()=>sub.items.data[0].quantity=2,()=>sub.items.data.push({...sub.items.data[0]}),()=>s.subscription="sub_other123456"]){reset();mutate();result=await call(read);assert.equal(result.status,503);assert.equal(writes().length,0)}
reset();s.status="open";s.payment_status="unpaid";result=await call(read);assert.equal(result.body.subscriptionId,null);assert.equal(result.body.paymentVerified,false);
reset();result=await call({...cancel,subscriptionId:"sub_wrong123456"});assert.equal(result.status,503);assert.equal(writes().length,0);
reset();result=await call(cancel,{...env,FJ_MERCHANT_CHECKOUT_ENABLED:"false"});assert.equal(result.status,200);assert.equal(result.body.cancelAtPeriodEnd,true);assert.equal(result.body.paymentVerified,true);assert.equal(writes().length,1);result=await call(cancel);assert.equal(result.body.cancelAtPeriodEnd,true);assert.equal(writes().length,1);
reset();sub.status="canceled";result=await call(cancel);assert.equal(result.status,200);assert.equal(result.body.subscriptionStatus,"canceled");assert.equal(writes().length,0);
reset();invoice.status="open";result=await call(cancel);assert.equal(result.body.cancelAtPeriodEnd,true);assert.equal(result.body.paymentVerified,false);assert.equal(writes().length,1);
reset();result=await call({...cancel,sku:"museum_slot_rental"});assert.equal(result.status,400);assert.equal(calls.length,0);
for(const code of ["SE","US","ET","DE","SA"]){reset();s.customer_details={address:{country:code,line1:"private buyer address"},email:"private email"};invoice.customer_address={country:code,line1:"private invoice address"};result=await call(read);assert.equal(result.body.billingCountry,code);assert.equal(result.body.invoiceBillingCountry,code);assert.equal(result.body.paymentVerified,true);assert.equal(JSON.stringify(result.body).includes("private"),false);}
for(const invalid of [null,undefined,"se","ZZ","ZZZ","<x>"]){reset();s.customer_details={address:{country:invalid}};invoice.customer_address={country:invalid};result=await call(read);assert.equal(result.body.billingCountry,null);assert.equal(result.body.invoiceBillingCountry,null);assert.equal(result.body.paymentVerified,true);}
console.log("Annual Studio private SKU: creation/recurring metadata, current paid invoice proof and renewal, failed/refunded/disputed payments, mismatches and safe period-end cancellation tests passed.");