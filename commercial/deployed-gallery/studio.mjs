import {messageLinkFor} from './site-message-links.mjs';
import {cleanCalendarEvent,cleanUtilities,validUtilities,publicLocation} from "./asset-overrides/studio/site-utilities.mjs";
import {render,botLabel,validSlug,assistantName,studioImage} from './asset-overrides/studio/hosted-view.mjs';
export {render};
const fail=(status,message)=>Object.assign(new Error(message),{status});
const enc=new TextEncoder();
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const origin=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!/(^|\.)github\.io\.?$/i.test(u.hostname)}catch{return false}};
const caps={industry:80,language:8,theme:16,name:80,tagline:160,description:500,contact:254,phone:32,whatsapp:32,location:160,hours:160,currency:12,action:32};
const actions=['','Request a booking','Ask about an order','Request a quote','RSVP'];
const clean=(value,n)=>{if(typeof value!=='string'||value.length>n||/[\u0000-\u0008\u000e-\u001f]/.test(value))throw fail(400,'Invalid project field');return value.trim()};
const freeSite=(s,e)=>activeSite(s,e)&&(s.free_slot===1||ownerGrant(s));
export async function publicBot(e,slug){
 if(!studioReady(e)||!validSlug(slug))return null;
 const s=await bySlug(e.COMMERCE_DB,slug);
 if(!visibleSite(s,e))return null;
 const p=JSON.parse(s.project);
 if(!assistantName(p))return null;
 // Do not expose a configured project if its public URL is unavailable or mismatched.
 try{if((await verifyPublication(s,e)).status!==200)return null;}catch{return null;}
 // Re-read after the asynchronous public probe: a concurrent hide/suspension cannot expose facts.
 const latest=await bySlug(e.COMMERCE_DB,slug);
 if(!visibleSite(latest,e)||latest.id!==s.id)return null;
 return publicFacts(JSON.parse(latest.project));
}
export function publicFacts(p){
 // Whitelist only text already visible in the rendered page. No identity or order metadata.
 const calendar=cleanCalendarEvent(p.calendarEvent);
 const facts=[['About',[p.name,p.tagline,p.description].filter(Boolean).join(' · ')],
  ['Hours',p.hours],...(calendar?[['Event',calendar.title+' · '+calendar.date+(calendar.allDay?'':' '+calendar.time+' '+calendar.timeZone)]]:[]),['Location',p.location],['Contact',[p.contact,p.phone,p.whatsapp].filter(Boolean).join(' · ')],
  ...p.blocks.map(b=>[b.title,[b.body,b.price,b.price&&p.currency].filter(Boolean).join(' · ')])];
 return {name:assistantName(p),site:p.name,facts:facts.filter(([k,v])=>k&&v)};
}
async function editBot(db,e,user,data){
 if(!validSlug(data.slug)||!(data.botName===''||botLabel(data.botName))||data.confirm!==true)throw fail(400,'Review the assistant name and confirm');
 const s=await bySlug(db,data.slug);
 if(!s||s.uid!==user.sub||!activeSite(s,e))throw fail(404,'Published page not found');
 const p=JSON.parse(s.project);
 const name=data.botName||'Site Assistant';if(assistantName(p)===name)return json({status:'unchanged'});
 if(p.botChangedAt>nowSec()-60)throw fail(429,'Wait a minute before changing this setting again');
 p.botChangedAt=nowSec();
 p.botName=name;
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
  if(Object.keys(p).some(x=>!Object.hasOwn(caps,x)&&!['version','blocks','botName','photo','logo','utilities','calendarEvent'].includes(x)))throw fail(400,'Unsupported project field');
  const result={version:1};for(const [k,n] of Object.entries(caps))result[k]=clean(p[k]??'',n);
  if(!result.name||!actions.includes(result.action))throw fail(400,'Missing name or invalid action');
  if(!['orbit','linen','forest','signal','neon','obsidian','lunar','ember'].includes(result.theme))throw fail(400,'Unsupported theme');
  if(!['en','am','ar','fr','sw','sv','so','om','ti'].includes(result.language))throw fail(400,'Unsupported locale');
  result.blocks=p.blocks.map(b=>{if(!b||Object.keys(b).some(k=>!['title','body','price'].includes(k)))throw fail(400,'Invalid section');return {title:clean(b.title??'',100),body:clean(b.body??'',1500),price:clean(b.price??'',40)}});
  if(Object.hasOwn(p,'botName')){
   if(!botLabel(p.botName))throw fail(400,'Choose a short assistant name without links or official titles');
   result.botName=p.botName;
  }
  if(Object.hasOwn(p,'utilities')){
   if(!validUtilities(p.utilities))throw fail(400,'Invalid public website tools');
   const options=cleanUtilities(p.utilities);if(Object.keys(options).length)result.utilities=options;
  }
  if(Object.hasOwn(p,'calendarEvent')){const event=cleanCalendarEvent(p.calendarEvent);if(!event)throw fail(400,'Invalid public calendar event');result.calendarEvent=event;}
  // The renderer constructs contact actions only from validated fields. Never accept user URLs.
  if(/https?:\/\/|www\.|javascript:|data:text\/html/i.test(JSON.stringify(result)))throw fail(400,'External links or executable content are not supported');
  for(const kind of ['photo','logo'])if(Object.hasOwn(p,kind)&&p[kind]!==''){
   const safe=studioImage(p[kind],kind);
   if(!safe)throw fail(400,kind==='photo'?'Use a static JPEG, PNG or WebP photo, maximum 32 KiB and 1200 px.':'Use a static JPEG, PNG or WebP logo, maximum 8 KiB and 512 px.');
   result[kind]=safe;
  }
  if(enc.encode(JSON.stringify(result)).length>65536)throw fail(413,'Project exceeds publication limit');
  return result;
}
// Direct hosting retains a conservative screen in addition to the inert renderer/CSP.
 // This catches explicit credential/payment solicitation; it is not a moderation guarantee.
