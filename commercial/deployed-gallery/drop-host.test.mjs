import {test} from 'node:test';
import {readFileSync as imageFixtureRead} from 'node:fs';
const rasters=JSON.parse(imageFixtureRead(new URL('./tests/images.json',import.meta.url),'utf8'));
const imageFields={photo:'data:image/jpeg;base64,'+rasters.jpeg,logo:'data:image/png;base64,'+rasters.png};
const imageHTML=html=>{assert(html.includes(imageFields.photo));assert(html.includes(imageFields.logo));assert.match(html,/studio-photo/);assert.match(html,/studio-logo/);assert.doesNotMatch(html,/User-generated website|No payment, login or account verification forms|<p class="badge">/)};
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fixture,host,project,owner} from './studio-fixture.mjs';
import {oauthRoute,oauthStatus} from './oauth-hosts.mjs';
const seed=Buffer.alloc(32,23).toString('base64url'),k=3,g=7,challengeToken='synthetic-provider-challenge-token',accountToken='synthetic-temporary-account-api-token',claimToken='synthetic-bearer-claim-token',claimUrl='https://dash.cloudflare.com/claim-preview?claimToken='+claimToken;
const proof=()=>{let h=createHash('sha256').update(Buffer.from(seed,'base64url')).digest(),a=[h];for(let i=0;i<k;i++){for(let j=0;j<g;j++)h=createHash('sha256').update(h).digest();a.push(h);}return Buffer.concat(a).toString('base64');};
const user={sub:'u1',email_verified:true,email:'private@example.net'};
const draft={...project,botName:'Mira',...imageFields},d={accepted:true,pageCount:1,slug:'test-site',project:draft,bot:true};
async function setup({invalidClaim=false,placeholder=false,malformedChallenge=false,rejectStage='',rejectStatus=403,rejectBody=null}={}){
 const f=fixture(),calls=[];Object.assign(f.e,{STUDIO_DROP_READY:'true',STUDIO_OAUTH_SEAL_KEY:'synthetic-test-only-encryption-key-with-at-least-43-characters'});
 let page='',expiry=new Date(Date.now()+3600000).toISOString();
 const fetcher=async(url,o)=>{calls.push({url,method:o.method});const data=o.body instanceof FormData?o.body:o.body?JSON.parse(o.body):undefined;
  const ok=r=>Response.json({success:true,result:r});
  if(rejectStage&&url.endsWith(rejectStage))return rejectBody===null?Response.json({success:false,errors:[{code:12345,message:'PRIVATE '+accountToken+' '+claimUrl},{code:'bad-secret'},{code:12345}]},{status:rejectStatus}):new Response(rejectBody,{status:rejectStatus});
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
 const out=await f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()});assert.equal(out.status,'preview');assert.equal(out.url,'https://test-site.new-preview.workers.dev/');assert.equal(out.claimUrl,claimUrl);assert.doesNotMatch(JSON.stringify(out),new RegExp(accountToken+'|'+challengeToken));assert(f.page().includes('site='+bot.id));assert.match(f.page(),/Ask Mira/);assert.match(f.page(),/fj-publication/);imageHTML(f.page());assert.doesNotMatch(f.page(),/private@example|synthetic-/);
 assert.doesNotMatch(JSON.stringify(f.sql.prepare('SELECT * FROM studio_external_attempts').get()),/synthetic-|private@example/);await assert.rejects(()=>f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()}),{status:409});
});
test('Fail closed for unsupported challenge, forge/missing consent, cooldown, invalid claim, placeholder and unconfigured readiness',async()=>{
 const f=await setup(),d=f.payload;await assert.rejects(()=>f.api('start',{...d,accepted:false}),{status:400});await assert.rejects(()=>f.api('start',{...d,bot:true}),{status:409});await assert.rejects(()=>f.api('start',d,{...user,email_verified:false}),{status:401});await assert.rejects(()=>f.api('start',d,user,'https://evil.example'),{status:403});await assert.rejects(()=>f.api('start',{...d,project:{...project,notes:'private'}}),{status:400});const a=await f.api('start',d);await assert.rejects(()=>f.api('start',d),{status:429});await assert.rejects(()=>f.api('publish',{...d,ticket:a.ticket,checkpoints:Buffer.alloc((k+1)*32).toString('base64')}),{status:400});assert.equal(f.calls.length,1);
 delete f.e.STUDIO_DROP_READY;assert.equal(oauthStatus(f.e).drop,false);await assert.rejects(()=>f.api('start',d),{status:503});
 const bad=await setup({malformedChallenge:true});await assert.rejects(()=>bad.api('start',bad.payload),{status:502});
 const badClaim=await setup({invalidClaim:true}),b=await badClaim.api('start',badClaim.payload);await assert.rejects(()=>badClaim.api('publish',{...badClaim.payload,ticket:b.ticket,checkpoints:proof()}),{status:502});assert.equal(badClaim.calls.length,2);
 const ph=await setup({placeholder:true}),p=await ph.api('start',ph.payload);const accepted=await ph.api('publish',{...ph.payload,ticket:p.ticket,checkpoints:proof()});assert.equal(accepted.status,'provider_accepted');assert(!('url' in accepted));assert(!('claimUrl' in accepted));assert.doesNotMatch(JSON.stringify(accepted),/claimToken|synthetic-temporary/);
 ph.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
 const {verifyExternal}=await import('./external-verification.mjs');const before=ph.calls.length;
 const out=await verifyExternal(new Request(host+'/studio/external/verify',{method:'POST',headers:{Origin:host,'Content-Type':'application/json'},body:JSON.stringify({ticket:accepted.verificationTicket})}),ph.e,user,r=>r.json(),async(url,opt)=>{assert.equal(url,'https://test-site.new-preview.workers.dev/');assert.equal(opt.method,'GET');assert(!opt.headers);return new Response(ph.page(),{headers:{'Content-Type':'text/html'}})});
 assert.equal(out.status,'preview');assert.equal(out.claimUrl,claimUrl);assert.equal(ph.calls.length,before);
});
test('Only project-bearing endpoints permit bounded larger JSON; Drop checkpoint cap stays 512KiB',async()=>{
 const {e,w,payload}=await setup(),body=JSON.stringify({...payload,ticket:'x'.repeat(40000),checkpoints:'x'});
 const req=path=>new Request(host+path,{method:'POST',headers:{Authorization:'Bearer u1',Origin:host,'Content-Type':'application/json'},body});
 assert.equal((await w.fetch(req('/studio/external/oauth/drop/start'),e)).status,400);
 assert.equal((await w.fetch(req('/quote'),e)).status,413);
 const big=new Request(host+'/studio/external/oauth/drop/start',{method:'POST',headers:{Authorization:'Bearer u1',Origin:host,'Content-Type':'application/json'},body:JSON.stringify({...payload,ticket:'x'.repeat(100000)})});
 assert.equal((await w.fetch(big,e)).status,413);
 assert.equal((await w.fetch(req('/studio/external/oauth/drop/publish'),e)).status,409);
});
test('Owner-only Drop smoke is hidden and inaccessible to guests and ordinary accounts; global remains unchanged',async()=>{
 const f=await setup(),who={sub:owner,email_verified:true,email:'owner@example.net'};
 delete f.e.STUDIO_DROP_READY;f.e.STUDIO_DROP_OWNER_TEST='true';
 const status=async uid=>(await (await f.w.fetch(new Request(host+'/studio/external/status',{headers:uid?{Authorization:'Bearer '+uid}:{}}),f.e)).json()).connections.drop;
 assert.equal(await status(),false);assert.equal(await status('visitor'),false);assert.equal(await status(owner),true);assert.equal(oauthStatus(f.e,{...who,email_verified:false}).drop,false);
 for(const actor of [null,user,{...who,email_verified:false}])await assert.rejects(()=>f.api('start',f.payload,actor),{status:503});
 assert.equal(f.calls.length,0);
 const ownerBot=await (await f.w.fetch(new Request(host+'/studio/export-bot?siteKey=drop-test-site',{method:'POST',headers:{Authorization:'Bearer '+owner,Origin:host,'Content-Type':'application/json'},body:JSON.stringify({operation:'save',confirm:true,revision:0,project:draft})}),f.e)).json();
 assert.match(ownerBot.id,/^x_[a-f0-9]+$/);
 const payload={...f.payload,bot:ownerBot.id},start=await f.api('start',payload,who);
 assert.equal(start.status,'challenge');assert.equal(f.calls.length,1);await assert.rejects(()=>f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()},user),{status:503});assert.equal(f.calls.length,1);
 assert.equal((await f.api('publish',{...payload,ticket:start.ticket,checkpoints:proof()},who)).status,'preview');
 f.e.MUSEUM_OWNER_UID='incorrect';assert.equal(await status(owner),false);f.e.STUDIO_DROP_READY='true';assert.equal(await status(),true);assert.equal(await status('visitor'),true);
});

