import {publicShowcaseRoute} from './collectible-showcase.mjs';
import {collectibleDraftRoute} from './collectible-drafts.mjs';
import {siteMessageRoute,expireSiteMessages} from './site-messages.mjs';
import {verifyExternal,expireExternalVerification} from './external-verification.mjs';
import {siteShareRoute} from "./site-share.mjs";
import {frequencyBridge} from './frequency-bridge.mjs';
import {safeSignInNext} from './sign-in-next.mjs';
import {starterRoute,starterWebhook,reconcileStarterPending} from './starter.mjs';
import {checkoutEnv,configuredSeller} from './checkout-profile.mjs';
import {ownerContentRoute} from './owner-content.mjs';
import {museumRoute,museumReconcilePending,imageData} from './museum.mjs';
import {handleCustomSites,purgeExpiredCustomSites} from './custom-sites.mjs';
import {handleBot} from './bot.mjs';
import {oauthStatus,oauthRoute,callbackPage} from './oauth-hosts.mjs';
import {externalHost} from './external-hosts.mjs';
import {manageExportBot} from './export-bot.mjs';
import {expireReviews,studioReady,studioRoute,publicSite,manageSites,manageSiteProject} from './studio.mjs';
import {verifyFirebaseIdToken} from './auth.mjs';
import {ready,paidTerms,freshMerchantReady,gateway,checkout,byId,reconcile,publicOrder,reconcilePending,cancelRenewal} from './merchant.mjs';
const catalog = Object.freeze({website:{sku:'website',name:'FJ additional web pages',currency:'sek',unitAmount:75000,firstPageFree:false,maxPages:100},publish:{sku:'publish',name:'FJ self-service standalone additional page',currency:'usd',unitAmount:1000,billing:'annual_subscription',autoRenew:true,hostingTermsRequired:true}});
const error=(status,message)=>Object.assign(new Error(message),{status});
export function quote(body){
 if(body?.sku==='publish'){if(body.pages!==undefined&&body.pages!==1)throw error(400,'One site per self-service purchase');return {sku:'publish',pages:1,billablePages:1,subtotal:1000,currency:'usd',billing:'annual_subscription',autoRenew:true,scope:'one self-service additional site; annual recurring hosting subject to agreed terms'};}
 if(!body||body.sku!=='website'||!Number.isSafeInteger(body.pages)||body.pages<1||body.pages>100)throw error(400,'Unknown service or invalid page count');
 return {sku:'website',pages:body.pages,billablePages:body.pages,subtotal:body.pages*75000,currency:'sek'};
}
export {ready};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function bodyJSON(req,limit=32768){
 if(Number(req.headers.get('content-length'))>limit)throw error(413,'Request too large');
 const reader=req.body?.getReader();if(!reader)throw error(400,'Invalid JSON');
 let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw error(413,'Request too large');}chunks.push(value);}
 const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));}catch{throw error(400,'Invalid JSON');}
}
export function makeWorker({authenticate=verifyFirebaseIdToken}={}){
 async function identity(req){const bearer=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/);return bearer&&await authenticate(bearer[1]);}
 return {
 async scheduled(controller,env){try{await reconcilePending(env);await museumReconcilePending(env);await purgeExpiredCustomSites(env);await expireReviews(env);}finally{try{await reconcileStarterPending(env);}catch{}try{await expireExternalVerification(env);}catch{}try{await expireSiteMessages(env);}catch{}}},
 async fetch(req,env){try{
    const url=new URL(req.url),path=url.pathname;
    if(env.PUBLICATION_ORIGIN&&url.origin===env.PUBLICATION_ORIGIN)return await publicSite(req,env);
    if(env.COMMERCE_ORIGIN&&url.origin!==env.COMMERCE_ORIGIN)throw error(403,'Host not allowed');
    // Only the two AI endpoints run their own narrowly scoped Help CORS policy.
    if(path==='/bot/status'||path==='/bot/ask')return await handleBot(req,env,{verifyFirebaseIdToken:authenticate});
    const origin=req.headers.get('Origin');
    // Public, read-only editorial metadata for the exact FJ Pages origin. Never forwards credentials.
    if(origin==='https://faissalness.github.io'&&req.method==='GET'&&!req.headers.has('Authorization')&&/^\/owner-content\/(?:public|image)\/site\/[a-z-]+$/.test(path)){const response=await ownerContentRoute(req,env,null,imageData),headers=new Headers(response.headers);headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin');return new Response(response.body,{status:response.status,headers});}
    if(origin&&origin!==env.COMMERCE_ORIGIN)throw error(403,'Origin not allowed');
    if(path==='/site-share'||path==='/site-share/')return await siteShareRoute(req,env);
    if(path.startsWith('/api/'))return await frequencyBridge(req,env);
    if(path.startsWith('/owner-content/'))return await ownerContentRoute(req,env,await identity(req),imageData);
    if(path==='/starter/webhook')return await starterWebhook(req,env);
    if(['/starter/status','/starter/checkout','/starter/order','/starter/download','/starter/ledger'].includes(path))return await starterRoute(req,env,await identity(req));
    // VIP default payment Worker is still legacy-Origin restricted; do not forge Origin.
    if(['/vip-09','/vip-09/','/vip-09/index.html'].includes(path)&&['GET','HEAD'].includes(req.method)){
      if(env.VIP_CANONICAL_READY!=='true')return Response.redirect('https://faissalness.github.io/vip-09/'+url.search,302);
      if(!env.ASSETS?.fetch)throw error(503,'Site assets unavailable');
      const asset=await env.ASSETS.fetch(req),headers=new Headers(asset.headers);
      headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');
      return new Response(asset.body,{status:asset.status,headers});
    }
    // Home is the real public index. Old buyer links /?next= remain valid.
    if((path==='/'||path==='/index.html')&&['GET','HEAD'].includes(req.method)){
      if(url.searchParams.has('next')){
        const values=url.searchParams.getAll('next');
        const candidate=values.length===1?values[0]:'';
        const target=new URL('/sign-in/',env.COMMERCE_ORIGIN);
        target.searchParams.set('next',safeSignInNext(candidate));
        return Response.redirect(target.href,302);
      }
      if(!env.ASSETS?.fetch)throw error(503,'Site assets unavailable');
      const asset=await env.ASSETS.fetch(req),headers=new Headers(asset.headers);
      headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
      return new Response(asset.body,{status:asset.status,headers});
    }
    if(path==='/custom'||path==='/custom/')return Response.redirect(env.COMMERCE_ORIGIN+'/custom-sites/',302);
    if(path==='/museum/exhibit-image/showcase'||path.startsWith('/museum/exhibit-image/showcase/'))return await publicShowcaseRoute(req,env,imageData);
    if(path==='/museum/owner/collectibles'||path.startsWith('/museum/owner/collectibles/'))return await collectibleDraftRoute(req,env,await identity(req),bodyJSON);
    if(path==='/museum/spaces'||path==='/museum/exhibits'||path==='/museum/my-rentals'||path==='/museum/reserve'||path==='/museum/submission'||path==='/museum/checkout'||path==='/museum/withdraw'||path.startsWith('/museum/orders/')||path.startsWith('/museum/image/')||path.startsWith('/museum/exhibit-image/')||path.startsWith('/museum/owner/'))
      {const u=await identity(req); return await museumRoute(req,['/museum/spaces','/museum/reserve','/museum/checkout'].includes(path)?await checkoutEnv(env,u):env,u);}
    if(path==='/custom-sites/status'||path==='/custom-sites/request'||path==='/custom-sites/requests'||path.startsWith('/custom-sites/requests/'))
      return await handleCustomSites(req,env,{verifyFirebaseIdToken:authenticate});
    if(path==='/studio/messages'||path.startsWith('/studio/messages/'))return await siteMessageRoute(req,env,await identity(req),r=>bodyJSON(r,4096));
    if(path==='/studio/export-bot')return json(await manageExportBot(req,env,await identity(req),bodyJSON));
    if(path.startsWith('/studio/external/callback/'))return callbackPage(req);
    if(path.startsWith('/studio/external/oauth/'))return json(await oauthRoute(req,env,await identity(req),path==='/studio/external/oauth/drop/publish'?r=>bodyJSON(r,524288):/^\/studio\/external\/oauth\/(?:pages|netlify|github)\/(?:publish|resume)$/.test(path)||path==='/studio/external/oauth/drop/start'?r=>bodyJSON(r,98304):bodyJSON));
    if(path==='/studio/external/verify')return json(await verifyExternal(req,env,await identity(req),r=>bodyJSON(r,16384)));
    if(path==='/studio/external/status'){const user=await identity(req);return json({...await externalHost(req,env,user,bodyJSON),connections:oauthStatus(env,user)});}
    if(path.startsWith('/studio/external/'))return json(await externalHost(req,env,await identity(req),['/studio/external/pages/publish','/studio/external/boomurl/request','/studio/external/boomurl/publish'].includes(path)?r=>bodyJSON(r,98304):bodyJSON));
    if(path==='/studio/sites')return await manageSites(req,env,await identity(req),r=>bodyJSON(r,2048));
    const editSite=path.match(/^\/studio\/sites\/([a-z0-9][a-z0-9-]{1,39})$/);
    if(editSite)return await manageSiteProject(req,env,await identity(req),r=>bodyJSON(r,70000),editSite[1]);
    if(path.startsWith('/studio/')){const u=await identity(req); return await studioRoute(req,await checkoutEnv(env,u),u,{checkout,paidTerms,freshMerchantReady});}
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
    if(path==='/orders/profile-readiness'&&req.method==='GET'){
      const u=await identity(req);if(!u?.sub||u.email_verified!==true)throw error(401,'Verified email sign-in required');
      if(u.sub!=='hDbzbNTC7pOuU2UFCjFksopbgaG3'||env.MUSEUM_OWNER_UID!==u.sub)throw error(403,'Owner only');
      const p=await gateway(env,{op:'publicCheckoutProfile'});const [studio,museum]=await Promise.all([gateway(env,{op:'ready',sku:'studio_annual_page'}),gateway(env,{op:'ready',sku:'museum_slot_rental'})]);
      const ok=x=>x.accountReady===true&&x.livemode===true&&x.charges_enabled===true&&x.payouts_enabled===true&&x.details_submitted===true&&x.card_payments_active===true;
      return json({profileComplete:p.profileComplete===true,hasPublicName:p.hasPublicName===true,hasPublicAddress:p.hasPublicAddress===true,checkoutSellerConfigured:!!configuredSeller(env),studioMerchantReady:ok(studio),studioCheckoutAllowed:ok(studio)&&studio.checkoutAllowed===true,museumMerchantReady:ok(museum),museumCheckoutAllowed:ok(museum)&&museum.checkoutAllowed===true});
    }
    if(path==='/orders/ledger'&&req.method==='GET'){
      const u=await identity(req);if(!u?.sub||u.email_verified!==true)throw error(401,'Verified email sign-in required');
      if(u.sub!=='hDbzbNTC7pOuU2UFCjFksopbgaG3'||env.MUSEUM_OWNER_UID!==u.sub)throw error(403,'Owner only');
      const offset=Number(url.searchParams.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0||offset>100000)throw error(400,'Invalid page');
      const r=await env.COMMERCE_DB.prepare('SELECT * FROM merchant_receipts ORDER BY recorded_at,provider_ref LIMIT 200 OFFSET ?').bind(offset).all();
      return json({receipts:r.results||[],nextOffset:(r.results||[]).length===200?offset+200:null});
    }
    if(path==='/orders/review'&&req.method==='GET'){
      const u=await identity(req);if(!u?.sub||u.email_verified!==true)throw error(401,'Verified email sign-in required');
      if(u.sub!=='hDbzbNTC7pOuU2UFCjFksopbgaG3'||env.MUSEUM_OWNER_UID!==u.sub)throw error(403,'Owner only');
      const a=await env.COMMERCE_DB.prepare("SELECT id AS orderId, stripe_session AS checkoutSession, stripe_subscription AS subscriptionId, provider_status AS reason, last_checked_at AS checkedAt FROM merchant_orders WHERE billing_kind='annual_subscription' AND provider_status IN ('territory_review','refund_review','dispute_review') ORDER BY last_checked_at LIMIT 50").bind().all();
      const b=await env.COMMERCE_DB.prepare("SELECT order_id AS orderId, stripe_session AS checkoutSession, provider_status AS reason, last_checked_at AS checkedAt FROM museum_rentals WHERE status IN ('refund_review','dispute_review') ORDER BY last_checked_at LIMIT 50").bind().all();
      return json({studio:a.results||[],museum:b.results||[]});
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

