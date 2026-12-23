const OWNER_UID='hDbzbNTC7pOuU2UFCjFksopbgaG3';
export const TERMS_VERSION='2026-12-23-custom-v1';
export const TERMS_TEXT='Bespoke website design estimate: 750 SEK per page. This is a private request for a separate quote, not an order, domain registration, hosting promise or payment. Domain availability, ownership, annual renewal and hosting terms require separate agreement. Self-service Studio pages use different terms. Request data may be retained up to 90 days or removed sooner.';
const enc=new TextEncoder();
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status,message)=>Object.assign(Error(message),{status});
const bounded=(value,max,label,required=false)=>{
 if(typeof value!=='string')throw fail(400,label+' must be text.');
 const clean=value.trim();if((required&&!clean)||enc.encode(clean).length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(clean))throw fail(400,'Invalid '+label+'.');
 return clean;
};
const preference=(value,choices,label)=>{if(!choices.includes(value))throw fail(400,'Invalid '+label+'.');return value};
export function customReady(env){return env.CUSTOM_SITES_ENABLED==='true'&&typeof env.COMMERCE_DB?.prepare==='function'&&/^https:\/\/[a-z0-9.-]+$/.test(env.COMMERCE_ORIGIN||'')&&!env.COMMERCE_ORIGIN.endsWith('.github.io')}
export function cleanRequest(body){
 const keys=['businessName','pages','domainPreference','desiredDomain','hostingPreference','brief','contactEmail','contactConsent','acceptedTermsVersion'];
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!keys.includes(k)))throw fail(400,'Unexpected request fields.');
 if(!Number.isInteger(body.pages)||body.pages<1||body.pages>100)throw fail(400,'Choose 1–100 pages.');
 if(body.acceptedTermsVersion!==TERMS_VERSION)throw fail(400,'Accept the current request terms.');
 if(typeof body.contactConsent!=='boolean')throw fail(400,'Choose whether you consent to contact.');
 const domainPreference=preference(body.domainPreference,['.com','.org','other','none'],'domain preference');
 const desiredDomain=bounded(body.desiredDomain??'',100,'desired domain').toLowerCase();
 if(desiredDomain&&(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(desiredDomain)||domainPreference==='none'||(domainPreference!== 'other'&&!desiredDomain.endsWith(domainPreference))))throw fail(400,'Enter a valid desired domain matching your preference. Availability is not checked.');
 const email=bounded(body.contactEmail??'',254,'business email');
 if(email&&(!body.contactConsent||!/^[-.!#$%&'*+/=?^_`{|}~a-z0-9]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email)))throw fail(400,'Contact email requires valid address and explicit consent.');
 if(body.contactConsent&&!email)throw fail(400,'Enter an email address if you allow contact.');
 return {businessName:bounded(body.businessName,120,'business name',true),pages:body.pages,domainPreference,desiredDomain,hostingPreference:preference(body.hostingPreference,['quote','own','undecided'],'hosting choice'),brief:bounded(body.brief,2400,'brief',true),contactEmail:body.contactConsent?email:'',contactConsent:body.contactConsent,acceptedTermsVersion:TERMS_VERSION};
}
async function boundedJSON(req){
 if(Number(req.headers.get('Content-Length'))>8192)throw fail(413,'Request too large.');
 const reader=req.body?.getReader();if(!reader)throw fail(400,'Missing request body.');
 let total=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>8192){await reader.cancel();throw fail(413,'Request too large.');}chunks.push(value)}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{throw fail(400,'Invalid JSON.')};
}
const fields='id,business_name,pages,domain_preference,desired_domain,hosting_preference,brief,contact_email,contact_consent,status,created_at,updated_at';
function publicRecord(r){return {id:r.id,businessName:r.business_name,pages:r.pages,estimateSEK:r.pages*750,domainPreference:r.domain_preference,desiredDomain:r.desired_domain,hostingPreference:r.hosting_preference,brief:r.brief,contactEmail:r.contact_email,contactConsent:r.contact_consent===1,status:r.status,createdAt:r.created_at,updatedAt:r.updated_at}}
export async function handleCustomSites(req,env,{verifyFirebaseIdToken,now=()=>Math.floor(Date.now()/1000)}={}){
 try{
  const url=new URL(req.url),path=url.pathname;
  if(path==='/custom-sites/status'&&req.method==='GET')return json({ready:customReady(env),termsVersion:TERMS_VERSION,termsText:TERMS_TEXT,pricePerPageSEK:750});
  if(!customReady(env))throw fail(503,'Private quote requests unavailable.');
  if(url.origin!==env.COMMERCE_ORIGIN||(['POST','PATCH'].includes(req.method)&&req.headers.get('Origin')!==env.COMMERCE_ORIGIN))throw fail(403,'Origin not allowed.');
  const auth=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/);
  let identity;try{identity=auth&&await verifyFirebaseIdToken(auth[1])}catch{throw fail(401,'Sign in required.')}
  if(!identity?.sub||identity.email_verified!==true)throw fail(401,'Verified account required.');
  const owner=identity.sub===OWNER_UID;
  const db=env.COMMERCE_DB,time=now(),day=Math.floor(time/86400)*86400,cutoff=time-90*86400;
  if(path==='/custom-sites/request'&&req.method==='POST'){
   const data=cleanRequest(await boundedJSON(req)),id=crypto.randomUUID();
   // Atomic per-user and global daily request caps, calculated inside the INSERT write.
   const result=await db.prepare(`INSERT INTO fj_custom_site_requests(id,uid,business_name,pages,domain_preference,desired_domain,hosting_preference,brief,contact_email,contact_consent,terms_version,status,created_at,updated_at)
SELECT ?,?,?,?,?,?,?,?,?,?,?, 'new',?,? WHERE
(SELECT count(*) FROM fj_custom_site_requests WHERE uid=? AND created_at>=?)<2
AND (SELECT count(*) FROM fj_custom_site_requests WHERE created_at>=?)<30`).bind(id,identity.sub,data.businessName,data.pages,data.domainPreference,data.desiredDomain,data.hostingPreference,data.brief,data.contactEmail,data.contactConsent?1:0,TERMS_VERSION,time,time,identity.sub,day,day).run();
   if(result.success!==true||result.meta?.changes!==1)throw fail(429,'Request limit reached. Try another day.');
   return json({id,status:'new',estimateSEK:data.pages*750,message:'Private quote request received. No charge or order has been made.'},201);
  }
  if(path==='/custom-sites/requests'&&req.method==='GET'){
   let result;
   if(url.searchParams.get('scope')==='owner'){
    if(!owner)throw fail(403,'Owner access only.');
    result=await db.prepare('SELECT '+fields+' FROM fj_custom_site_requests WHERE created_at>=? ORDER BY created_at DESC LIMIT 100').bind(cutoff).all();
   }else result=await db.prepare('SELECT '+fields+' FROM fj_custom_site_requests WHERE uid=? AND created_at>=? ORDER BY created_at DESC LIMIT 100').bind(identity.sub,cutoff).all();
   return json({owner,requests:(result.results||[]).map(publicRecord)});
  }
  const match=path.match(/^\/custom-sites\/requests\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/);
  if(match&&req.method==='PATCH'){
   if(!owner)throw fail(403,'Owner access only.');
   const body=await boundedJSON(req);
   if(!body||Object.keys(body).length!==1)throw fail(400,'Only status may be updated.');
   const status=preference(body.status,['new','reviewed','quoted','closed'],'status');
   const result=await db.prepare('UPDATE fj_custom_site_requests SET status=?,updated_at=? WHERE id=? AND created_at>=?').bind(status,time,match[1],cutoff).run();
   if(result.success!==true||result.meta?.changes!==1)throw fail(404,'Request not found.');
   return json({id:match[1],status});
  }
  return json({error:'Not found'},404);
 }catch(e){return json({error:e.status?e.message:'Private quote service unavailable.'},e.status||503)}
}
// Call from the existing scheduled retention maintenance once per day; no user records beyond 90 days.
export async function purgeExpiredCustomSites(env,now=Math.floor(Date.now()/1000)){
 if(!env.COMMERCE_DB)return;await env.COMMERCE_DB.prepare('DELETE FROM fj_custom_site_requests WHERE created_at<?').bind(now-90*86400).run();
}