test('Drop reports safe exact stage/status/numeric provider code with no raw messages or auto retry',async()=>{
 const cases=[['/provisioning/previews/challenge','challenge',1],['/provisioning/previews','create preview',2],['/scripts/test-site','site upload',3],['/workers/subdomain','preview address',4]];
 for(const [rejectStage,stage,count] of cases){
  const f=await setup({rejectStage});let run;if(count===1)run=()=>f.api('start',f.payload);else{const a=await f.api('start',f.payload);run=()=>f.api('publish',{...f.payload,ticket:a.ticket,checkpoints:proof()});}
  await assert.rejects(run,e=>e.status===502&&e.message==='Cloudflare '+stage+' rejected (HTTP 403, code 12345). Check the provider before retrying.'&&!/PRIVATE|synthetic|claimToken|bad-secret/.test(e.message));assert.equal(f.calls.length,count);
 }
 const f=await setup({rejectStage:'/provisioning/previews/challenge',rejectStatus:429});await assert.rejects(()=>f.api('start',f.payload),{status:429,message:'Cloudflare challenge rate limit reached (HTTP 429). Try later.'});assert.equal(f.calls.length,1);
 const html=await setup({rejectStage:'/provisioning/previews/challenge',rejectStatus:503,rejectBody:'private raw response'});await assert.rejects(()=>html.api('start',html.payload),{status:502,message:'Cloudflare challenge rejected (HTTP 503). Check the provider before retrying.'});assert.equal(html.calls.length,1);
});
