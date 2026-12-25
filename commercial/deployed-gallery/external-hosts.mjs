import {blake3} from './vendor/noble-hashes/blake3.js';
import {validate} from './studio.mjs';
import {renderExport,validEmail,internationalNumber} from './asset-overrides/studio/hosted-view.mjs';
import {publicFacts} from './studio.mjs';
import {findOwnedExportBot} from './export-bot.mjs';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const enc=new TextEncoder();
const slugOK=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-');
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const epoch=()=>Math.floor(Date.now()/1000);
const BASE='https://boomurl.com/api/v1';
const CF='https://api.cloudflare.com/client/v4';
export async function tagged(html){const marker=await digest(html);return {html:html.replace('</head>','<meta name="fj-publication" content="'+marker+'"></head>'),marker};}
export async function verifiedView(fetcher,url,marker){try{const r=await fetcher(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(7000)});if(!r.ok||!r.headers.get('Content-Type')?.toLowerCase().includes('text/html')||!r.body)return false;const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,all='';while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return false;}all+=decoder.decode(value,{stream:true});}all+=decoder.decode();return all.includes('name=\"fj-publication\" content=\"'+marker+'\"');}catch{return false;}}

async function provider(fetcher,path,method='GET',body,key){
 let r;try{r=await fetcher(BASE+path,{method,headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(key?{Authorization:'Bearer '+key}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(9000)})}catch{throw fail(503,'Hosting provider unavailable. Check your account before retrying.');}
 let json={};try{json=await r.json()}catch{}
 if(r.status===429)throw fail(429,'Provider rate limit reached. Try later.');
 return {status:r.status,ok:r.ok,json};
}
function siteURL(raw,slug){
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return null;
 if(u.hostname===slug+'.boomurl.me'&&u.pathname==='/')return u.href;
 if(u.hostname==='boomurl.me'&&(u.pathname==='/'+slug||u.pathname==='/'+slug+'/'))return u.href;
 }catch{}return null;
}
export async function pageHTML(db,user,data,provider){
 if(!slugOK(data.slug))throw fail(400,'Choose a 2–40 character address.');
 const p=validate({slug:data.slug,pageCount:1,project:data.project});
 let bot=false;
 if(typeof data.bot==='string'){
  const row=await findOwnedExportBot(db,user.sub,data.bot);
  if(!row||row.public_id!==data.bot||!row.snapshot||!(provider?row.site_key===provider+'-'+data.slug:row.site_key?.endsWith('-'+data.slug)))throw fail(409,'Update your site assistant first.');
  let snapshot;try{snapshot=JSON.parse(row.snapshot)}catch{throw fail(409,'Update your site assistant first.');}
  // Match the exact public facts, not private draft notes or the browser-supplied label.
  const factProject={...p,botName:snapshot.name,contact:validEmail(p.contact)?p.contact:'',phone:internationalNumber(p.phone)?'+'+internationalNumber(p.phone):'',whatsapp:internationalNumber(p.whatsapp)?'+'+internationalNumber(p.whatsapp):'',blocks:p.blocks.map(b=>({...b,title:b.title||'Info'}))};
  if(JSON.stringify(publicFacts(factProject))!==row.snapshot)throw fail(409,'Draft changed. Update your site assistant first.');
  bot={id:row.public_id,name:snapshot.name};
 }else throw fail(409,'Publish a site-specific assistant with this page first.');
 return renderExport(p,bot);
}
// Unique label only, never revoke a pre-existing key. Some provider metadata responses omit a key ID.
async function revoke(fetcher,key,label){
 try{const r=await provider(fetcher,'/keys','GET',undefined,key);if(!r.ok)return false;
 const list=Array.isArray(r.json)?r.json:r.json.keys;
 if(!Array.isArray(list))return false;
 const matches=list.filter(x=>x?.label===label&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x.id));
 if(matches.length!==1)return false;
 return (await provider(fetcher,'/keys/'+encodeURIComponent(matches[0].id),'DELETE',undefined,key)).ok;
 }catch{return false;}
}
export async function externalHost(req,e,user,readBody,fetcher=fetch){
 const path=new URL(req.url).pathname,db=e.COMMERCE_DB;
 const enabled=e.STUDIO_EXTERNAL_BOOMURL==='true'&&!!db,pages=e.STUDIO_EXTERNAL_PAGES==='true'&&!!db;
 if(path==='/studio/external/status'&&req.method==='GET')return {boomurl:enabled,pages,verified:!!user?.sub&&user.email_verified===true&&validEmail(user.email)};
 if(path==='/studio/external/pages/publish')return publishPages(req,e,user,readBody,fetcher,pages);
 if(!enabled)throw fail(503,'Direct BoomURL publishing is unavailable. Use the provider handoff.');
 if(!user?.sub||user.email_verified!==true||!validEmail(user.email))throw fail(401,'Sign in with a verified email.');
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio to publish.');
 const data=await readBody(req);
 if(!data||data.accepted!==true||data.pageCount!==1||!slugOK(data.slug)||Object.keys(data).some(k=>!['accepted','pageCount','slug','project','bot','challenge','code'].includes(k)))throw fail(400,'Review your public page and accept the provider terms.');
 const {html,marker}=await tagged(await pageHTML(db,user,data,'boomurl')),fingerprint=await digest(JSON.stringify([user.email,data.slug,html])),uid=user.sub,now=epoch(),day=Math.floor(now/86400);
 if(path==='/studio/external/boomurl/request'){
  if(data.code!==undefined||data.challenge!==undefined)throw fail(400,'Request a new code.');
  const nonce=crypto.randomUUID();
  const write=await db.prepare(`INSERT INTO studio_external_attempts(uid,day,requests,last_request,challenge,fingerprint,expires,attempts)
   SELECT ?,?,1,?,?,?,?,0 WHERE (SELECT COALESCE(SUM(requests),0) FROM studio_external_attempts WHERE day=?)<50
   ON CONFLICT(uid) DO UPDATE SET day=excluded.day,requests=CASE WHEN studio_external_attempts.day=excluded.day THEN studio_external_attempts.requests+1 ELSE 1 END,last_request=excluded.last_request,challenge=excluded.challenge,fingerprint=excluded.fingerprint,expires=excluded.expires,attempts=0
   WHERE studio_external_attempts.last_request<=? AND (studio_external_attempts.day<>excluded.day OR studio_external_attempts.requests<5)`)
   .bind(uid,day,now,nonce,fingerprint,now+600,day,now-120).run();
  if(!write.meta?.changes)throw fail(429,'Wait two minutes between codes. Daily limits also apply.');
  const r=await provider(fetcher,'/keys/request','POST',{email:user.email});
  if(!r.ok)throw fail(502,'Provider could not send a code. Try later.');
  return {status:'code_sent',challenge:nonce,expires:now+600};
 }
 if(path!=='/studio/external/boomurl/publish')throw fail(404,'Not found');
 if(typeof data.challenge!=='string'||!/^[a-f0-9-]{36}$/.test(data.challenge)||typeof data.code!=='string'||!/^[0-9]{6}$/.test(data.code))throw fail(400,'Enter the six-digit verification code.');
 // Atomically consume the challenge on every mint attempt; a failed/ambiguous provider response cannot replay.
 const consumed=await db.prepare('UPDATE studio_external_attempts SET attempts=1 WHERE uid=? AND challenge=? AND fingerprint=? AND expires>? AND attempts=0').bind(uid,data.challenge,fingerprint,now).run();
 if(!consumed.meta?.changes)throw fail(409,'Code expired, used, or draft changed. Request a new code.');
 const label='FJ-Studio-'+data.challenge;
 const minted=await provider(fetcher,'/keys','POST',{email:user.email,code:data.code,label});
 if(!minted.ok)throw fail(400,'Code rejected or expired. Request a new code.');
 const key=minted.json?.key;
 if(typeof key!=='string'||!/^boom_sk_[A-Za-z0-9_-]{12,256}$/.test(key))throw fail(502,'Provider returned an unexpected key response. Review keys in your BoomURL account.');
 let result,revoked=false,problem;
 try{
  const prior=await provider(fetcher,'/sites/'+data.slug,'GET',undefined,key);
  if(prior.ok&&prior.json?.exists!==false)throw fail(409,'Address already exists. Choose a new address to avoid overwriting a site.');
  if(!prior.ok&&prior.status!==404)throw fail(502,'Address availability could not be checked.');
  const r=await provider(fetcher,'/sites/'+data.slug,'PUT',{files:{'index.html':html}},key);
  if(r.status===409)throw fail(409,'Address taken. Choose a new address.');
  if(!r.ok)throw fail(502,'Provider did not confirm publication. Check your account before retrying.');
  const url=siteURL(r.json?.url,data.slug);
  if(!url)throw fail(502,'Provider returned an unexpected address. Check your account.');
  // Provider-confirmed canonical URL; confirm public GET before reporting live. Fixed host only, no redirects.
  result={status:await verifiedView(fetcher,url,marker)?'published':'provider_accepted',url};
 }catch(e){problem=e;}finally{revoked=await revoke(fetcher,key,label);}
 if(problem)throw fail(problem.status||503,problem.message+(revoked?'':' Review and revoke the temporary FJ-Studio key in BoomURL if it remains.'));
 return {...result,temporaryKeyRevoked:revoked};
}

