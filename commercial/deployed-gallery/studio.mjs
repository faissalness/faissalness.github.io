const fail=(status,message)=>Object.assign(new Error(message),{status});
const enc=new TextEncoder();
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const origin=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!/(^|\.)github\.io\.?$/i.test(u.hostname)}catch{return false}};
const caps={industry:80,language:8,theme:16,name:80,tagline:160,description:500,contact:254,phone:32,whatsapp:32,location:160,hours:160,currency:12,action:32};
const actions=['','Request a booking','Ask about an order','Request a quote','RSVP'];
const clean=(value,n)=>{if(typeof value!=='string'||value.length>n||/[\u0000-\u0008\u000e-\u001f]/.test(value))throw fail(400,'Invalid project field');return value.trim()};
const botLabel=s=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'-]{0,31}$/u.test(s)&&s.trim()===s&&!/\b(?:official|admin|support|verification|payment|password|login|stripe|cloudflare|firebase|FJ)\b/i.test(s);
const validSlug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-');
const freeSite=(s,e)=>activeSite(s,e)&&(s.free_slot===1||ownerGrant(s));
export async function publicBot(e,slug){
 if(!studioReady(e)||!validSlug(slug))return null;
 const s=await bySlug(e.COMMERCE_DB,slug);
 if(!freeSite(s,e))return null;
 const p=JSON.parse(s.project);
 if(!botLabel(p.botName))return null;
 // Do not expose a configured project if its public URL is unavailable or mismatched.
 try{if((await verifyPublication(s,e)).status!==200)return null;}catch{return null;}
 // Whitelist only text already visible in the rendered page. No identity or order metadata.
 const facts=[['About',[p.name,p.tagline,p.description].filter(Boolean).join(' · ')],
  ['Hours',p.hours],['Location',p.location],['Contact',[p.contact,p.phone,p.whatsapp].filter(Boolean).join(' · ')],
  ...p.blocks.map(b=>[b.title,[b.body,b.price,b.price&&p.currency].filter(Boolean).join(' · ')])];
 return {name:p.botName,site:p.name,facts:facts.filter(([k,v])=>k&&v)};
}
async function editBot(db,e,user,data){
 if(!validSlug(data.slug)||!(data.botName===''||botLabel(data.botName))||data.confirm!==true)throw fail(400,'Review the assistant name and confirm');
 const s=await bySlug(db,data.slug);
 if(!s||s.uid!==user.sub||!freeSite(s,e))throw fail(404,'Published free page not found');
 const p=JSON.parse(s.project);
 if((p.botName||'')===data.botName)return json({status:'unchanged'});
 if(p.botChangedAt>nowSec()-60)throw fail(429,'Wait a minute before changing this setting again');
 p.botChangedAt=nowSec();
 if(data.botName)p.botName=data.botName;else delete p.botName;
 const project=JSON.stringify(p);
 if(enc.encode(project).length>65536)throw fail(413,'No room for assistant settings');
 const result=await db.prepare("UPDATE studio_sites SET project=? WHERE id=? AND uid=? AND state='published' AND project=?")
  .bind(project,s.id,user.sub,s.project).run();
 if(!result.meta?.changes)throw fail(409,'Page changed. Refresh and try again.');
 return json({status:'updated'});
}
export function validate(data){
  if(!data||data.pageCount!==1||typeof data.slug!=="string"||data.slug.endsWith("-")||!/^([a-z0-9][a-z0-9-]{1,39})$/.test(data.slug||''))throw fail(400,'Invalid slug or page count');
  const p=data.project;
  if(!p||p.version!==1||!Array.isArray(p.blocks)||p.blocks.length>40)throw fail(400,'Invalid project');
  if(Object.keys(p).some(x=>!Object.hasOwn(caps,x)&&!['version','blocks','botName'].includes(x)))throw fail(400,'Unsupported project field');
  const result={version:1};for(const [k,n] of Object.entries(caps))result[k]=clean(p[k]??'',n);
  if(!result.name||!actions.includes(result.action))throw fail(400,'Missing name or invalid action');
  if(!['orbit','linen','forest','signal','neon','obsidian','lunar','ember'].includes(result.theme))throw fail(400,'Unsupported theme');
  if(!['en','am','ar','fr','sw','sv','so','om','ti'].includes(result.language))throw fail(400,'Unsupported locale');
  result.blocks=p.blocks.map(b=>{if(!b||Object.keys(b).some(k=>!['title','body','price'].includes(k)))throw fail(400,'Invalid section');return {title:clean(b.title??'',100),body:clean(b.body??'',1500),price:clean(b.price??'',40)}});
  if(Object.hasOwn(p,'botName')){
   if(!botLabel(p.botName))throw fail(400,'Choose a short assistant name without links or official titles');
   result.botName=p.botName;
  }
  // No actionable destinations, credentials or form handlers. Content is always displayed as text.
  if(/https?:\/\/|www\.|javascript:|data:text\/html/i.test(JSON.stringify(result)))throw fail(400,'External links or executable content are not supported');
  if(enc.encode(JSON.stringify(result)).length>65536)throw fail(413,'Project exceeds publication limit');
  return result;
}
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function render(project,slug){
 const link=validSlug(slug)&&botLabel(project.botName)?'<p><a style="color:inherit" rel="noopener noreferrer" target="_blank" href="https://fj-studio-commerce.jimyass.workers.dev/bot/?site='+slug+'">Ask '+esc(project.botName)+' · FJ Bot</a></p>':'';
 const p=project;const palettes={orbit:['#101827','#b5deff'],linen:['#191614','#faefe3'],forest:['#102921','#c7f7d8'],signal:['#141414','#f7ef72'],neon:['#120d26','#f4bdff'],obsidian:['#121212','#e9e9ee'],lunar:['#061b30','#eff8ff'],ember:['#2d1512','#ffc9a9']};
 const [bg,fg]=palettes[p.theme]||palettes.orbit;
 return '<!doctype html><html lang="'+esc(p.language)+'"'+(p.language==='ar'?' dir="rtl"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.name)+'</title><style>body{background:'+bg+';color:'+fg+';max-width:780px;padding:24px;margin:auto;font:18px/1.6 system-ui}header{padding:10vh 0 3vh}h1{font-size:clamp(2rem,7vw,5rem);line-height:1.04}section{border-top:1px solid currentColor;padding:16px 0;white-space:pre-wrap;overflow-wrap:anywhere}footer{opacity:.7;font-size:13px}</style></head><body><header><p>'+esc(p.industry)+'</p><h1>'+esc(p.name)+'</h1><h2>'+esc(p.tagline)+'</h2><p>'+esc(p.description)+'</p></header><main>'+p.blocks.map(b=>'<section><h2>'+esc(b.title)+'</h2><p>'+esc(b.body)+'</p><strong>'+esc(b.price)+' '+esc(p.currency)+'</strong></section>').join('')+'<section><h2>Contact</h2><p>'+[p.contact,p.phone,p.whatsapp,p.location,p.hours].filter(Boolean).map(esc).join('<br>')+'</p></section></main>'+link+'<footer>User-generated website · No payment, login or account verification forms are hosted on this page.</footer></body></html>';
}
export function studioReady(e){
 return !!e.COMMERCE_DB&&e.STUDIO_ENABLED==='true'&&e.HOSTING_REVIEWED==='true'&&origin(e.COMMERCE_ORIGIN)&&origin(e.PUBLICATION_ORIGIN)&&e.COMMERCE_ORIGIN!==e.PUBLICATION_ORIGIN&&typeof e.PUBLICATION_PROBE?.fetch==='function'&&typeof e.PUBLISH_TERMS_TEXT==='string'&&e.PUBLISH_TERMS_TEXT.length>=30&&e.PUBLISH_TERMS_TEXT.length<=4000&&/^[a-zA-Z0-9._-]{1,64}$/.test(e.PUBLISH_TERMS_VERSION||'')&&Number.isSafeInteger(Number(e.STUDIO_MAX_SITES))&&Number(e.STUDIO_MAX_SITES)>0&&Number(e.STUDIO_MAX_SITES)<=1000;
}
// Shared with the public renderer. Only pages still public at the fixed rollout
// instant inherit the new policy. Never republish a lapsed legacy page silently.
export const FREE_VERSION='free-open-v2';
export const FREE_TERMS='One eligible static public page per verified FJ account. No scheduled expiry, required renewal or charge for that page. Hosting depends on capacity and continued provider operation. Use only lawful, authorized, accurate content. No sensitive data, credential requests, third-party links, harmful content or payment forms. Pages may be suspended for abuse or quota limits. Uptime is not guaranteed. Keep a local backup. Additional pages require separate agreement.';
// Same trusted account as the owner-only sales ledger. Never infer ownership from a request field.
const OWNER_UID='hDbzbNTC7pOuU2UFCjFksopbgaG3';
const OWNER_VERSION='owner-open-v2';
const ownerGrant=s=>s?.free_slot===0&&s.uid===OWNER_UID&&s.terms_version===OWNER_VERSION&&s.hosting_expires_at===null;
const verifiedOwner=(e,u)=>u?.email_verified===true&&u.sub===OWNER_UID&&e.MUSEUM_OWNER_UID===OWNER_UID;
const nowSec=()=>Math.floor(Date.now()/1000);
function cutover(e){
 const t=Number(e.FREE_PAGE_SINCE);
 return Number.isSafeInteger(t)&&t>=1704067200&&t<=nowSec()?t:null;
}
function activeSite(s,e){
 if(s?.state!=='published'||!Number.isSafeInteger(s.published_at)||s.published_at<=0||s.published_at>nowSec())return false;
 if(ownerGrant(s))return true;
 if(s.free_slot===0)return Number.isSafeInteger(s.hosting_expires_at)&&s.hosting_expires_at>nowSec();
 if(s.free_slot!==1||s.hosting_expires_at!=null)return false;
 if(s.terms_version===FREE_VERSION||(s.uid===OWNER_UID&&s.terms_version===OWNER_VERSION))return true;
 // Missing cutover keeps the former policy on legacy rows during rollback.
 return s.published_at+30*86400>(cutover(e)??nowSec());
}
function freeReady(e){
 return !!cutover(e)&&e.PUBLISH_TERMS_VERSION===FREE_VERSION&&e.PUBLISH_TERMS_TEXT===FREE_TERMS;
}
const getSite=(db,id)=>db.prepare('SELECT * FROM studio_sites WHERE id=?').bind(id).first();
const bySlug=(db,slug)=>db.prepare('SELECT * FROM studio_sites WHERE slug=?').bind(slug).first();
const countFree=(db,uid)=>db.prepare('SELECT id,slug,free_slot,state,published_at,hosting_expires_at,terms_version FROM studio_sites WHERE uid=? AND free_slot=1').bind(uid).first();
export async function studioRoute(req,e,identity,{checkout,paidTerms,freshMerchantReady}){
 const path=new URL(req.url).pathname,db=e.COMMERCE_DB;
 if(path==='/studio/status'&&req.method==='GET'){
  const ready=studioReady(e);
  const verified=!!(identity?.sub&&identity.email_verified===true&&ready);
  const ownFree=verified?await countFree(db,identity.sub):null;
  const owner=verified&&verifiedOwner(e,identity);
  const assistantPages=verified?(await db.prepare("SELECT slug,uid,state,free_slot,terms_version,published_at,hosting_expires_at FROM studio_sites WHERE uid=? AND state='published' LIMIT 20").bind(identity.sub).all()).results.filter(s=>freeSite(s,e)).map(s=>s.slug):[];
  const firstPageFree=verified?(!ownFree||owner):null;
  const paid=ownFree&&identity.sub!==OWNER_UID?paidTerms(e):null;
  const usage=verified?await db.prepare('SELECT COUNT(*) AS n, (SELECT COUNT(*) FROM studio_sites WHERE uid=?) AS mine FROM studio_sites').bind(identity.sub).first():null;
  const capacityFull=verified&&(usage.n>=Number(e.STUDIO_MAX_SITES)||usage.mine>=20);
  const checkoutReady=!!(ready&&paid&&!capacityFull&&await freshMerchantReady(e));
  const configured=ready&&((verified&&!firstPageFree)||freeReady(e));
  const selected=owner&&configured?{text:'Owner pages are free within capacity. '+FREE_TERMS,version:OWNER_VERSION}:
    ownFree?paid:configured?{text:FREE_TERMS,version:FREE_VERSION}:null;
  const reason=!configured?'Hosting unavailable. You can still export your site.':
    capacityFull?'FJ hosting is full. Use the optional free hosting guide or try again later.':
    owner?'Free owner page. No renewal.':ownFree&&!checkoutReady?'Additional-page checkout is unavailable. Your free page does not require renewal.':
    ownFree?'Additional pages renew annually until cancelled.':'One eligible free page with no scheduled expiry or renewal. Capacity limits apply.';
  return json({publicationReady:configured,firstPageFree,assistantPages,ownerPublishing:owner,capacityFull,checkoutReady,
   publicationOrigin:ready?e.PUBLICATION_ORIGIN:null,termsText:selected?.text??null,termsVersion:selected?.version??null,
   freePageURL:activeSite(ownFree,e)?e.PUBLICATION_ORIGIN+'/s/'+ownFree.slug:null,
   additionalPagePrice:{amount:1000,currency:'USD'},paidHostingDays:paid?365:null,paidBilling:paid?'annual_subscription':null,reason});
 }
 if(path!=='/studio/publish'||req.method!=='POST')return json({error:'Not found'},404);
 if(!studioReady(e))throw fail(503,'Live hosting not yet configured');
 if(!identity?.sub||identity.email_verified!==true)throw fail(401,'Verified email sign-in required');
 if(Number(req.headers.get('Content-Length'))>70000)throw fail(413,'Project too large');
 const reader=req.body?.getReader();let size=0;const chunks=[];if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>70000){await reader.cancel();throw fail(413,'Project too large')}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const raw=new TextDecoder().decode(bytes);let data;try{data=JSON.parse(raw)}catch{throw fail(400,'Invalid JSON')};
 if(data?.operation==='assistant')return editBot(db,e,identity,data);
 const project=JSON.stringify(validate(data));
 let site=await bySlug(db,data.slug);
 if(site&&(site.uid!==identity.sub||site.project!==project))throw fail(409,'Slug unavailable or project changed');
 if(!site){
  const existingFree=await countFree(db,identity.sub),paid=paidTerms(e);
  const owner=verifiedOwner(e,identity);
  if(existingFree&&!owner&&data.project.botName)throw fail(400,'Assistants are available on free pages only');
  if(identity.sub===OWNER_UID&&!owner)throw fail(503,'Owner configuration unavailable');
  if((owner||!existingFree)&&!freeReady(e))throw fail(503,'Free publishing terms are not ready');
  const chosen=owner?OWNER_VERSION:existingFree?paid?.version:FREE_VERSION;
  if(existingFree&&!owner&&(!paid||data.territoryConfirmed!==true||data.recurringConfirmed!==true||!await freshMerchantReady(e)))throw fail(503,'Paid additional page checkout is not ready');
  if(!chosen||data.acceptedTermsVersion!==chosen)throw fail(400,'Accept current hosting terms');
  const now=Math.floor(Date.now()/1000);
  // D1 executes individual write atomically; ensure total capacity and an owner cap in INSERT itself.
  await db.prepare(`INSERT OR IGNORE INTO studio_sites(id,uid,slug,project,terms_version,free_slot,created_at)
  SELECT ?,?,?,?,?,?,?
  WHERE (SELECT COUNT(*) FROM studio_sites)<? AND (SELECT COUNT(*) FROM studio_sites WHERE uid=?)<20`)
   .bind(crypto.randomUUID(),identity.sub,data.slug,project,chosen,existingFree?0:1,now,Number(e.STUDIO_MAX_SITES),identity.sub).run();
  site=await bySlug(db,data.slug);
  if(!site)throw fail(409,'Capacity or eligibility changed. Check availability or use the optional hosting guide.');
  if(site.uid!==identity.sub||site.project!==project||site.terms_version!==chosen||site.free_slot!==(existingFree?0:1))throw fail(409,'Capacity or slug unavailable; retry after checking eligibility');
 }
 if(site.state==='suspended')throw fail(409,'Site suspended');
 if(site.state==='published'&&!activeSite(site,e))throw fail(409,'Hosting term expired or unavailable');
 if(!site.free_slot&&!ownerGrant(site)){
  if(identity.sub===OWNER_UID&&site.state!=='published')throw fail(409,'Use Orders for an existing paid reservation');
  const paid=await db.prepare("SELECT id FROM merchant_orders WHERE uid=? AND site_ref=? AND sku='publish' AND status='paid' AND billing_kind='annual_subscription' AND paid_event LIKE 'stripe-invoice:%' AND capacity_ref IS NOT NULL").bind(identity.sub,site.id).first();
  if(!paid){
   if(identity.sub===OWNER_UID)throw fail(409,'Check the existing paid agreement in Orders');
   const paidTermsCurrent=paidTerms(e);
   if(!paidTermsCurrent||site.terms_version!==paidTermsCurrent.version||data.acceptedTermsVersion!==paidTermsCurrent.version||data.territoryConfirmed!==true||data.recurringConfirmed!==true)throw fail(503,'Paid publication not configured or terms not accepted');
   const orderReq=new Request(e.COMMERCE_ORIGIN+'/checkout',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':'studio-'+site.id},body:JSON.stringify({sku:'publish',siteId:site.id,acceptedTermsVersion:paidTermsCurrent.version,territoryConfirmed:true,recurringConfirmed:true})});
   const result=await checkout(orderReq,e,identity);if(!result.ok)return result;const o=await result.json();
   if(o.status!=='paid')return o.checkoutUrl?json({status:'checkout_required',checkoutUrl:o.checkoutUrl,orderId:o.id}):json({status:'publication_pending',orderId:o.id,reason:'Payment pending or expired; recover via Orders'},202);
  }
 }
 if(!site.free_slot&&!ownerGrant(site)){
  site=await getSite(db,site.id);if(site.state!=='published'||!site.hosting_expires_at)return json({status:'publication_pending',reason:'Payment reconciliation pending; check Orders'},202);}
 if((site.free_slot===1||ownerGrant(site))&&site.state==='reserved'){
  const version=verifiedOwner(e,identity)?OWNER_VERSION:FREE_VERSION;
  if(site.uid===OWNER_UID&&version!==OWNER_VERSION)throw fail(503,'Owner configuration unavailable');
  if(!freeReady(e)||data.acceptedTermsVersion!==version)throw fail(400,'Accept current free hosting terms');
  await db.prepare("UPDATE studio_sites SET state='published',published_at=?,terms_version=? WHERE id=? AND uid=? AND free_slot=? AND state='reserved' AND hosting_expires_at IS NULL")
   .bind(nowSec(),version,site.id,identity.sub,site.free_slot).run();
  site=await getSite(db,site.id);
 }
 if(!activeSite(site,e))throw fail(409,'Publication is not active');
 return verifyPublication(site,e);
}
async function verifyPublication(site,e){
 const url=e.PUBLICATION_ORIGIN+'/s/'+site.slug;
 const probe=await e.PUBLICATION_PROBE.fetch(new Request('https://probe.internal/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,siteId:site.id})}));
 if(!probe.ok)return json({status:'publication_pending',reason:'Public URL has not been verified'},202);
 const evidence=await probe.json();
 if(evidence.url!==url||evidence.siteId!==site.id||evidence.verified!==true)return json({status:'publication_pending',reason:'Public URL verification failed'},202);
 return json({status:'published',url});
}
export async function publicSite(req,e){
 if(e.PUBLICATION_ENABLED!=='true'||!e.COMMERCE_DB||!origin(e.PUBLICATION_ORIGIN)||new URL(req.url).origin!==e.PUBLICATION_ORIGIN)return new Response('Publication unavailable',{status:503});
 const u=new URL(req.url);const match=u.pathname.match(/^\/s\/([a-z0-9][a-z0-9-]{1,39})$/);
 if(!match||req.method!=='GET')return new Response('Not found',{status:404});
 const s=await bySlug(e.COMMERCE_DB,match[1]);if(!activeSite(s,e))return new Response('Not found',{status:404});
 return new Response(render(JSON.parse(s.project),freeSite(s,e)?s.slug:null),{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-FJ-Publication-ID':s.id}});
}
export async function reserveStudio(e,o){
 if(!studioReady(e))throw fail(503,'Hosting unavailable');
 const site=await getSite(e.COMMERCE_DB,o.site_ref);
 if(!site||site.uid!==o.uid||site.free_slot||ownerGrant(site)||site.terms_version!==o.terms_version||site.state==='suspended')throw fail(409,'Publication reservation not valid');
 // Capacity remains reserved in durable D1 until payment is reconciled, including expired sessions.
 const ref='studio-'+site.id;
 await e.COMMERCE_DB.prepare('UPDATE merchant_orders SET capacity_ref=? WHERE id=? AND (capacity_ref IS NULL OR capacity_ref=?)').bind(ref,o.id,ref).run();
 return e.COMMERCE_DB.prepare('SELECT * FROM merchant_orders WHERE id=?').bind(o.id).first();
}

