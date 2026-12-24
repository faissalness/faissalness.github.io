/* Private named Cloudflare service entrypoint ONLY. No public default route.
   Trusted commerce Worker validates buyer auth, order ownership, terms and capacity.
   This service independently fixes price/quantity and validates provider state. */
const HOST="https://merchant.internal/internal/fj-merchant";
const COMMERCE="https://fj-studio-commerce.jimyass.workers.dev";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX64=/^[0-9a-f]{64}$/;
const SESSION=/^cs_live_[A-Za-z0-9_-]{8,240}$/;
const INTENT=/^pi_[A-Za-z0-9]{8,240}$/;
const CHARGE=/^ch_[A-Za-z0-9]{8,240}$/;
const SUB=/^sub_[A-Za-z0-9]{8,240}$/,INVOICE=/^in_[A-Za-z0-9]{8,240}$/,PRICE=/^price_[A-Za-z0-9]{8,240}$/,SUBITEM=/^si_[A-Za-z0-9]{8,240}$/;
const CATALOG=Object.freeze({studio_annual_page:{amount:1000,mode:"subscription",label:"FJ Studio additional page - USD 10 annually until cancelled"},museum_slot_rental:{amount:500,mode:"payment",label:"FJ Museum 30-day display rental"},starter_pack:{amount:700,mode:"payment",label:"FJ Small Business Website Starter Pack"}});
function itemFor(sku){return typeof sku==="string"&&Object.hasOwn(CATALOG,sku)?CATALOG[sku]:null}
function salesEnabled(env,sku){return env.FJ_MERCHANT_CHECKOUT_ENABLED==="true"&&(sku!=="museum_slot_rental"||env.FJ_MERCHANT_MUSEUM_ENABLED==="true")&&(sku!=="starter_pack"||env.FJ_MERCHANT_STARTER_ENABLED==="true")}
const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const only=(o,keys)=>o && typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function readyAccount(a,env,sku){
 if(!a || a.id!==env.ACCOUNT || !/^(?:sk|rk)_live_/.test(env.STRIPE)||a.livemode===false)throw Error("Account unavailable");
 const checks={livemode:true,charges_enabled:a.charges_enabled===true,payouts_enabled:a.payouts_enabled===true,details_submitted:a.details_submitted===true,card_payments_active:a.capabilities?.card_payments==="active"};
 const accountReady=Object.values(checks).every(Boolean);
 return {...checks,accountReady,checkoutAllowed:accountReady&&salesEnabled(env,sku)};
}

const ISO_COUNTRIES=new Set("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" "));
const countryCode=v=>typeof v==="string"&&ISO_COUNTRIES.has(v)?v:null;
function publicCheckoutProfile(a){
 const bounded=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>]/u.test(v)?v.trim():null;
 const iso=countryCode;
 const bp=a?.business_profile;
 const name=bounded(bp?.name,180);
 const src=bp?.support_address;
 const address=src&&typeof src==="object"&&!Array.isArray(src)?{
  line1:bounded(src.line1,180),line2:bounded(src.line2,180),city:bounded(src.city,100),state:bounded(src.state,100),postal_code:bounded(src.postal_code,32),country:iso(src.country)
 }:null;
 const validAddress=address&&address.line1&&address.city&&address.country?address:null;
 const phone=bounded(bp?.support_phone,40);
 const country=iso(a?.country);
 return {displayName:"FJ",supportEmail:"fj.ethio@gmail.com",publicBusinessName:name,publicSupportAddress:validAddress,publicSupportPhone:phone&&/^[+0-9(). -]{5,40}$/.test(phone)?phone:null,country,hasPublicName:!!name,hasPublicAddress:!!validAddress,profileComplete:!!(name&&validAddress&&country)};
}