export async function cf(fetcher,path,method,token,body){
 let r;try{r=await fetcher(CF+path,{method,headers:{Accept:'application/json',Authorization:'Bearer '+token,...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(7000)})}catch{throw fail(503,'Cloudflare unavailable. Check your dashboard before retrying.');}
 let data={};try{data=await r.json()}catch{}
 if(r.status===429)throw fail(429,'Cloudflare is rate limiting publishing. Try later.');
 return {status:r.status,ok:r.ok&&data.success===true,result:data.result};
}
function cfURL(subdomain,slug){if(typeof subdomain!=='string')return null;const lower=subdomain.toLowerCase();if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]\.pages\.dev$/.test(lower)&&!new RegExp('^'+slug+'\\.pages\\.dev$').test(lower))return null;if(lower!==slug+'.pages.dev'&&!lower.startsWith(slug+'-'))return null;return 'https://'+lower+'/';}
function encoded(bytes){let s='';for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.subarray(i,i+4096));return btoa(s);}
async function publishPages(req,e,user,readBody,fetcher,enabled){
 if(!enabled)throw fail(503,'Direct Pages publishing unavailable. Open Cloudflare Pages instead.');
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Sign in with a verified email.');
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio to publish.');
 const d=await readBody(req);
 if(!d||d.accepted!==true||d.pageCount!==1||!slugOK(d.slug)||typeof d.accountId!=='string'||!/^[a-f0-9]{32}$/i.test(d.accountId)||typeof d.token!=='string'||!/^[A-Za-z0-9_-]{20,256}$/.test(d.token)||Object.keys(d).some(k=>!['accepted','pageCount','slug','project','bot','accountId','token'].includes(k)))throw fail(400,'Enter a scoped Pages token, account ID and address; confirm Free plan.');
 return deployPages(e,user,d,fetcher,d.token);
}
export async function deployPages(e,user,d,fetcher,token,rateLimited=false){
 const {html,marker}=await tagged(await pageHTML(e.COMMERCE_DB,user,d,'pages')),now=epoch(),day=Math.floor(now/86400),uid='pages:'+user.sub,attempt=crypto.randomUUID();
 if(!rateLimited){
 const rate=await e.COMMERCE_DB.prepare(`INSERT INTO studio_external_attempts(uid,day,requests,last_request,challenge,fingerprint,expires,attempts)
 SELECT ?,?,1,?,?,?,0,1 WHERE (SELECT COALESCE(SUM(requests),0) FROM studio_external_attempts WHERE day=?)<50
 ON CONFLICT(uid) DO UPDATE SET day=excluded.day,requests=CASE WHEN studio_external_attempts.day=excluded.day THEN studio_external_attempts.requests+1 ELSE 1 END,last_request=excluded.last_request,challenge=excluded.challenge,fingerprint=excluded.fingerprint
 WHERE studio_external_attempts.last_request<=? AND (studio_external_attempts.day<>excluded.day OR studio_external_attempts.requests<5)`)
 .bind(uid,day,now,attempt,marker,day,now-120).run();
 if(!rate.meta?.changes)throw fail(429,'Wait two minutes between attempts. Daily limits also apply.');
 }
 const root='/accounts/'+d.accountId.toLowerCase()+'/pages/projects',path=root+'/'+d.slug;
 const existing=await cf(fetcher,path,'GET',token);if(existing.ok)throw fail(409,'Project already exists. Choose a new name to avoid overwriting it.');
 if(existing.status!==404)throw fail(403,'Could not verify the selected account. Check the Pages Edit token and account ID.');
 const created=await cf(fetcher,root,'POST',token,{name:d.slug,production_branch:'main'});
 if(!created.ok)throw fail(502,'Cloudflare did not create this project. Check your dashboard.');
 const url=cfURL(created.result?.subdomain,d.slug);
 if(!url)throw fail(502,'Unexpected Cloudflare project address. Check your dashboard.');
 const issued=await cf(fetcher,path+'/upload-token','GET',token),jwt=issued.result?.jwt;
 if(!issued.ok||typeof jwt!=='string'||!jwt||jwt.length>8192)throw fail(502,'Cloudflare asset authorization failed. Check your new project.');
 const bytes=enc.encode(html),value=encoded(bytes);
 // Match the documented Wrangler asset digest exactly (base64 bytes + extension).
 const hash=Array.from(blake3(value+'html').slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
 const missing=await cf(fetcher,'/pages/assets/check-missing','POST',jwt,{hashes:[hash]});
 if(!missing.ok||!Array.isArray(missing.result)||missing.result.some(x=>x!==hash))throw fail(502,'Cloudflare could not check its asset store.');
 if(missing.result.length){const upload=await cf(fetcher,'/pages/assets/upload','POST',jwt,[{key:hash,value,base64:true,metadata:{contentType:'text/html'}}]);if(!upload.ok||upload.result?.unsuccessful_keys?.length||upload.result?.successful_key_count!==1)throw fail(502,'Cloudflare did not confirm the asset upload.');}
 const upsert=await cf(fetcher,'/pages/assets/upsert-hashes','POST',jwt,{hashes:[hash]});if(!upsert.ok)throw fail(502,'Cloudflare could not register the uploaded asset.');
 const form=new FormData();form.set('manifest',JSON.stringify({'/index.html':hash}));form.set('branch','main');
 const deployment=await cf(fetcher,path+'/deployments','POST',token,form);
 if(!deployment.ok||!deployment.result?.id)throw fail(502,'Cloudflare did not confirm deployment. Check your project dashboard.');
 return {url,status:await verifiedView(fetcher,url,marker)?'published':'provider_accepted',revokeToken:true};
}
