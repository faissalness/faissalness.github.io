import {settleVerification} from './external-verification.mjs';
import {pageHTML,tagged,verifiedView} from './external-hosts.mjs';
import {verifiedOwner} from './studio.mjs';
const CF='https://api.cloudflare.com/client/v4',terms='https://www.cloudflare.com/terms/',privacy='https://www.cloudflare.com/privacypolicy/';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const now=()=>Math.floor(Date.now()/1000);
const slugOK=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-');
const credentialOK=s=>typeof s==='string'&&s.length>=16&&s.length<=4096&&!/[\s\x00-\x1f\x7f]/.test(s);
const validSeed=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}=?$/.test(s)&&decode64(s.replace(/-/g,'+').replace(/_/g,'/')).length===32;
function decode64(s){try{return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}catch{return new Uint8Array()}}
const validParams=(seed,k,g)=>validSeed(seed)&&Number.isSafeInteger(k)&&Number.isSafeInteger(g)&&k>0&&k<=11000&&g>0&&k*g<=64000000;
export function dropReady(e,user){return (e.STUDIO_DROP_READY==='true'||(e.STUDIO_DROP_OWNER_TEST==='true'&&verifiedOwner(e,user)))&&!!e.COMMERCE_DB&&typeof e.STUDIO_OAUTH_SEAL_KEY==='string'&&e.STUDIO_OAUTH_SEAL_KEY.length>=43;}
// Fixed stage labels and numeric provider codes only. Provider error text may contain secrets.
const stageFor=path=>path==='/provisioning/previews/challenge'?'challenge':path==='/provisioning/previews'?'create preview':path.endsWith('/subdomain')?'preview address':'site upload';
function rejection(path,status,j){
 const stage=stageFor(path),http=Number.isInteger(status)&&status>=100&&status<=599?String(status):'unknown';
 const codes=Array.isArray(j?.errors)?[...new Set(j.errors.slice(0,5).map(x=>x?.code).filter(x=>Number.isSafeInteger(x)&&x>0&&x<=99999999))].join(','):'';
 return 'Cloudflare '+stage+' rejected (HTTP '+http+(codes?', code '+codes:'')+'). Check the provider before retrying.';
}
async function call(fetcher,path,method,body,token){
 const multipart=body instanceof FormData;
 let r;try{r=await fetcher(CF+path,{method,headers:{Accept:'application/json','User-Agent':'FJ-Studio/1.0',...token?{Authorization:'Bearer '+token}:{},...body&&!multipart?{'Content-Type':'application/json'}:{}},...body?{body:multipart?body:JSON.stringify(body)}:{},redirect:'error',signal:AbortSignal.timeout(10000)})}catch{throw fail(503,'Cloudflare '+stageFor(path)+' unavailable. Check the provider before retrying.');}
 if(r.status===429)throw fail(429,'Cloudflare '+stageFor(path)+' rate limit reached (HTTP 429). Try later.');
 let j;try{j=await r.json()}catch{throw fail(502,rejection(path,r.status,null));}
 if(!r.ok||j?.success!==true)throw fail(502,rejection(path,r.status,j));
 return j.result;
}
function claimLink(raw){
 try{const u=new URL(raw);if(u.origin!=='https://dash.cloudflare.com'||u.pathname!=='/claim-preview'||u.username||u.password||u.hash||u.port||[...u.searchParams.keys()].join()!=='claimToken'||!credentialOK(u.searchParams.get('claimToken')))return null;return u.href}catch{return null}
}
function workerModule(html){
 // Generated HTML is a JSON literal, never executable caller-supplied JavaScript.
 return 'const PAGE='+JSON.stringify(html)+';export default {fetch(r){const u=new URL(r.url);if(!["GET","HEAD"].includes(r.method))return new Response("Method not allowed",{status:405});if(!["/","/index.html"].includes(u.pathname))return new Response("Not found",{status:404});return new Response(r.method==="HEAD"?null:PAGE,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public,max-age=60","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; form-action \'none\'; frame-ancestors \'none\'; base-uri \'none\'"}})}};';
}
function dataOK(d,action){
 const common=['accepted','pageCount','slug','project','bot'];
 return d&&d.accepted===true&&d.pageCount===1&&slugOK(d.slug)&&Object.keys(d).every(k=>common.includes(k)||action==='publish'&&['ticket','checkpoints'].includes(k));
}
export async function dropRoute(req,e,user,readBody,fetcher,seal,unseal){
 if(!dropReady(e,user))throw fail(503,'Cloudflare Drop direct publishing is not configured.');
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Sign in with a verified FJ account.');
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio to publish.');
 const action=new URL(req.url).pathname.split('/').pop();if(!['start','publish'].includes(action))throw fail(404,'Not found.');
 const d=await readBody(req);if(!dataOK(d,action))throw fail(400,'Accept Cloudflare policies and confirm public publishing.');
 if(typeof d.bot!=='string'||!/^x_[a-f0-9]{32}$/.test(d.bot))throw fail(409,'Create your site assistant before publishing.');
 const {html,marker}=await tagged(await pageHTML(e.COMMERCE_DB,user,d,'drop')),db=e.COMMERCE_DB,uid='drop:'+user.sub,t=now(),day=Math.floor(t/86400);
 if(action==='start'){
  const nonce=crypto.randomUUID(),expires=t+600;
  const w=await db.prepare(`INSERT INTO studio_external_attempts(uid,day,requests,last_request,challenge,fingerprint,expires,attempts) SELECT ?,?,1,?,?,?,?,0 WHERE (SELECT COALESCE(SUM(requests),0) FROM studio_external_attempts WHERE day=?)<50 ON CONFLICT(uid) DO UPDATE SET day=excluded.day,requests=CASE WHEN studio_external_attempts.day=excluded.day THEN studio_external_attempts.requests+1 ELSE 1 END,last_request=excluded.last_request,challenge=excluded.challenge,fingerprint=excluded.fingerprint,expires=excluded.expires,attempts=0 WHERE studio_external_attempts.last_request<=? AND (studio_external_attempts.day<>excluded.day OR studio_external_attempts.requests<5)`).bind(uid,day,t,nonce,marker,expires,day,t-120).run();
  if(!w.meta?.changes)throw fail(429,'Wait two minutes before retrying. Daily limits apply.');
  const c=await call(fetcher,'/provisioning/previews/challenge','POST',{});
  if(!credentialOK(c?.challengeToken)||!validParams(c?.seed,c?.k,c?.g))throw fail(502,'Cloudflare sent an unsupported challenge. Try another host.');
  return {status:'challenge',seed:c.seed,k:c.k,g:c.g,expires,ticket:await seal(e,{provider:'drop',uid:user.sub,nonce,slug:d.slug,marker,expires,challengeToken:c.challengeToken,seed:c.seed,k:c.k,g:c.g})};
 }
 const ticket=await unseal(e,d.ticket);
 if(ticket.provider!=='drop'||ticket.uid!==user.sub||ticket.slug!==d.slug||ticket.marker!==marker||ticket.expires<=t||!validParams(ticket.seed,ticket.k,ticket.g)||!credentialOK(ticket.challengeToken))throw fail(409,'Publishing expired or the draft changed. Start again.');
 const expected=(ticket.k+1)*32,encoded=Math.ceil(expected/3)*4;
 if(typeof d.checkpoints!=='string'||d.checkpoints.length!==encoded||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.checkpoints))throw fail(400,'Cloudflare challenge solution is incomplete.');
 // Validate first checkpoint cheaply; Cloudflare alone verifies the complete sequential challenge.
 const first=decode64(d.checkpoints.slice(0,44));const check=new Uint8Array(await crypto.subtle.digest('SHA-256',decode64(ticket.seed.replace(/-/g,'+').replace(/_/g,'/'))));
 if(first.length<32||check.some((b,i)=>b!==first[i]))throw fail(400,'Invalid Cloudflare challenge solution.');
 const w=await db.prepare('UPDATE studio_external_attempts SET attempts=1 WHERE uid=? AND challenge=? AND fingerprint=? AND expires>? AND attempts=0').bind(uid,ticket.nonce,marker,t).run();
 if(!w.meta?.changes)throw fail(409,'Challenge already used or expired. Start again.');
 const c=await call(fetcher,'/provisioning/previews','POST',{termsOfService:terms,privacyPolicy:privacy,acceptTermsOfService:'yes',challengeToken:ticket.challengeToken,solution:{checkpoints:d.checkpoints}});
 const account=c?.account,claim=c?.claim,claimUrl=claimLink(claim?.url),expires=Math.floor(Math.min(Date.parse(account?.expiresAt),Date.parse(claim?.expiresAt))/1000);
 if(!/^[a-f0-9]{32}$/i.test(account?.id||'')||!credentialOK(account?.apiToken)||!claimUrl||!Number.isSafeInteger(expires)||expires<=now())throw fail(502,'Cloudflare did not return valid temporary account details.');
 const base='/accounts/'+account.id+'/workers',form=new FormData();
 form.append('metadata',new Blob([JSON.stringify({main_module:'worker.mjs',compatibility_date:'2026-03-10'})],{type:'application/json'}));
 form.append('worker.mjs',new Blob([workerModule(html)],{type:'application/javascript+module'}),'worker.mjs');
 await call(fetcher,base+'/scripts/'+d.slug,'PUT',form,account.apiToken);
 // Official temporary provisioning docs use legacy script upload and account subdomain GET.
 const sub=await call(fetcher,base+'/subdomain','GET',undefined,account.apiToken);
 if(typeof sub?.subdomain!=='string'||!/[a-z0-9]/.test(sub.subdomain)||!(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(sub.subdomain)))throw fail(502,'Cloudflare did not confirm a valid preview address.');
 const url='https://'+d.slug+'.'+sub.subdomain+'.workers.dev/';
 // A freshly created temporary account has no existing site. Never use any permanent account token.
 const verified=await verifiedView(fetcher,url,marker);
 if(!verified){
  // If route propagation has lagged, explicitly enable only the newly uploaded script.
  try{await call(fetcher,base+'/scripts/'+d.slug+'/subdomain','POST',{enabled:true,previews_enabled:false},account.apiToken);}catch{}
 }
 return await settleVerification(e,user,fetcher,{provider:'drop',slug:d.slug,url,marker,claimUrl,expires},verified);
}
