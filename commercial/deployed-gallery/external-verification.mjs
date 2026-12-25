import {recordExternalPublication,externalScope} from './site-message-links.mjs';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>Math.floor(Date.now()/1000);
const b64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const context=enc.encode('fj-external-readback-v1');
const keyOK=e=>typeof e.STUDIO_OAUTH_SEAL_KEY==='string'&&e.STUDIO_OAUTH_SEAL_KEY.length>=43&&!!e.COMMERCE_DB;
const key=(e,usage)=>crypto.subtle.digest('SHA-256',enc.encode(e.STUDIO_OAUTH_SEAL_KEY)).then(raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,[usage]));
const slugOK=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-');
const label=s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s);
const SEGMENT=5,MAX_CHECKS=12,TTL=600;
function target(p){
 if(!p||!slugOK(p.slug)||!(/^[a-f0-9]{64}$/.test(p.marker||''))||typeof p.url!=='string'||p.url.length>512)return false;
 try{
  const u=new URL(p.url);if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||u.href!==p.url)return false;
  const h=u.hostname,s=p.slug;
  if(p.provider==='pages'){const n=h.slice(0,-10);return h.endsWith('.pages.dev')&&label(n)&&(n===s||n.startsWith(s+'-'))&&u.pathname==='/';}
  if(p.provider==='netlify')return h===s+'.netlify.app'&&u.pathname==='/';
  if(p.provider==='github'){const n=h.slice(0,-10);return h.endsWith('.github.io')&&label(n)&&u.pathname==='/'+s+'/';}
  if(p.provider==='boomurl')return (h===s+'.boomurl.me'&&u.pathname==='/')||(h==='boomurl.me'&&[ '/'+s,'/'+s+'/' ].includes(u.pathname));
  if(p.provider==='drop'){
   const parts=h.split('.');const c=new URL(p.claimUrl);const token=c.searchParams.get('claimToken');
   return parts.length===4&&parts[0]===s&&label(parts[1])&&parts[2]==='workers'&&parts[3]==='dev'&&u.pathname==='/'&&
    c.origin==='https://dash.cloudflare.com'&&c.pathname==='/claim-preview'&&!c.username&&!c.password&&!c.port&&!c.hash&&[...c.searchParams.keys()].join()==='claimToken'&&typeof token==='string'&&token.length>=16&&token.length<=4096&&!/[\s\x00-\x1f\x7f]/.test(token)&&Number.isSafeInteger(p.expires);
  }
 }catch{}
 return false;
}
async function seal(e,p){const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+'.'+b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context},await key(e,'encrypt'),enc.encode(JSON.stringify(p)))));}
async function unseal(e,t){try{if(!keyOK(e)||typeof t!=='string'||t.length>12000||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(t))throw Error();const [iv,data]=t.split('.');return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:context},await key(e,'decrypt'),bytes(data))));}catch{throw fail(409,'Verification expired. Check your existing deployment in the provider account.');}}
// A protected Netlify response is not a public deployment. Never send provider cookies or OAuth tokens.
async function probeView(fetcher,url,marker){try{const r=await fetcher(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(7000)});if(r.status===401){try{await r.body?.cancel()}catch{}return 'authentication_required';}if(!r.ok||!r.headers.get('Content-Type')?.toLowerCase().includes('text/html')||!r.body)return 'unverified';const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,all='';while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return 'unverified';}all+=decoder.decode(value,{stream:true});}all+=decoder.decode();return all.includes('name="fj-publication" content="'+marker+'"')?'verified':'unverified';}catch{return 'unverified';}}
export async function verifiedView(fetcher,url,marker){return await probeView(fetcher,url,marker)==='verified';}
const accessHandoff=(p,state)=>p.provider==='netlify'&&state==='authentication_required'?{accessRequired:true,managementUrl:'https://app.netlify.com/projects/'+p.slug+'/configuration/general/#project-visibility'}:{};
const done=p=>p.provider==='drop'?{status:'preview',url:p.url,claimUrl:p.claimUrl,expires:p.expires}:{status:'published',url:p.url};
async function finishVerified(e,user,p){if(p.provider!=='drop'&&externalScope(p.scope)&&user?.sub&&user.email_verified===true)await recordExternalPublication(e.COMMERCE_DB,user.sub,p.scope,p.provider,p.slug,p.url,p.marker,p.shareEnabled===true,p.directionsEnabled===true,p.publicTitle,p.publicLocation);return done(p)}
const pending=(ticket,expires,retryAfter=SEGMENT,handoff={})=>({status:'provider_accepted',verificationTicket:ticket,verificationExpiresAt:expires,retryAfter,...handoff});
// Called solely after an authoritative accepted provider mutation, never by browser input.
export async function settleVerification(e,user,fetcher,p,alreadyVerified=false){
 if(!target(p))throw fail(502,'Provider returned an unexpected address. Check your existing deployment.');
 if(p.provider==='drop'&&p.expires<=now())throw fail(409,'Preview expired. Check your existing provider account.');
 const state=alreadyVerified?'verified':await probeView(fetcher,p.url,p.marker);if(state==='verified')return finishVerified(e,user,p);
 const handoff=accessHandoff(p,state);
 if(!keyOK(e)||!user?.sub||user.email_verified!==true)return {status:'provider_accepted',reason:'Check your existing deployment in the provider account; do not publish again.'};
 const t=now(),id=crypto.randomUUID(),until=Math.min(t+TTL,p.provider==='drop'?p.expires:Infinity);
 const exact={provider:p.provider,slug:p.slug,url:p.url,marker:p.marker,...p.provider==='drop'?{claimUrl:p.claimUrl,expires:p.expires}:{},uid:user.sub,id,until,...(externalScope(p.scope)?{scope:p.scope,shareEnabled:p.shareEnabled===true,directionsEnabled:p.directionsEnabled===true,publicTitle:typeof p.publicTitle==='string'?p.publicTitle.slice(0,80):'',publicLocation:p.directionsEnabled===true&&typeof p.publicLocation==='string'?p.publicLocation.slice(0,160):''}:{})};
 try{
  const ticket=await seal(e,exact);
  if(ticket.length>12000)throw Error();
  await e.COMMERCE_DB.prepare('INSERT INTO studio_external_verifications(id,uid,expires,checked_at,checks) VALUES(?,?,?,?,0)').bind(id,user.sub,until,t).run();
  return pending(ticket,until,SEGMENT,handoff);
 }catch{return {status:'provider_accepted',reason:'Check your existing deployment in the provider account; do not publish again.'};}
}
export async function verifyExternal(req,e,user,readBody,fetcher=fetch){
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Verified email sign-in required.');
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio to check publication.');
 const d=await readBody(req);
 if(!d||Object.keys(d).length!==1||typeof d.ticket!=='string')throw fail(400,'Verification ticket required.');
 const p=await unseal(e,d.ticket),t=now();
 if(p.uid!==user.sub||!target(p)||!Number.isSafeInteger(p.until)||p.until<=t||p.until>t+TTL||p.provider==='drop'&&p.expires<=t||!/^[a-f0-9-]{36}$/.test(p.id||''))throw fail(409,'Verification expired. Check your existing deployment in the provider account.');
 const db=e.COMMERCE_DB;
 const r=await db.prepare('UPDATE studio_external_verifications SET checks=checks+1,checked_at=? WHERE id=? AND uid=? AND expires=? AND expires>? AND checks<? AND checked_at<=?').bind(t,p.id,user.sub,p.until,t,MAX_CHECKS,t-SEGMENT).run();
 if(!r.meta?.changes){
  const row=await db.prepare('SELECT checks,checked_at FROM studio_external_verifications WHERE id=? AND uid=? AND expires=? AND expires>?').bind(p.id,user.sub,p.until,t).first();
  if(!row||row.checks>=MAX_CHECKS)throw fail(409,'Verification limit reached. Check your existing deployment in the provider account.');
  return pending(d.ticket,p.until,Math.max(1,SEGMENT-(t-row.checked_at)));
 }
 const state=await probeView(fetcher,p.url,p.marker);if(state==='verified')return finishVerified(e,user,p);
 return pending(d.ticket,p.until,SEGMENT,accessHandoff(p,state));
}
export async function expireExternalVerification(e){if(e.COMMERCE_DB)await e.COMMERCE_DB.prepare('DELETE FROM studio_external_verifications WHERE expires<=?').bind(now()).run();}
