import {proofOptions} from './site-message-links.mjs';
import {settleVerification} from './external-verification.mjs';
import {dropReady,dropRoute} from './drop-host.mjs';
import {githubConfig,githubAccounts,revokeGitHub,prepareGitHub,resolveGuidedRepository,guidedRepositoryURL,selectedInstallation,installURL,deployGitHub} from './github-host.mjs';
import {cf,deployPages,pageHTML,tagged} from './external-hosts.mjs';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>Math.floor(Date.now()/1000);
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const sha=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const slug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-');
const tokenOK=t=>typeof t==='string'&&t.length>=16&&t.length<=8192&&!/[\s\x00-\x1f\x7f]/.test(t);
const safeID=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
function config(e,p){
 if(!e.COMMERCE_DB||typeof e.STUDIO_OAUTH_SEAL_KEY!=='string'||e.STUDIO_OAUTH_SEAL_KEY.length<43)return null;
 if(p==='github')return githubConfig(e);
 const cf=p==='pages',net=p==='netlify';if(!cf&&!net)return null;
 const id=cf?e.STUDIO_CF_OAUTH_CLIENT_ID:e.STUDIO_NETLIFY_OAUTH_CLIENT_ID,secret=cf?e.STUDIO_CF_OAUTH_CLIENT_SECRET:e.STUDIO_NETLIFY_OAUTH_CLIENT_SECRET;
 if(!safeID(id)||!tokenOK(secret)||(cf?e.STUDIO_CF_OAUTH_READY:e.STUDIO_NETLIFY_OAUTH_READY)!=='true')return null;
 const scope=cf?e.STUDIO_CF_OAUTH_SCOPES:'';
 // Scope IDs must be selected by the operator against the current official scope registry.
 if(cf&&(typeof scope!=='string'||scope.split(' ').sort().join(' ')!=='account-settings.read page.write'))return null;
 return {id,secret,scope,pkce:cf,auth:cf?'https://dash.cloudflare.com/oauth2/auth':'https://app.netlify.com/authorize',exchange:cf?'https://dash.cloudflare.com/oauth2/token':'https://api.netlify.com/oauth/token',callback:e.COMMERCE_ORIGIN+'/studio/external/callback/'+p};
}
export function oauthStatus(e,user){return {pages:!!config(e,'pages'),netlify:!!config(e,'netlify'),github:!!config(e,'github'),drop:dropReady(e,user),firebase:false,neocities:false,gitlab:false};}
async function seal(e,payload){const key=await crypto.subtle.importKey('raw',await sha(e.STUDIO_OAUTH_SEAL_KEY),'AES-GCM',false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('fj-host-v1')},key,enc.encode(JSON.stringify(payload)));return b64(iv)+'.'+b64(new Uint8Array(ciphertext));}
async function unseal(e,s){try{if(typeof s!=='string'||s.length>20000||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(s))throw Error();const [iv,data]=s.split('.');const key=await crypto.subtle.importKey('raw',await sha(e.STUDIO_OAUTH_SEAL_KEY),'AES-GCM',false,['decrypt']);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:enc.encode('fj-host-v1')},key,bytes(data))));}catch{throw fail(409,'Connection expired. Connect your account again.');}}
async function request(fetcher,url,{method='GET',token,body,form=false,binary=false}={}){let r;try{r=await fetcher(url,{method,headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':form?'application/x-www-form-urlencoded':binary?'application/octet-stream':'application/json'}:{})},...(body?{body:form||binary?body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(8000)})}catch{throw fail(503,'Provider unavailable. Try again later.');}if(r.status===429)throw fail(429,'Provider rate limit reached. Try later.');let json={};try{json=await r.json()}catch{}return {ok:r.ok,status:r.status,json};}
async function cfAccounts(fetcher,token){const r=await cf(fetcher,'/accounts?per_page=50','GET',token);if(!r.ok||!Array.isArray(r.result))throw fail(403,'Cloudflare account access could not be verified.');return r.result.filter(a=>typeof a.id==='string'&&/^[a-f0-9]{32}$/i.test(a.id)&&typeof a.name==='string').slice(0,30).map(a=>({id:a.id,name:a.name.slice(0,100)}));}
const NET='https://api.netlify.com/api/v1';
async function netAccounts(fetcher,token){const r=await request(fetcher,NET+'/accounts',{token});if(!r.ok||!Array.isArray(r.json))throw fail(403,'Netlify team access could not be verified.');return r.json.filter(a=>safeID(a.slug)&&typeof a.name==='string'&&a.type_name==='Free').slice(0,30).map(a=>({id:a.slug,name:a.name.slice(0,100)}));}
async function revokeCF(fetcher,c,token){try{const r=await request(fetcher,'https://dash.cloudflare.com/oauth2/revoke',{method:'POST',form:true,body:new URLSearchParams({token,client_id:c.id,client_secret:c.secret}).toString()});return r.ok;}catch{return false;}}
async function deployNetlify(fetcher,e,user,d,t){
 const teams=await netAccounts(fetcher,t);if(!teams.some(a=>a.id===d.accountId))throw fail(403,'Select a currently verified Netlify Free team.');
 const {html,marker}=await tagged(await pageHTML(e.COMMERCE_DB,user,d,'netlify')),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',enc.encode(html))),b=>b.toString(16).padStart(2,'0')).join('');
 // Only create a new project in the selected free team. Never overwrite an existing project.
 const site=await request(fetcher,NET+'/'+encodeURIComponent(d.accountId)+'/sites',{method:'POST',token:t,body:{name:d.slug}});
 if(!site.ok||!safeID(site.json.id)||site.json.name!==d.slug)throw fail(site.status===409?409:502,'Netlify did not create this address. Check your account.');
 const live='https://'+d.slug+'.netlify.app/';
 const dp=await request(fetcher,NET+'/sites/'+site.json.id+'/deploys',{method:'POST',token:t,body:{files:{'/index.html':hash}}});
 if(!dp.ok||!safeID(dp.json.id)||!Array.isArray(dp.json.required)||dp.json.required.some(x=>x!==hash)||dp.json.required_functions?.length)throw fail(502,'Netlify did not accept the site content.');
 if(dp.json.required.length){const up=await request(fetcher,NET+'/deploys/'+dp.json.id+'/files/index.html',{method:'PUT',token:t,binary:true,body:html});if(!up.ok)throw fail(502,'Netlify did not confirm the content upload.');}
 const check=await request(fetcher,NET+'/deploys/'+dp.json.id,{token:t});if(check.json?.state==='error')throw fail(502,'Netlify deployment failed. Check your project.');
 return await settleVerification(e,user,fetcher,{provider:'netlify',slug:d.slug,url:live,marker,...proofOptions(d)});
}
export function callbackPage(req){
 if(req.method!=='GET')return new Response('Method not allowed',{status:405});
 const path=new URL(req.url).pathname;if(!/^\/studio\/external\/callback\/(pages|netlify|github|github-install)$/.test(path))return new Response('Not found',{status:404});
 const nonce=random(),script=path.endsWith('/github-install')?`(()=>{history.replaceState(null,'',location.pathname);try{const c=new BroadcastChannel('fj-github-install');c.postMessage({returned:true});setTimeout(()=>{c.close();window.close()},400)}catch{}})();`:`(()=>{const q=new URLSearchParams(location.search),state=q.get('state'),code=q.get('code'),provider=location.pathname.split('/').pop();history.replaceState(null,'',location.pathname);if(!/^[a-f0-9]{64}$/.test(state||'')){document.querySelector('p').textContent='Connection expired. Return to FJ.';return;}try{const c=new BroadcastChannel('fj-host-'+state);c.postMessage({provider,state,code:typeof code==='string'&&code.length<=2048?code:null});setTimeout(()=>{c.close();window.close()},400)}catch{document.querySelector('p').textContent='Return to the Studio tab and reconnect.'}})();`;
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Return to FJ Studio</title><style nonce="${nonce}">:root{color-scheme:dark;font:16px system-ui;background:#080808;color:#f2f2f2}main{max-width:28rem;margin:20vh auto;padding:24px}h1{font-size:1.6rem}p{color:#aaa}</style><body><main><h1>Return to FJ Studio</h1><p>You can close this tab.</p></main><script nonce="${nonce}">${script}</script></body></html>`,{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
}
export async function oauthRoute(req,e,user,readBody,fetcher=fetch){
 const path=new URL(req.url).pathname;if(path.startsWith('/studio/external/oauth/drop/'))return dropRoute(req,e,user,readBody,fetcher,seal,unseal);const match=path.match(/^\/studio\/external\/oauth\/(pages|netlify|github)\/(start|finish|publish|disconnect|resume)$/);if(!match)throw fail(404,'Not found');
 const [,provider,action]=match,c=config(e,provider);if(!c)throw fail(503,'Provider connection is not configured.');
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Sign in with a verified FJ account.');
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw fail(403,'Use Studio to connect a provider.');
 const d=await readBody(req),db=e.COMMERCE_DB,uid='oauth:'+provider+':'+user.sub,t=now(),day=Math.floor(t/86400);
 if(action==='start'){
  if(!d||d.consent!==true||Object.keys(d).some(k=>k!=='consent'))throw fail(400,'Confirm you want to connect this provider.');
  const state=random(),verifier=random(),fingerprint=b64(await sha(verifier));
  const w=await db.prepare(`INSERT INTO studio_external_attempts(uid,day,requests,last_request,challenge,fingerprint,expires,attempts) SELECT ?,?,1,?,?,?,?,0 WHERE (SELECT COALESCE(SUM(requests),0) FROM studio_external_attempts WHERE day=?)<50 ON CONFLICT(uid) DO UPDATE SET day=excluded.day,requests=CASE WHEN studio_external_attempts.day=excluded.day THEN studio_external_attempts.requests+1 ELSE 1 END,last_request=excluded.last_request,challenge=excluded.challenge,fingerprint=excluded.fingerprint,expires=excluded.expires,attempts=0 WHERE studio_external_attempts.last_request<=? AND (studio_external_attempts.day<>excluded.day OR studio_external_attempts.requests<5)` ).bind(uid,day,t,state,fingerprint,t+600,day,t-30).run();
  if(!w.meta?.changes)throw fail(429,'Wait 30 seconds before reconnecting. Daily limits apply.');
  const u=new URL(c.auth);u.searchParams.set('response_type','code');u.searchParams.set('client_id',c.id);u.searchParams.set('redirect_uri',c.callback);u.searchParams.set('state',state);if(c.scope)u.searchParams.set('scope',c.scope);if(c.pkce){u.searchParams.set('code_challenge',fingerprint);u.searchParams.set('code_challenge_method','S256');}
  return {authorizationUrl:u.href,state,verifier,expires:t+600};
 }
 if(action==='finish'){
  if(!d||typeof d.code!=='string'||!d.code||d.code.length>2048||!/^[-a-zA-Z0-9._~+/%=]+$/.test(d.code)||!/^([a-f0-9]{64})$/.test(d.state||'')||!/^([a-f0-9]{64})$/.test(d.verifier||''))throw fail(400,'Invalid provider authorization.');
  const w=await db.prepare('UPDATE studio_external_attempts SET attempts=1 WHERE uid=? AND challenge=? AND fingerprint=? AND expires>? AND attempts=0').bind(uid,d.state,b64(await sha(d.verifier)),t).run();if(!w.meta?.changes)throw fail(409,'Connection expired or already used. Connect again.');
  const form=new URLSearchParams({grant_type:'authorization_code',code:d.code,client_id:c.id,client_secret:c.secret,redirect_uri:c.callback});if(c.pkce)form.set('code_verifier',d.verifier);
  const r=await request(fetcher,c.exchange,{method:'POST',form:true,body:form.toString()}),token=r.json?.access_token;if(!r.ok||!tokenOK(token))throw fail(403,'Provider did not authorize this connection.');
  let accounts;try{accounts=provider==='pages'?await cfAccounts(fetcher,token):provider==='github'?await githubAccounts(fetcher,token,r.json.expires_in):await netAccounts(fetcher,token);}catch(e2){if(provider==='pages')await revokeCF(fetcher,c,token);else if(provider==='github'&&token.startsWith('ghu_'))await revokeGitHub(fetcher,c,token);throw e2;}
  if(!accounts.length){if(provider==='pages')await revokeCF(fetcher,c,token);throw fail(403,provider==='netlify'?'No verified Free Netlify team found.':'No accessible Cloudflare account found.');}
  const expires=Math.min(t+300,t+(Number.isInteger(r.json.expires_in)&&r.json.expires_in>0?r.json.expires_in:300));
  // Only an encrypted, authenticated, short-lived, UID-bound ticket in browser memory. No raw access/refresh tokens persisted or exposed.
  const ticket=await seal(e,{uid:user.sub,provider,state:d.state,token,accounts:accounts.map(a=>a.id),expires});
  return {accounts,ticket,expires};
 }
 const ticket=await unseal(e,d?.ticket);if(ticket.uid!==user.sub||ticket.provider!==provider||!Number.isSafeInteger(ticket.expires)||ticket.expires<=t||!tokenOK(ticket.token)||!Array.isArray(ticket.accounts))throw fail(409,'Connection expired. Connect your account again.');
 if(action==='publish'||action==='resume'){
  if(d.accepted!==true||d.pageCount!==1||!slug(d.slug)||!ticket.accounts.includes(d.accountId)||Object.keys(d).some(k=>!['ticket','accountId','accepted','pageCount','slug','project','bot',...(provider==='github'?['personalUse','reconnectExisting']:[])].includes(k)))throw fail(400,'Select an account and confirm public publishing.');
  if(provider==='github'&&Object.hasOwn(d,'reconnectExisting')&&d.reconnectExisting!==true)throw fail(400,'Confirm reuse of the exact newly created repository.');
  if(provider==='github'&&d.personalUse!==true)throw fail(400,'GitHub Pages is personal/noncommercial only.');
  await pageHTML(db,user,d,provider); // Validate before consuming connection.
 }
 if(provider==='github'){
  const initial=!ticket.repository,actionOK=initial?['publish','disconnect'].includes(action):['resume','disconnect'].includes(action);
  if(!actionOK)throw fail(409,'Use the current GitHub publishing step.');
  if(action==='disconnect'){
   const w=await db.prepare('UPDATE studio_external_attempts SET attempts=4 WHERE uid=? AND challenge=? AND expires>? AND attempts=?').bind(uid,ticket.state,t,initial?1:3).run();if(!w.meta?.changes)throw fail(409,'Connection already used.');
   return {status:'disconnected',connectionRevoked:await revokeGitHub(fetcher,c,ticket.token)};
  }
  let repo,html,installation;
  if(initial){
   const w=await db.prepare('UPDATE studio_external_attempts SET attempts=2 WHERE uid=? AND challenge=? AND expires>? AND attempts=1').bind(uid,ticket.state,t).run();if(!w.meta?.changes)throw fail(409,'Connection already used.');
   try{const p=await prepareGitHub(fetcher,e,user,d,ticket);repo=p.repository;html=p.html;installation=repo.guided&&!repo.reconnect?null:await selectedInstallation(fetcher,c,ticket.token,repo);if(repo.reconnect&&!installation)throw fail(403,'Choose only the exact newly created repository in the GitHub App installation before reconnecting.');}
   catch(err){await revokeGitHub(fetcher,c,ticket.token);throw err;}
   if(!installation){
    const w=await db.prepare('UPDATE studio_external_attempts SET attempts=3 WHERE uid=? AND challenge=? AND expires>? AND attempts=2').bind(uid,ticket.state,t).run();if(!w.meta?.changes)throw fail(409,'Connection expired. Check your new repository.');
    return {status:repo.guided?'repository_creation_required':'installation_required',repository:repo.owner+'/'+repo.name,...repo.guided?{repositoryUrl:guidedRepositoryURL(repo)}:{},installationUrl:installURL(c),ticket:await seal(e,{...ticket,repository:repo}),expires:ticket.expires};
   }
  }else{
   repo=ticket.repository;if(repo.owner.toLowerCase()!==d.accountId.toLowerCase()||repo.name!==d.slug)throw fail(409,'The connected repository does not match your new page.');
   const page=await tagged(await pageHTML(db,user,d,provider));if(page.marker!==repo.marker)throw fail(409,'The draft changed. Reconnect using a new repository name.');html=page.html;
   const pending=await db.prepare('SELECT attempts FROM studio_external_attempts WHERE uid=? AND challenge=? AND expires>?').bind(uid,ticket.state,t).first();if(pending?.attempts!==3)throw fail(409,'Connection already used.');
   if(repo.guided){
    const resolved=await resolveGuidedRepository(fetcher,ticket.token,repo);
    if(!resolved)return {status:'repository_creation_required',repository:repo.owner+'/'+repo.name,repositoryUrl:guidedRepositoryURL(repo),installationUrl:installURL(c),ticket:d.ticket,expires:ticket.expires};
    repo=resolved;
   }
   installation=await selectedInstallation(fetcher,c,ticket.token,repo);
   if(!installation)return {status:'installation_required',repository:repo.owner+'/'+repo.name,installationUrl:installURL(c),ticket:d.ticket,expires:ticket.expires};
   const w=await db.prepare('UPDATE studio_external_attempts SET attempts=4 WHERE uid=? AND challenge=? AND expires>? AND attempts=3').bind(uid,ticket.state,t).run();if(!w.meta?.changes)throw fail(409,'Connection already used.');
  }
  let result,revoked=false;try{result=await deployGitHub(fetcher,c,repo,html,installation,e,user,d);}finally{revoked=await revokeGitHub(fetcher,c,ticket.token);}
  return {...result,connectionRevoked:revoked};
 }
 if(action==='resume')throw fail(404,'Not found');
 const consumed=await db.prepare('UPDATE studio_external_attempts SET attempts=2 WHERE uid=? AND challenge=? AND expires>? AND attempts=1').bind(uid,ticket.state,t).run();if(!consumed.meta?.changes)throw fail(409,'Connection already used. Connect again.');
 let result,revoked=false;
 try{result=action==='disconnect'?{status:'disconnected'}:provider==='pages'?await deployPages(e,user,d,fetcher,ticket.token,true):await deployNetlify(fetcher,e,user,d,ticket.token);}
 finally{if(provider==='pages')revoked=await revokeCF(fetcher,c,ticket.token);}
 return {...result,connectionRevoked:revoked,...provider==='pages'?{revokeToken:!revoked}:{}};
}
