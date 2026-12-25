// Offline contract only. Never imported by Worker or public assets. No fetch,
// credentials, blockchain, payment initiation, ledger write or fulfilment.
const encoder=new TextEncoder();
const fail=message=>{throw new Error(message)};
const products=Object.freeze({starter_pack:{amountMinor:700,currency:'USD',title:'FJ Website Starter Pack'},museum_slot_rental:{amountMinor:500,currency:'USD',title:'FJ Museum 30-day rental'}});
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const tokenOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const idOK=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
const origin='https://fj-studio-commerce.jimyass.workers.dev';
const sandboxAPI='https://api-sandbox.coingate.com/v2';
const minor=value=>{let s=String(value);if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(s))return -1;let [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'))};
// Only a server-authenticated, immutable, reviewed, one-off product order may enter this contract.
function orderOK(o){const p=Object.hasOwn(products,o?.sku)?products[o.sku]:null;return !!(p&&uuid(o.id)&&o.amountMinor===p.amountMinor&&o.currency===p.currency&&o.billingKind==='one_time'&&o.provider==='coingate-sandbox'&&o.sandbox===true&&o.termsAccepted===true);}
// Deliberately no live/production mode or claim of current provider readiness.
function gate(cfg){if(cfg?.COINGATE_SANDBOX_APPROVED!==true||cfg?.COINGATE_CONTRACT_TEST!==true||cfg?.mode!=='sandbox'||cfg?.COINGATE_LIVE_ENABLED===true)fail('Crypto checkout unavailable');}
async function hmacKey(secret){if(typeof secret!=='string'||secret.length<32)fail('Callback integrity key unavailable');return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
const merchantId=o=>'fj-sbx-'+o.id;
export const customerAvailability=()=>({enabled:false,reason:'Separate merchant verification and provider testing required'});
// Return a request description, not a Request/fetch. Caller must store the hash and
// durable single-attempt state before any future approved sandbox network call.
export async function planSandboxOrder(cfg,order,secret){
 gate(cfg);if(!orderOK(order))fail('Unsupported checkout order');
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));const callbackHash=hex(await crypto.subtle.sign('HMAC',await hmacKey(secret),encoder.encode(token)));
 const product=products[order.sku];
 return {url:sandboxAPI+'/orders',method:'POST',form:{order_id:merchantId(order),price_amount:(order.amountMinor/100).toFixed(2),price_currency:order.currency,receive_currency:'EUR',title:product.title,description:product.title,callback_url:origin+'/crypto/sandbox/callback',success_url:origin+'/order/',cancel_url:origin+'/order/',token},callbackHash};
}
function identity(row,order,providerId){return row&&row.id===providerId&&row.order_id===merchantId(order)&&row.price_currency===order.currency&&minor(row.price_amount)===order.amountMinor&&row.receive_currency==='EUR';}
// A real sandbox reply must be inspected to confirm the exact provider invoice
// origin; no URL leaving the server is allowed until sandbox verification.
export function bindSandboxOrder(cfg,order,row){gate(cfg);if(!orderOK(order)||!idOK(row?.id)||!identity(row,order,row.id)||row.status!=='new')fail('Provider order mismatch');return row.id;}
// Both inputs are untrusted; callback is authenticated by random per-order token
// and fresh authoritative response must be obtained by GET /orders/{providerId}
// using separate sandbox credentials. The caller must enforce IP allowlist,
// bounded JSON body, row lock, idempotency, provider re-read and durable receipts.
export async function verifySandboxEvidence(cfg,order,record,callback,serverRead,secret){
 gate(cfg);if(!orderOK(order)||!idOK(record?.providerId)||!tokenOK(record.callbackHash)||!tokenOK(callback?.token))return {verifiedSandbox:false};
 if(!await crypto.subtle.verify('HMAC',await hmacKey(secret),bytes(record.callbackHash),encoder.encode(callback.token)))return {verifiedSandbox:false};
 if(!identity(callback,order,record.providerId)||!identity(serverRead,order,record.providerId)||callback.status!=='paid'||serverRead.status!=='paid')return {verifiedSandbox:false};
 const positive=v=>typeof v==='string'&&/^\d{1,12}(?:\.\d{1,18})?$/.test(v)&&/[1-9]/.test(v);
 const zero=v=>typeof v==='string'&&/^0+(?:\.0+)?$/.test(v);
 if(!['BTC','ETH','USDC','EURC','LTC'].includes(serverRead.pay_currency)||!positive(serverRead.pay_amount)||!positive(serverRead.receive_amount)||!zero(serverRead.underpaid_amount)||!zero(serverRead.overpaid_amount)||typeof serverRead.paid_at!=='string'||!Number.isFinite(Date.parse(serverRead.paid_at)))return {verifiedSandbox:false,review:true};
 return {verifiedSandbox:true,live:false,fulfill:false,receiptRef:'coingate-sandbox:'+record.providerId};
}
