import {museumRoute,museumReconcilePending} from './museum.mjs';
import {handleCustomSites,purgeExpiredCustomSites} from './custom-sites.mjs';
import {handleBot} from './bot.mjs';
import {studioReady,studioRoute,publicSite} from './studio.mjs';
import {verifyFirebaseIdToken} from './auth.mjs';
import {ready,paidTerms,freshMerchantReady,checkout,byId,reconcile,publicOrder,reconcilePending,cancelRenewal} from './merchant.mjs';
const catalog = Object.freeze({website:{sku:'website',name:'FJ additional web pages',currency:'sek',unitAmount:75000,firstPageFree:false,maxPages:100},publish:{sku:'publish',name:'FJ self-service standalone additional page',currency:'usd',unitAmount:1000,billing:'annual_subscription',autoRenew:true,hostingTermsRequired:true}});
const error=(status,message)=>Object.assign(new Error(message),{status});
export function quote(body){
 if(body?.sku==='publish'){if(body.pages!==undefined&&body.pages!==1)throw error(400,'One site per self-service purchase');return {sku:'publish',pages:1,billablePages:1,subtotal:1000,currency:'usd',billing:'annual_subscription',autoRenew:true,scope:'one self-service additional site; annual recurring hosting subject to agreed terms'};}
 if(!body||body.sku!=='website'||!Number.isSafeInteger(body.pages)||body.pages<1||body.pages>100)throw error(400,'Unknown service or invalid page count');
 return {sku:'website',pages:body.pages,billablePages:body.pages,subtotal:body.pages*75000,currency:'sek'};
}
export {ready};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function bodyJSON(req){
 if(Number(req.headers.get('content-length'))>32768)throw error(413,'Request too large');
 const reader=req.body?.getReader();if(!reader)throw error(400,'Invalid JSON');
 let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>32768){await reader.cancel();throw error(413,'Request too large');}chunks.push(value);}
 const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));}catch{throw error(400,'Invalid JSON');}
}
export function makeWorker({authenticate=verifyFirebaseIdToken}={}){
 async function identity(req){const bearer=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/);return bearer&&await authenticate(bearer[1]);}
 return {
 async scheduled(controller,env){await reconcilePending(env);await museumReconcilePending(env);await purgeExpiredCustomSites(env);},
 async fetch(req,env){try{
    const url=new URL(req.url),path=url.pathname;
    if(env.PUBLICATION_ORIGIN&&url.origin===env.PUBLICATION_ORIGIN)return await publicSite(req,env);
    if(env.COMMERCE_ORIGIN&&url.origin!==env.COMMERCE_ORIGIN)throw error(403,'Host not allowed');
    const origin=req.headers.get('Origin');if(origin&&origin!==env.COMMERCE_ORIGIN)throw error(403,'Origin not allowed');
    if(path==='/custom'||path==='/custom/')return Response.redirect(env.COMMERCE_ORIGIN+'/custom-sites/',302);
    if(path==='/bot/status'||path==='/bot/ask')return await handleBot(req,env,{verifyFirebaseIdToken:authenticate});
    if(path==='/museum/spaces'||path==='/museum/exhibits'||path==='/museum/my-rentals'||path==='/museum/reserve'||path==='/museum/submission'||path==='/museum/checkout'||path==='/museum/withdraw'||path.startsWith('/museum/orders/')||path.startsWith('/museum/image/')||path.startsWith('/museum/exhibit-image/')||path.startsWith('/museum/owner/'))
      return await museumRoute(req,env,await identity(req));
    if(path==='/custom-sites/status'||path==='/custom-sites/request'||path==='/custom-sites/requests'||path.startsWith('/custom-sites/requests/'))
      return await handleCustomSites(req,env,{verifyFirebaseIdToken:authenticate});
    if(path.startsWith('/studio/'))return await studioRoute(req,env,await identity(req),{checkout,paidTerms,freshMerchantReady});
    if(path==='/catalog'&&req.method==='GET')return json({services:Object.values(catalog),checkoutConfigured:!!ready(env),publishingConfigured:!!(ready(env)&&studioReady(env)),equbPayments:false});
    if(path==='/quote'&&req.method==='POST')return json(quote(await bodyJSON(req)));
    // No public checkout endpoint or webhook: only reserved Studio page path can create one-time sessions.
    if(path==='/checkout'&&req.method==='POST')return json({error:'Use the authenticated Studio publishing flow'},503);
    if(path==='/webhook')return json({error:'Use authenticated provider reconciliation'},404);
    const cancel=path.match(/^\/orders\/([0-9a-f-]{36})\/cancel$/);
    if(cancel&&req.method==='POST'){
      const u=await identity(req);if(!u?.sub||u.email_verified!==true)throw error(401,'Verified email sign-in required');
      const d=await bodyJSON(req);if(d.confirmCancelRenewal!==true)throw error(400,'Explicit cancellation confirmation required');
      const o=await byId(env.COMMERCE_DB,cancel[1]);if(!o||o.uid!==u.sub||o.billing_kind!=='annual_subscription')throw error(404,'Order not found');
      return json(await publicOrder(env,await cancelRenewal(env,o),{verifyURL:true}));
    }
    const match=path.match(/^\/orders\/([0-9a-f-]{36})$/);
    if((match||path==='/orders')&&req.method==='GET'){
      const u=await identity(req);if(!u?.sub||u.email_verified!==true)throw error(401,'Verified email sign-in required');
      if(!env.COMMERCE_DB)throw error(503,'Order service unavailable');
      if(!match){
       const r=await env.COMMERCE_DB.prepare("SELECT * FROM merchant_orders WHERE uid=? AND sku='publish' AND billing_kind='annual_subscription' ORDER BY created_at DESC LIMIT 20").bind(u.sub).all();
       return json({orders:await Promise.all((r.results||[]).map(o=>publicOrder(env,o)))});
      }
      let o=await byId(env.COMMERCE_DB,match[1]);if(!o||o.uid!==u.sub||o.sku!=='publish'||o.billing_kind!=='annual_subscription')throw error(404,'Order not found');
      try{o=await reconcile(env,o);}catch(e){if(e.status===409)throw e;/* preserve pending state on provider outage */}
      return json(await publicOrder(env,o,{verifyURL:true}));
    }
    return json({error:'Not found'},404);
 }catch(e){return json({error:e.status?e.message:'Service unavailable'},e.status||503);}}
 };
}
export default makeWorker();
