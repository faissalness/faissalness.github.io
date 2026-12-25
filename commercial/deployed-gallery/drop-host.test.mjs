import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fixture,host,project} from './studio-fixture.mjs';
import {oauthRoute,oauthStatus} from './oauth-hosts.mjs';
const seed=Buffer.alloc(32,23).toString('base64url'),k=3,g=7,challengeToken='synthetic-provider-challenge-token',accountToken='synthetic-temporary-account-api-token',claimToken='synthetic-bearer-claim-token',claimUrl='https://dash.cloudflare.com/claim-preview?claimToken='+claimToken;
const proof=()=>{let h=createHash('sha256').update(Buffer.from(seed,'base64url')).digest(),a=[h];for(let i=0;i<k;i++){for(let j=0;j<g;j++)h=createHash('sha256').update(h).digest();a.push(h);}return Buffer.concat(a).toString('base64');};
const user={sub:'u1',email_verified:true,email:'private@example.net'};
const draft={...project,botName:'Mira'},d={accepted:true,pageCount:1,slug:'test-site',project:draft,bot:true};
async function setup({invalidClaim=false,placeholder=false,malformedChallenge=false}={}){
 const f=fixture(),calls=[];Object.assign(f.e,{STUDIO_DROP_READY:'true',STUDIO_OAUTH_SEAL_KEY:'synthetic-test-only-encryption-key-with-at-least-43-characters'});
 let page='',expiry=new Date(Date.now()+3600000).toISOString();
 const fetcher=async(url,o)=>{calls.push({url,method:o.method});const data=o.body instanceof FormData?o.body:o.body?JSON.parse(o.body):undefined;
  const ok=r=>Response.json({success:true,result:r});
  if(url.endsWith('/provisioning/previews/challenge')){assert(!o.headers.Authorization);assert.deepEqual(data,{});return ok({challengeToken,seed,k:malformedChallenge?64000001:k,g});}
  if(url.endsWith('/provisioning/previews')){assert(!o.headers.Authorization);assert.deepEqual(data,{termsOfService:'https://www.cloudflare.com/terms/',privacyPolicy:'https://www.cloudflare.com/privacypolicy/',acceptTermsOfService:'yes',challengeToken,solution:{checkpoints:proof()}});return ok({account:{id:'a'.repeat(32),apiToken:accountToken,expiresAt:expiry},claim:{url:invalidClaim?'https://evil.example/claim-preview?claimToken='+claimToken:claimUrl,expiresAt:expiry}});}
  if(url==='https://test-site.new-preview.workers.dev/')return new Response(placeholder?'placeholder':page,{headers:{'Content-Type':'text/html'}});
  assert.equal(o.headers.Authorization,'Bearer '+accountToken);
  if(url.endsWith('/scripts/test-site')){assert.equal(o.method,'PUT');assert.deepEqual(JSON.parse(await data.get('metadata').text()),{main_module:'worker.mjs',compatibility_date:'2026-03-10'});const mod=await import('data:text/javascript;base64,'+Buffer.from(await data.get('worker.mjs').text()).toString('base64'));const r=await mod.default.fetch(new Request('https://test-site.new-preview.workers.dev/'));assert.equal(r.status,200);assert.match(r.headers.get('Content-Security-Policy'),/form-action 'none'/);page=await r.text();assert.equal((await mod.default.fetch(new Request('https://test-site.new-preview.workers.dev/private'))).status,404);return ok({id:'script'});}
  if(url.endsWith('/workers/subdomain'))return ok({subdomain:'new-preview'});
  if(url.endsWith('/scripts/test-site/subdomain')){assert.deepEqual(data,{enabled:true,previews_enabled:false});return ok({enabled:true});}
  throw Error('Unexpected mocked request '+url);
 };
 const bot=await (await f.w.fetch(new Request(host+'/studio/export-bot?siteKey=drop-test-site',{method:'POST',headers:{Authorization:'Bearer u1',Origin:host,'Content-Type':'application/json'},body:JSON.stringify({operation:'save',confirm:true,revision:0,project:draft})}),f.e)).json();
 assert.match(bot.id,/^x_[a-f0-9]+$/);
 if(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='studio_export_bot_sites'").get())assert.equal(f.sql.prepare('SELECT public_id FROM studio_export_bot_sites WHERE uid=? AND site_key=?').get('u1','drop-test-site').public_id,bot.id);
 const api=(action,data,who=user,origin=host)=>oauthRoute(new Request(host+'/studio/external/oauth/drop/'+action,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)}),f.e,who,r=>r.json(),fetcher);
 return {...f,api,calls,bot,payload:{...d,bot:bot.id},page:()=>page};
}
test('Browser Worker computes official SHA-256 chain exact bytes and rejects excess work',()=>{
 const code=readFileSync(new URL('./asset-overrides/studio/drop-pow-worker.js',import.meta.url),'utf8'),messages=[];
 function call(data){messages.length=0;const self={postMessage:m=>messages.push(m)};vm.runInNewContext(code,{self,atob,btoa,performance});self.onmessage({data});return messages.at(-1);}
 assert.equal(call({seed,k,g}).checkpoints,proof());assert.equal(messages[0].type,'progress');assert.equal(messages.at(-2).completed,k);
 assert.equal(call({seed,k:64000001,g}).type,'error');assert.equal(call({seed:'abc',k,g}).type,'error');
});
test('Drop requires genuine bounded proof, sends only public page and scoped temporary preview claim',async()=>{
 const f=await setup();assert(oauthStatus(f.e).drop);const {bot,payload}=f;const start=await f.api('start',payload);assert.equal(start.status,'challenge');assert.doesNotMatch(JSON.stringify(start),/synthetic-provider-challenge-token|private@example/);assert.equal(start.seed,seed);
 await assert.rejects(()=>f.api('publish',{...payload,ticket:start.ticket,checkpoints:'AAAA'}),{status:400});await assert.rejects(()=>f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()},{...user,sub:'attacker'}),{status:409});await assert.rejects(()=>f.api('publish',{...payload,slug:'else-site',ticket:start.ticket,checkpoints:proof()}),{status:409});
 const out=await f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()});assert.equal(out.status,'preview');assert.equal(out.url,'https://test-site.new-preview.workers.dev/');assert.equal(out.claimUrl,claimUrl);assert.doesNotMatch(JSON.stringify(out),new RegExp(accountToken+'|'+challengeToken));assert(f.page().includes('site='+bot.id));assert.match(f.page(),/Ask Mira/);assert.match(f.page(),/fj-publication/);assert.doesNotMatch(f.page(),/private@example|synthetic-/);
 assert.doesNotMatch(JSON.stringify(f.sql.prepare('SELECT * FROM studio_external_attempts').get()),/synthetic-|private@example/);await assert.rejects(()=>f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()}),{status:409});
});
test('Fail closed for unsupported challenge, forge/missing consent, cooldown, invalid claim, placeholder and unconfigured readiness',async()=>{
 const f=await setup(),d=f.payload;await assert.rejects(()=>f.api('start',{...d,accepted:false}),{status:400});await assert.rejects(()=>f.api('start',{...d,bot:true}),{status:409});await assert.rejects(()=>f.api('start',d,{...user,email_verified:false}),{status:401});await assert.rejects(()=>f.api('start',d,user,'https://evil.example'),{status:403});await assert.rejects(()=>f.api('start',{...d,project:{...project,notes:'private'}}),{status:400});const a=await f.api('start',d);await assert.rejects(()=>f.api('start',d),{status:429});await assert.rejects(()=>f.api('publish',{...d,ticket:a.ticket,checkpoints:Buffer.alloc((k+1)*32).toString('base64')}),{status:400});assert.equal(f.calls.length,1);
 delete f.e.STUDIO_DROP_READY;assert.equal(oauthStatus(f.e).drop,false);await assert.rejects(()=>f.api('start',d),{status:503});
 const bad=await setup({malformedChallenge:true});await assert.rejects(()=>bad.api('start',bad.payload),{status:502});
 const badClaim=await setup({invalidClaim:true}),b=await badClaim.api('start',badClaim.payload);await assert.rejects(()=>badClaim.api('publish',{...badClaim.payload,ticket:b.ticket,checkpoints:proof()}),{status:502});assert.equal(badClaim.calls.length,2);
 const ph=await setup({placeholder:true}),p=await ph.api('start',ph.payload);assert.equal((await ph.api('publish',{...ph.payload,ticket:p.ticket,checkpoints:proof()})).status,'provider_accepted');
});
test('Only Drop publish endpoint permits larger JSON body; all others keep 32KiB cap',async()=>{
 const {e,w,payload}=await setup(),body=JSON.stringify({...payload,ticket:'x'.repeat(40000),checkpoints:'x'});
 const req=path=>new Request(host+path,{method:'POST',headers:{Authorization:'Bearer u1',Origin:host,'Content-Type':'application/json'},body});
 assert.equal((await w.fetch(req('/studio/external/oauth/drop/start'),e)).status,413);
 assert.equal((await w.fetch(req('/studio/external/oauth/drop/publish'),e)).status,409);
});