export function screenDirectProject(slug,project){
 const text=[slug,project.name,project.tagline,project.description,project.contact,project.phone,project.whatsapp,project.location,project.hours,...project.blocks.flatMap(b=>[b.title,b.body,b.price])].join(' ').normalize('NFKC');
 if(/[\u202a-\u202e\u2066-\u2069\ufeff]/u.test(text))throw fail(400,'Remove invisible or misleading direction-control characters');
 if(/<\/?(?:script|iframe|form|input|object|embed)\b|\b(?:javascript|vbscript):|\bdata\s*:\s*text\/html/i.test(text))throw fail(400,'Executable content or forms are not supported');
 if(/\b(?:send|enter|provide|share|submit|confirm|upload|verify|type)\b.{0,60}\b(?:passwords?|passcodes?|verification codes?|one[- ]time (?:codes?|passwords?)|card (?:number|details)|seed phrases?|recovery phrases?|private keys?|cvv|cvc|social security number)\b/i.test(text)||/\b(?:official|secure)\s+(?:FJ|Stripe|Firebase|Cloudflare)\s+(?:login|account|verification|support|payment)\b/i.test(text))throw fail(400,'Credential collection or impersonation is not supported');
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
export const verifiedOwner=(e,u)=>u?.email_verified===true&&u.sub===OWNER_UID&&e.MUSEUM_OWNER_UID===OWNER_UID;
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
export const visibleSite=(s,e)=>activeSite(s,e)&&s.owner_hidden_at==null;
function freeReady(e){
 return !!cutover(e)&&e.PUBLISH_TERMS_VERSION===FREE_VERSION&&e.PUBLISH_TERMS_TEXT===FREE_TERMS;
}
const getSite=(db,id)=>db.prepare('SELECT * FROM studio_sites WHERE id=?').bind(id).first();
const bySlug=(db,slug)=>db.prepare('SELECT * FROM studio_sites WHERE slug=?').bind(slug).first();
const countFree=(db,uid)=>db.prepare('SELECT id,slug,free_slot,state,published_at,hosting_expires_at,terms_version,owner_hidden_at FROM studio_sites WHERE uid=? AND free_slot=1').bind(uid).first();
const REVIEW_LIFE=7*86400;
const reviewInfo=(db,uid)=>db.prepare("SELECT id,slug,state FROM studio_free_reviews WHERE uid=? AND created>?").bind(uid,nowSec()-REVIEW_LIFE).first();
export async function expireReviews(e){
 if(e.COMMERCE_DB&&e.STUDIO_ENABLED==='true')await e.COMMERCE_DB.prepare("DELETE FROM studio_free_reviews WHERE created<=?").bind(nowSec()-REVIEW_LIFE).run();
}
const changed=r=>Number(r.meta?.changes??r.changes)===1;
async function reviewRoute(req,e,user,data){
 const db=e.COMMERCE_DB,uid=user.sub,owner=verifiedOwner(e,user),now=nowSec(),cutoff=now-REVIEW_LIFE;
 if(e.PUBLICATION_ENABLED!=='true'&&['approve','request'].includes(data?.operation))throw fail(503,'Public hosting unavailable');
 if(req.method==='GET'){
  if(!owner)throw fail(403,'Owner only');
  const id=new URL(req.url).searchParams.get('id');
  if(id){
   const row=await db.prepare("SELECT id,slug,project FROM studio_free_reviews WHERE id=? AND state='pending' AND created>?").bind(id,cutoff).first();
   if(!row)throw fail(404,'Request unavailable');
   return json({...row,project:JSON.parse(row.project)});
  }
  const rows=await db.prepare("SELECT id,slug,created FROM studio_free_reviews WHERE state='pending' AND created>? ORDER BY created LIMIT 100").bind(cutoff).all();
  return json({requests:rows.results});
 }
 if(req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio');
 if(!data||data.confirm!==true)throw fail(400,'Confirm this request');
 if(data.operation==='request'){
  if(uid===OWNER_UID)throw fail(409,'Use owner publishing');
  if(!freeReady(e)||data.acceptedTermsVersion!==FREE_VERSION)throw fail(400,'Accept current hosting terms');
  const project=JSON.stringify(validate(data)),slug=data.slug;
  const existing=await countFree(db,uid);
  const found=await bySlug(db,slug);
  if(existing&&(existing.state!=='reserved'||existing.slug!==slug||found?.project!==project))throw fail(409,'A free page already exists');
  if(found&&(!existing||found.uid!==uid||found.free_slot!==1))throw fail(409,'Address unavailable');
  const prior=await db.prepare('SELECT id,slug,project,state,created FROM studio_free_reviews WHERE uid=?').bind(uid).first();
  if(prior?.created>cutoff&&prior.state==='pending'){
   if(prior.slug===slug&&prior.project===project)return json({status:'pending',id:prior.id});
   throw fail(409,'Withdraw your pending request first.');
  }
  if(prior?.created>now-60)throw fail(429,'Wait one minute between requests.');
  await expireReviews(e);
  const id=crypto.randomUUID();
  const r=await db.prepare(`INSERT INTO studio_free_reviews(uid,id,slug,project,terms,created,state)
    SELECT ?,?,?,?,?,?,'pending'
    WHERE ((SELECT COUNT(*) FROM studio_free_reviews)<100 OR EXISTS(SELECT 1 FROM studio_free_reviews WHERE uid=?))
    AND (?=1 OR ((SELECT COUNT(*) FROM studio_sites)<? AND (SELECT COUNT(*) FROM studio_sites WHERE uid=?)<20))
    AND NOT EXISTS(SELECT 1 FROM studio_sites WHERE uid=? AND free_slot=1 AND state<>'reserved')
    ON CONFLICT(uid) DO UPDATE SET id=excluded.id,slug=excluded.slug,project=excluded.project,terms=excluded.terms,created=excluded.created,state='pending'
    WHERE studio_free_reviews.state<>'pending' AND studio_free_reviews.created<=?`)
   .bind(uid,id,slug,project,FREE_VERSION,now,uid,existing?1:0,Number(e.STUDIO_MAX_SITES),uid,uid,now-60).run();
  if(!changed(r))throw fail(409,'Review or hosting capacity changed. Refresh Studio.');
  return json({status:'pending',id});
 }
 if(!/^[0-9a-f-]{36}$/.test(data.id))throw fail(400,'Invalid request');
 if(data.operation==='withdraw'||data.operation==='decline'){
  const withdraw=data.operation==='withdraw';
  if(!withdraw&&!owner)throw fail(403,'Owner only');
  const state=withdraw?'withdrawn':'declined';
  const r=await db.prepare(`UPDATE studio_free_reviews SET state=?,project=NULL
   WHERE id=? AND (uid=? OR ?=1) AND state='pending' AND created>?
   AND NOT EXISTS(SELECT 1 FROM studio_sites s WHERE s.uid=studio_free_reviews.uid AND s.slug=studio_free_reviews.slug AND s.free_slot=1 AND s.state<>'reserved')`)
   .bind(state,data.id,uid,withdraw?0:1,cutoff).run();
  if(!changed(r))throw fail(409,'Request changed. Refresh Studio.');
  return json({status:state});
 }
 if(!owner)throw fail(403,'Owner only');
 if(data.operation!=='approve')throw fail(400,'Invalid decision');
 if(!freeReady(e))throw fail(503,'Free hosting unavailable');
 const row=await db.prepare("SELECT uid,slug,project FROM studio_free_reviews WHERE id=? AND state='pending' AND terms=? AND created>?").bind(data.id,FREE_VERSION,cutoff).first();
 if(!row||row.uid===OWNER_UID)throw fail(404,'Request unavailable');
 if(JSON.stringify(validate({slug:row.slug,pageCount:1,project:JSON.parse(row.project)}))!==row.project)throw fail(409,'Review criteria changed');
 // Read only from the exact immutable request, never the owner's client-supplied project.
 // A concurrent withdrawal, decision or capacity change must win or lose atomically.
 const prev=await countFree(db,row.uid);
 const r=prev?await db.prepare(`UPDATE studio_sites SET state='published',published_at=?,terms_version=?
    WHERE id=? AND uid=? AND slug=? AND project=? AND state='reserved' AND free_slot=1 AND hosting_expires_at IS NULL
    AND EXISTS(SELECT 1 FROM studio_free_reviews WHERE id=? AND state='pending' AND created>?)`)
   .bind(now,FREE_VERSION,prev.id,row.uid,row.slug,row.project,data.id,cutoff).run():
   await db.prepare(`INSERT OR IGNORE INTO studio_sites(id,uid,slug,project,terms_version,free_slot,state,created_at,published_at)
    SELECT ?,r.uid,r.slug,r.project,r.terms,1,'published',?,? FROM studio_free_reviews r
    WHERE r.id=? AND r.state='pending' AND r.created>? AND r.terms=?
    AND (SELECT COUNT(*) FROM studio_sites)<? AND (SELECT COUNT(*) FROM studio_sites WHERE uid=r.uid)<20`)
   .bind(crypto.randomUUID(),now,now,data.id,cutoff,FREE_VERSION,Number(e.STUDIO_MAX_SITES)).run();
 if(!changed(r))throw fail(409,'Request, address or capacity changed. Refresh Studio.');
 await db.prepare('DELETE FROM studio_free_reviews WHERE id=?').bind(data.id).run();
 const site=await bySlug(db,row.slug);
 if(!activeSite(site,e)||site.uid!==row.uid)throw fail(409,'Publication unavailable');
 return verifyPublication(site,e);
}
const projectRevision=async project=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(project))),b=>b.toString(16).padStart(2,'0')).join('');
// Return only the public draft schema; never internal cooldown/revision fields or private notes.
function publicProject(s){
 const p=JSON.parse(s.project),out={version:p.version,blocks:p.blocks};
 for(const k of [...Object.keys(caps),'botName','photo','logo','utilities','calendarEvent'])if(Object.hasOwn(p,k))out[k]=p[k];
 return validate({slug:s.slug,pageCount:1,project:out});
}
const managementRow=(s,e)=>{
 const active=activeSite(s,e),hidden=s.owner_hidden_at!=null;
 return {slug:s.slug,name:JSON.parse(s.project).name,url:e.PUBLICATION_ORIGIN+'/s/'+s.slug,
  visibility:hidden?'hidden':'public',visibilityRevision:s.visibility_revision,
  canRestore:active&&hidden&&e.PUBLICATION_ENABLED==='true'&&studioReady(e),
  canUnpublish:!hidden&&Number.isSafeInteger(s.published_at)&&s.published_at>0,
  canEdit:active&&e.PUBLICATION_ENABLED==='true'&&studioReady(e),
  billing:ownerGrant(s)||s.uid===OWNER_UID&&s.terms_version===OWNER_VERSION?'owner':s.free_slot===1?'free':'annual',
  state:s.state==='suspended'?'suspended':active?'published':'expired',hostingExpiresAt:s.hosting_expires_at??null};
};
export async function manageSites(req,e,user,readJSON){
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Verified email sign-in required');
 if(!e.COMMERCE_DB||!origin(e.PUBLICATION_ORIGIN))throw fail(503,'Site management unavailable');
 const db=e.COMMERCE_DB;
 if(req.method==='GET'){
  const r=await db.prepare("SELECT * FROM studio_sites WHERE uid=? AND state IN ('published','suspended') ORDER BY created_at DESC,slug LIMIT 20").bind(user.sub).all();
  return json({sites:r.results.map(s=>managementRow(s,e))});
 }
 if(req.method!=='POST')throw fail(404,'Not found');
 if(req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio');
 const data=await readJSON(req);
 if(!data||Object.keys(data).some(k=>!['slug','operation','confirm','visibilityRevision'].includes(k))||!validSlug(data.slug)||!['restore','unpublish'].includes(data.operation)||data.confirm!==true||!Number.isSafeInteger(data.visibilityRevision)||data.visibilityRevision<0)throw fail(400,'Confirm visibility change for a current page');
 const s=await bySlug(db,data.slug);
 if(!s||s.uid!==user.sub||!['published','suspended'].includes(s.state))throw fail(404,'Published page not found');
 const hide=data.operation==='unpublish',hidden=s.owner_hidden_at!=null;
 // Suspended/expired pages must not be made public. Billing and reserve state are untouched.
 if(!hide&&!activeSite(s,e))throw fail(409,'Hosting is expired or suspended');
 if(!Number.isSafeInteger(s.published_at)||s.published_at<=0)throw fail(409,'Page has never been published');
 if(!hide&&(!studioReady(e)||e.PUBLICATION_ENABLED!=='true'))throw fail(503,'Public hosting unavailable');
 if(hide===hidden)return json({site:managementRow(s,e)});
 if(data.visibilityRevision!==s.visibility_revision)throw fail(409,'Page visibility changed. Refresh and try again.');
 // Compare-and-swap all entitlement fields. Renewal, moderation and another tab cannot
 // restore a different snapshot; stale opposite operations require refresh.
 const r=await db.prepare("UPDATE studio_sites SET owner_hidden_at=?,visibility_revision=visibility_revision+1 WHERE id=? AND uid=? AND state=? AND visibility_revision=? AND owner_hidden_at IS ? AND free_slot=? AND terms_version=? AND published_at=? AND hosting_expires_at IS ?")
  .bind(hide?nowSec():null,s.id,user.sub,s.state,s.visibility_revision,s.owner_hidden_at,s.free_slot,s.terms_version,s.published_at,s.hosting_expires_at).run();
 const current=await bySlug(db,s.slug);
 if(!current||current.uid!==user.sub)throw fail(404,'Published page not found');
 if(!hide&&!activeSite(current,e))throw fail(409,'Hosting is expired or suspended');
 if(!changed(r)&&(current.owner_hidden_at!=null)!==hide)throw fail(409,'Page changed. Refresh and try again.');
 if((current.owner_hidden_at!=null)!==hide)throw fail(409,'Page visibility changed. Refresh and try again.');
 return json({site:managementRow(current,e)});
}
export async function manageSiteProject(req,e,user,readJSON,slug){
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Verified email sign-in required');
 if(!e.COMMERCE_DB||!origin(e.PUBLICATION_ORIGIN))throw fail(503,'Site management unavailable');
 if(!validSlug(slug)||slug.endsWith('-'))throw fail(404,'Published page not found');
 const db=e.COMMERCE_DB,s=await bySlug(db,slug);
 if(!s||s.uid!==user.sub||!['published','suspended'].includes(s.state)||!Number.isSafeInteger(s.published_at)||s.published_at<=0)throw fail(404,'Published page not found');
 const revision=await projectRevision(s.project),currentDraft=publicProject(s);
 if(req.method==='GET')return json({site:managementRow(s,e),project:currentDraft,projectRevision:revision,assistantEnabled:!!assistantName(JSON.parse(s.project))});
 if(req.method!=='POST')throw fail(404,'Not found');
 if(req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio');
 if(!activeSite(s,e))throw fail(409,'Hosting is expired or suspended');
 if(!studioReady(e)||e.PUBLICATION_ENABLED!=='true')throw fail(503,'Public hosting unavailable');
 const data=await readJSON(req);
 if(!data||Object.keys(data).some(k=>!['operation','confirm','project','pageCount','projectRevision','visibilityRevision'].includes(k))||data.operation!=='update'||data.confirm!==true||data.pageCount!==1||typeof data.projectRevision!=='string'||!(/^[a-f0-9]{64}$/.test(data.projectRevision))||!Number.isSafeInteger(data.visibilityRevision)||data.visibilityRevision<0)throw fail(400,'Confirm an update to your current page');
 if(data.visibilityRevision!==s.visibility_revision)throw fail(409,'Page visibility changed. Reload the page before editing.');
 const draft=validate({slug,pageCount:1,project:data.project});
 const identical=JSON.stringify(draft)===JSON.stringify(currentDraft);
 let desired=s.project;
 if(!identical){
  if(data.projectRevision!==revision)throw fail(409,'Page changed. Reload the published version before editing.');
  screenDirectProject(slug,draft);
  // Preserve the assistant rename cooldown; editing other fields does not consume it.
  const prior=JSON.parse(s.project),renamed=assistantName(prior)!==assistantName({...draft,...Number.isSafeInteger(prior.botChangedAt)?{botChangedAt:prior.botChangedAt}:{}});
  if(renamed&&prior.botChangedAt>nowSec()-60)throw fail(429,'Wait a minute before changing the assistant name again');
  const stored={...draft,...renamed?{botChangedAt:nowSec()}:Number.isSafeInteger(prior.botChangedAt)?{botChangedAt:prior.botChangedAt}:{},_fjEditNonce:crypto.randomUUID()};
  desired=JSON.stringify(stored);
  if(enc.encode(desired).length>65536)throw fail(413,'Project exceeds publication limit');
  // Immutable entitlement, ID, slug, owner, dates and visibility. Compare exact old bytes
  // plus entitlement/visibility snapshot; server-only nonce prevents ABA stale edits.
  const r=await db.prepare("UPDATE studio_sites SET project=? WHERE id=? AND uid=? AND slug=? AND state='published' AND project=? AND visibility_revision=? AND owner_hidden_at IS ? AND free_slot=? AND terms_version=? AND published_at=? AND hosting_expires_at IS ?")
   .bind(desired,s.id,user.sub,slug,s.project,s.visibility_revision,s.owner_hidden_at,s.free_slot,s.terms_version,s.published_at,s.hosting_expires_at).run();
  if(!changed(r)){
   const concurrent=await bySlug(db,slug);
   if(!concurrent||concurrent.id!==s.id||concurrent.uid!==user.sub||!activeSite(concurrent,e)||concurrent.visibility_revision!==s.visibility_revision||JSON.stringify(publicProject(concurrent))!==JSON.stringify(draft))throw fail(409,'Page changed. Reload the published version before editing.');
   desired=concurrent.project; // exact same requested content was already committed by a retry.
  }
 }
 const saved=await bySlug(db,slug);
 if(!saved||saved.id!==s.id||saved.uid!==user.sub||!activeSite(saved,e)||saved.visibility_revision!==s.visibility_revision||saved.project!==desired)throw fail(409,'Page changed. Reload the published version before editing.');
 const rev=await projectRevision(saved.project),site=managementRow(saved,e);
 const assistantEnabled=!!assistantName(JSON.parse(saved.project));
 if(saved.owner_hidden_at!=null)return json({site,projectRevision:rev,assistantEnabled,status:'hidden'});
 const evidence=await verifyPublication(saved,e,rev);
 // A concurrent edit/hide must not report a different page as this saved revision.
 const latest=await bySlug(db,slug);
 if(!latest||latest.id!==saved.id||latest.uid!==user.sub||!visibleSite(latest,e)||latest.project!==saved.project||latest.visibility_revision!==saved.visibility_revision)throw fail(409,'Page changed. Reload the published version before editing.');
 const result=await evidence.json();
 return json({site,projectRevision:rev,assistantEnabled,...result},evidence.status);
}
export async function studioRoute(req,e,identity,{checkout,paidTerms,freshMerchantReady}){
 const path=new URL(req.url).pathname,db=e.COMMERCE_DB;
 if(path==='/studio/status'&&req.method==='GET'){
  const ready=studioReady(e);
  const verified=!!(identity?.sub&&identity.email_verified===true&&ready);
  const ownFree=verified?await countFree(db,identity.sub):null;
  const owner=verified&&verifiedOwner(e,identity);
  const assistantPages=verified?(await db.prepare("SELECT slug,uid,state,free_slot,terms_version,published_at,hosting_expires_at,owner_hidden_at FROM studio_sites WHERE uid=? AND state='published' LIMIT 20").bind(identity.sub).all()).results.filter(s=>visibleSite(s,e)).map(s=>s.slug):[];
  const firstPageFree=verified?(owner||!ownFree||ownFree.state==='reserved'):null;
  // Legacy pending requests remain visible separately; they do not block direct publishing.
  const requiresReview=false,review=null;
  const legacyReview=verified&&!owner?(await reviewInfo(db,identity.sub)??null):null;
  const paid=ownFree&&!firstPageFree&&identity.sub!==OWNER_UID?paidTerms(e):null;

  const usage=verified?await db.prepare('SELECT COUNT(*) AS n, (SELECT COUNT(*) FROM studio_sites WHERE uid=?) AS mine FROM studio_sites').bind(identity.sub).first():null;
  const capacityFull=verified&&!(firstPageFree&&ownFree?.state==='reserved')&&(usage.n>=Number(e.STUDIO_MAX_SITES)||usage.mine>=20);
  const checkoutReady=!!(ready&&e.PUBLICATION_ENABLED==='true'&&paid&&!capacityFull&&await freshMerchantReady(e));
  const configured=ready&&e.PUBLICATION_ENABLED==='true'&&((verified&&!firstPageFree)||freeReady(e));
  const selected=owner&&configured?{text:'Owner pages are free within capacity. '+FREE_TERMS,version:OWNER_VERSION}:
    ownFree&&!firstPageFree?paid:configured?{text:FREE_TERMS,version:FREE_VERSION}:null;
  const reason=!configured?'Hosting unavailable. You can still export your site.':
    capacityFull?'FJ hosting is full. Use the optional free hosting guide or try again later.':
    owner?'Free owner page. No renewal.':ownFree&&!firstPageFree&&!checkoutReady?'Additional-page checkout is unavailable. Your free page does not require renewal.':
    ownFree&&!firstPageFree?'Additional pages renew annually until cancelled.':'One eligible free page with no scheduled expiry or renewal. Capacity limits apply.';
  return json({publicationReady:configured,firstPageFree,requiresReview,review,legacyReview,assistantPages,ownerPublishing:owner,capacityFull,checkoutReady,
   publicationOrigin:ready?e.PUBLICATION_ORIGIN:null,termsText:selected?.text??null,termsVersion:selected?.version??null,
   freePageURL:visibleSite(ownFree,e)?e.PUBLICATION_ORIGIN+'/s/'+ownFree.slug:null,
   additionalPagePrice:{amount:1000,currency:'USD'},paidHostingDays:paid?365:null,paidBilling:paid?'annual_subscription':null,reason});
 }
 const reviews=path==='/studio/reviews';
 if((path!=='/studio/publish'&&!reviews)||(req.method!=='POST'&&!(reviews&&req.method==='GET')))return json({error:'Not found'},404);
 if(!studioReady(e))throw fail(503,'Live hosting not yet configured');
 if(!identity?.sub||identity.email_verified!==true)throw fail(401,'Verified email sign-in required');
 if(reviews&&req.method==='GET')return reviewRoute(req,e,identity);
 if(Number(req.headers.get('Content-Length'))>70000)throw fail(413,'Project too large');
 const reader=req.body?.getReader();let size=0;const chunks=[];if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>70000){await reader.cancel();throw fail(413,'Project too large')}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const raw=new TextDecoder().decode(bytes);let data;try{data=JSON.parse(raw)}catch{throw fail(400,'Invalid JSON')};
 if(reviews)return reviewRoute(req,e,identity,data);
 if(data?.operation==='assistant')return editBot(db,e,identity,data);
 if(e.PUBLICATION_ENABLED!=='true')throw fail(503,'Public hosting unavailable');
 if(req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio');
 const validated=validate(data),project=JSON.stringify(validated);
 let site=await bySlug(db,data.slug);
 if(site&&(site.uid!==identity.sub||site.project!==project))throw fail(409,'Slug unavailable or project changed');
 if(!site||site.state==='reserved')screenDirectProject(data.slug,validated);
 if(!site){
  const existingFree=await countFree(db,identity.sub),paid=paidTerms(e);
  const owner=verifiedOwner(e,identity);
  if(existingFree?.state==='reserved'&&!owner)throw fail(409,'Continue publishing your existing free page address');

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
 if(site.owner_hidden_at!=null)throw fail(409,'Page is unpublished. Restore it from My sites.');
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
  const owner=verifiedOwner(e,identity),version=owner?OWNER_VERSION:FREE_VERSION;
  if(site.uid===OWNER_UID&&!owner)throw fail(503,'Owner configuration unavailable');
  if(!freeReady(e)||data.acceptedTermsVersion!==version)throw fail(400,'Accept current free hosting terms');
  await db.prepare("UPDATE studio_sites SET state='published',published_at=?,terms_version=? WHERE id=? AND uid=? AND free_slot=? AND state='reserved' AND hosting_expires_at IS NULL")
   .bind(nowSec(),version,site.id,identity.sub,site.free_slot).run();
  site=await getSite(db,site.id);
 }
 if(!visibleSite(site,e))throw fail(409,'Publication is not active');
 const response=await verifyPublication(site,e);
 // The matching submitted request is fulfilled only after a real public readback.
 // A different previous request remains untouched; it cannot grant a second free page.
 if(response.status===200&&site.free_slot===1)try{await db.prepare("DELETE FROM studio_free_reviews WHERE uid=? AND slug=? AND project=? AND state='pending'").bind(identity.sub,site.slug,site.project).run();}catch{/* Public page verified; legacy cleanup can retry. */}
 return response;
}
async function verifyPublication(site,e,expectedRevision){
 const url=e.PUBLICATION_ORIGIN+'/s/'+site.slug;
 try{
 const probe=await e.PUBLICATION_PROBE.fetch(new Request('https://probe.internal/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,siteId:site.id,...expectedRevision?{projectRevision:expectedRevision}:{}})}));
 if(!probe.ok)return json({status:'publication_pending',reason:'Public URL has not been verified'},202);
 const evidence=await probe.json();
 if(evidence.url!==url||evidence.siteId!==site.id||evidence.verified!==true||expectedRevision&&evidence.projectRevision!==expectedRevision)return json({status:'publication_pending',reason:'Public URL verification failed'},202);
 return json({status:'published',url});
 }catch{return json({status:'publication_pending',reason:'Public URL has not been verified'},202);}
}
// Opt-in visitor tools use only an active, visible page and its exact verified first-party URL.
export async function hostedShare(e,slug){
 if(e.PUBLICATION_ENABLED!=='true'||!studioReady(e)||!validSlug(slug))return null;
 const site=await bySlug(e.COMMERCE_DB,slug);if(!visibleSite(site,e))return null;
 const enabled=p=>{const f=cleanUtilities(p.utilities);return f.sharePage===true||f.directions===true&&!!publicLocation(p.location)};
 let project;try{project=JSON.parse(site.project)}catch{return null;}
 if(!enabled(project))return null;
 if((await verifyPublication(site,e)).status!==200)return null;
 // Re-read after the readback so hidden/suspended pages or changed opt-ins cannot leak metadata.
 const latest=await bySlug(e.COMMERCE_DB,slug);if(!visibleSite(latest,e)||latest.id!==site.id)return null;
 try{project=JSON.parse(latest.project)}catch{return null;}
 if(!enabled(project))return null;
 const f=cleanUtilities(project.utilities);
 return {url:e.PUBLICATION_ORIGIN+'/s/'+slug,name:project.name,share:f.sharePage===true,location:f.directions===true?publicLocation(project.location):''};
}
export async function publicSite(req,e){
 if(e.PUBLICATION_ENABLED!=='true'||!e.COMMERCE_DB||!origin(e.PUBLICATION_ORIGIN)||new URL(req.url).origin!==e.PUBLICATION_ORIGIN)return new Response('Publication unavailable',{status:503});
 const u=new URL(req.url);const match=u.pathname.match(/^\/s\/([a-z0-9][a-z0-9-]{1,39})$/);
 if(!match||req.method!=='GET')return new Response('Not found',{status:404});
 const s=await bySlug(e.COMMERCE_DB,match[1]);if(!visibleSite(s,e))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return new Response(render(JSON.parse(s.project),s.slug,s.uid===OWNER_UID&&s.slug==='jimyasset',{messageUrl:await messageLinkFor(e.COMMERCE_DB,s.uid,s.slug,s.id)}),{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-FJ-Publication-ID':s.id,'X-FJ-Project-Revision':await projectRevision(s.project)}});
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