function validCheckoutUrl(raw,id){
 if(typeof raw!=="string"||raw.length>4096)return false;
 try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"&&!u.port&&!u.username&&!u.password&&u.pathname===("/c/pay/"+id);}catch{return false;}
}
function matchSession(s,b){
 const amount=itemFor(b.sku).amount;
 if(!s||typeof s.id!=="string"||!SESSION.test(s.id)||s.livemode!==true||s.mode!==itemFor(b.sku).mode||s.currency!=="usd"||s.amount_total!==amount||s.client_reference_id!==b.orderId||s.metadata?.fj_order_id!==b.orderId||s.metadata?.fj_product!==b.sku||s.metadata?.fj_site_id!==b.siteId||s.metadata?.fj_owner_ref!==b.ownerRef||!Number.isSafeInteger(s.expires_at)||s.expires_at<1||!["open","complete","expired"].includes(s.status)||!["paid","unpaid"].includes(s.payment_status))throw Error("Provider session mismatch");
 if(b.sessionId&&s.id!==b.sessionId)throw Error("Provider session ID mismatch");
}
function intentEvidence(i,amount){
 const c=i?.latest_charge;
 const refunded=!!c&&(c.refunded===true||(Number.isInteger(c.amount_refunded)&&c.amount_refunded>0));
 const disputed=!!c&&c.disputed===true;
 const paymentVerified=typeof i==="object"&&i&&INTENT.test(i.id||"")&&i.status==="succeeded"&&i.livemode===true&&i.currency==="usd"&&i.amount===amount&&i.amount_received===amount&&typeof c==="object"&&c&&CHARGE.test(c.id||"")&&c.payment_intent===i.id&&c.livemode===true&&c.status==="succeeded"&&c.paid===true&&c.currency==="usd"&&c.amount===amount&&c.amount_refunded===0&&c.refunded===false&&c.disputed===false;
 return {paymentVerified:!!paymentVerified,refunded,disputed};
}
function paymentEvidence(s,b){
 const evidence=intentEvidence(s.payment_intent,itemFor(b.sku).amount);
 return {...evidence,paymentVerified:s.status==="complete"&&s.payment_status==="paid"&&evidence.paymentVerified};
}
function subscriptionMatch(sub,b,subId){
 if(!sub||sub.id!==subId||sub.livemode!==true||sub.metadata?.fj_order_id!==b.orderId||sub.metadata?.fj_product!==b.sku||sub.metadata?.fj_site_id!==b.siteId||sub.metadata?.fj_owner_ref!==b.ownerRef||sub.collection_method!=="charge_automatically"||!["active","past_due","unpaid","incomplete","incomplete_expired","canceled","paused"].includes(sub.status)||typeof sub.cancel_at_period_end!=="boolean")throw Error("Subscription mismatch");
 const items=sub.items;if(items?.has_more!==false||!Array.isArray(items.data)||items.data.length!==1)throw Error("Subscription item mismatch");
 const item=items.data[0],price=item?.price;
 if(!SUBITEM.test(item?.id||"")||item.quantity!==1||!PRICE.test(price?.id||"")||price.livemode!==true||price.currency!=="usd"||price.unit_amount!==1000||price.type!=="recurring"||price.recurring?.interval!=="year"||price.recurring.interval_count!==1||price.recurring.usage_type!=="licensed"||!Number.isSafeInteger(item.current_period_start)||!Number.isSafeInteger(item.current_period_end)||item.current_period_end<=item.current_period_start)throw Error("Subscription price or period mismatch");
 return item;
}
async function annualRead(api,s,b,accountReady,cancel=false){
 const out=normalized(s,b,accountReady,false);
 const none={subscriptionId:null,subscriptionStatus:null,cancelAtPeriodEnd:false,paidPeriodStart:null,paidPeriodEnd:null,invoiceId:null,invoiceAmountPaid:null,invoiceBillingCountry:null,paymentVerified:false,refunded:false,disputed:false};
 if(s.status!=="complete"||s.payment_status!=="paid"){
  if(cancel)throw Error("No matching completed subscription");
  return {...out,...none};
 }
 const sid=typeof s.subscription==="string"?s.subscription:s.subscription?.id;
 if(!SUB.test(sid||"")||(cancel&&b.subscriptionId!==sid))throw Error("Subscription identifier mismatch");
 let sub=await api("subscriptions/"+sid);let item=subscriptionMatch(sub,b,sid);
 if(cancel&&!sub.cancel_at_period_end&&sub.status!=="canceled"){
  if(!["active","past_due","unpaid"].includes(sub.status))throw Error("Cancellation needs review");
  sub=await api("subscriptions/"+sid,{cancel_at_period_end:"true",proration_behavior:"none"},"fj-merchant-cancel-"+b.orderId);
  item=subscriptionMatch(sub,b,sid);
  if(!sub.cancel_at_period_end&&sub.status!=="canceled")throw Error("Cancellation not confirmed");
 }
 const info={...none,subscriptionId:sid,subscriptionStatus:sub.status,cancelAtPeriodEnd:sub.cancel_at_period_end};
 const invoiceId=typeof sub.latest_invoice==="string"?sub.latest_invoice:sub.latest_invoice?.id;
 if(!INVOICE.test(invoiceId||""))return {...out,...info};
 // Basil invoices reference payment intents via InvoicePayments. Do not rely on
 // an old invoice.payment_intent field or Checkout's initial paid status.
 const invoice=await api("invoices/"+invoiceId);
 if(invoice?.id!==invoiceId||invoice.livemode!==true||invoice.customer!==sub.customer||invoice.currency!=="usd")throw Error("Invoice mismatch");
 info.invoiceId=invoiceId;
 info.invoiceBillingCountry=countryCode(invoice.customer_address?.country);
 if(invoice.status!=="paid")return {...out,...info};
 if(invoice.amount_paid!==1000||invoice.amount_due!==1000||invoice.total!==1000||invoice.amount_remaining!==0||!["subscription_create","subscription_cycle"].includes(invoice.billing_reason))return {...out,...info};
 const lines=invoice.lines,line=lines?.data?.[0],parent=line?.parent?.subscription_item_details;
 if(lines?.has_more!==false||lines.data.length!==1||line.amount!==1000||line.currency!=="usd"||line.quantity!==1||line.livemode!==true||line.parent?.type!=="subscription_item_details"||parent?.subscription!==sid||parent.subscription_item!==item.id||parent.proration!==false||line.pricing?.price_details?.price!==item.price.id||line.period?.start!==item.current_period_start||line.period?.end!==item.current_period_end)return {...out,...info};
 const payments=await api("invoice_payments?invoice="+invoiceId+"&limit=10");
 if(payments?.has_more!==false||!Array.isArray(payments.data))return {...out,...info};
 const paid=payments.data.filter(x=>x.status==="paid");
 if(paid.length!==1)return {...out,...info};
 const pay=paid[0],pi=pay.payment?.payment_intent;
 if(pay.invoice!==invoiceId||pay.livemode!==true||pay.currency!=="usd"||pay.amount_paid!==1000||pay.payment?.type!=="payment_intent"||typeof pi!=="string"||!INTENT.test(pi))return {...out,...info};
 const intent=await api("payment_intents/"+pi+"?expand%5B%5D=latest_charge");
 if(intent?.id!==pi)return {...out,...info};
 const evidence=intentEvidence(intent,1000),now=Math.floor(Date.now()/1000),periodCurrent=item.current_period_start<=now&&now<item.current_period_end;
 const verified=evidence.paymentVerified&&periodCurrent&&["active","canceled"].includes(sub.status);
 return {...out,...info,...evidence,paymentVerified:verified,paidPeriodStart:verified?item.current_period_start:null,paidPeriodEnd:verified?item.current_period_end:null,invoiceAmountPaid:verified?1000:null};
}
function normalized(s,b,accountReady,includeUrl=false){
 matchSession(s,b);
 const amount=itemFor(b.sku).amount;
 const out={accountReady,id:s.id,livemode:true,mode:itemFor(b.sku).mode,currency:"usd",amount_total:amount,payment_status:s.payment_status,billingCountry:countryCode(s.customer_details?.address?.country),client_reference_id:b.orderId,metadata:{fj_order_id:b.orderId,fj_product:b.sku,fj_site_id:b.siteId,fj_owner_ref:b.ownerRef},expires_at:s.expires_at,status:s.status,...paymentEvidence(s,b)};
 if(includeUrl){if(!validCheckoutUrl(s.url,s.id))throw Error("Checkout URL invalid");out.url=s.url;}
 return out;
}
export async function privateMerchantRequest(request,env,api){
 // This function is not referenced by the public default handler; only the named
 // service binding accepts it. Exact private URL and request shape are defense in depth.
 if(request.url!==HOST||request.method!=="POST")return json({error:"Not found"},404);
 if(request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()!=="application/json")return json({error:"Invalid request"},400);
 if(!env.STRIPE||!env.ACCOUNT||!api)return json({error:"Merchant service unavailable"},503);
 let b;
 try{const declared=Number(request.headers.get("Content-Length")||0);if(declared>2048)return json({error:"Invalid request"},400);
   const reader=request.body?.getReader();if(!reader)return json({error:"Invalid request"},400);let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2048){await reader.cancel();return json({error:"Invalid request"},400)}parts.push(value)}
   const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}
   b=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 }catch{return json({error:"Invalid request"},400);}
 const op=b?.op;
 if(op==="publicCheckoutProfile"){if(!only(b,["op"]))return json({error:"Invalid request"},400);}
 else if(op==="ready"){if(!only(b,["op","sku"])||!itemFor(b.sku))return json({error:"Invalid request"},400);}
 else if(op==="create"||op==="read"||op==="cancel"){
  const fields=["op","sku","orderId","siteId","ownerRef",op==="create"?"expiresAt":"sessionId"];if(op==="cancel")fields.push("subscriptionId");
  if(!only(b,fields)||!itemFor(b.sku)||typeof b.orderId!=="string"||!UUID.test(b.orderId)||typeof b.siteId!=="string"||!UUID.test(b.siteId)||typeof b.ownerRef!=="string"||!HEX64.test(b.ownerRef))return json({error:"Invalid request"},400);
  if(op==="create"){
   const now=Math.floor(Date.now()/1000);
   if(!Number.isSafeInteger(b.expiresAt)||b.expiresAt<now+1800||b.expiresAt>now+86400)return json({error:"Invalid expiry"},400);
   if(!salesEnabled(env,b.sku))return json({error:"Checkout unavailable"},503);
  }else if(typeof b.sessionId!=="string"||!SESSION.test(b.sessionId)||(op==="cancel"&&(b.sku!=="studio_annual_page"||typeof b.subscriptionId!=="string"||!SUB.test(b.subscriptionId))))return json({error:"Invalid request"},400);
 }else return json({error:"Invalid request"},400);
 try{
  const account=await api("account");
  const a=readyAccount(account,env,b.sku);
  if(op==="publicCheckoutProfile")return json(publicCheckoutProfile(account));
  if(op==="ready")return json(a);
  if(op==="create"){
   if(!a.checkoutAllowed)return json({error:"Checkout unavailable"},503);
   const returnUrl=COMMERCE+(b.sku==="starter_pack"?"/starter-pack/?order=":"/order?id=")+encodeURIComponent(b.orderId);
   const {amount,label}=itemFor(b.sku);
   const fields={mode:itemFor(b.sku).mode,billing_address_collection:"required","payment_method_types[0]":"card","line_items[0][price_data][currency]":"usd","line_items[0][price_data][unit_amount]":String(amount),"line_items[0][price_data][product_data][name]":label,"line_items[0][quantity]":"1",client_reference_id:b.orderId,success_url:returnUrl,cancel_url:returnUrl,expires_at:String(b.expiresAt),"metadata[fj_order_id]":b.orderId,"metadata[fj_product]":b.sku,"metadata[fj_site_id]":b.siteId,"metadata[fj_owner_ref]":b.ownerRef};
   if(b.sku==="studio_annual_page"){fields["line_items[0][price_data][recurring][interval]"]="year";fields["line_items[0][price_data][recurring][interval_count]"]="1";for(const [k,v] of Object.entries({fj_order_id:b.orderId,fj_product:b.sku,fj_site_id:b.siteId,fj_owner_ref:b.ownerRef}))fields["subscription_data[metadata]["+k+"]"]=v;}
   fields["custom_text[submit][message]"]=b.sku==="studio_annual_page"?"USD 10 today and every year until cancelled. Manage renewal from your FJ order." :b.sku==="starter_pack"?"USD 7 one-time digital download. No subscription or hosting.":"USD 5 one-time for a 30-day Museum rental. No automatic renewal.";
   const s=await api("checkout/sessions",fields,"fj-merchant-"+b.orderId);
   matchSession(s,b);
   if(s.expires_at!==b.expiresAt||s.status!=="open"||s.payment_status!=="unpaid")throw Error("Provider session requires reconciliation");
   return json(normalized(s,b,a.accountReady,true));
  }
  // Existing orders must remain reconcilable even if new checkout is disabled.
  // Read only; the paid status is verified against the linked intent + charge,
  // not merely payment_status or a browser redirect.
  const s=await api("checkout/sessions/"+b.sessionId+(itemFor(b.sku).mode==="payment"?"?expand%5B%5D=payment_intent.latest_charge":""));
  matchSession(s,b);if(b.sku==="studio_annual_page")return json(await annualRead(api,s,b,a.accountReady,op==="cancel"));
  return json(normalized(s,b,a.accountReady,false));
 }catch{return json({error:"Merchant service unavailable or provider status requires review"},503);}
}