import {test} from 'node:test';
import {readFileSync as imageFixtureRead} from 'node:fs';
const rasters=JSON.parse(imageFixtureRead(new URL('./tests/images.json',import.meta.url),'utf8'));
const imageFields={photo:'data:image/jpeg;base64,'+rasters.jpeg,logo:'data:image/png;base64,'+rasters.png};
const imageHTML=html=>{assert(html.includes(imageFields.photo));assert(html.includes(imageFields.logo));assert.match(html,/studio-photo/);assert.match(html,/studio-logo/);assert.doesNotMatch(html,/User-generated website|No payment, login or account verification forms|<p class="badge">/)};
import assert from 'node:assert/strict';
import {fixture,host,project,seedExportProfile} from './studio-fixture.mjs';
import {oauthRoute,oauthStatus,callbackPage} from './oauth-hosts.mjs';
const user={sub:'u1',email_verified:true,email:'user@example.com'},uat='ghu_synthetic_app_user_token',iat='ghs_synthetic_installation_token';
const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const pem='-----BEGIN PRIVATE KEY-----\n'+Buffer.from(await crypto.subtle.exportKey('pkcs8',key.privateKey)).toString('base64')+'\n-----END PRIVATE KEY-----';
async function setup(mode='selected',guided=false){
 const f=fixture(),calls=[];let html='',manualRepo=null,unsafeContents=false,reconnectFault='',refChanged=false;const head='a'.repeat(40),tree='b'.repeat(40),readme='c'.repeat(40),newTree='d'.repeat(40),newCommit='e'.repeat(40);Object.assign(f.e,{STUDIO_OAUTH_SEAL_KEY:'synthetic-secret-encryption-key-only-for-testing-123456',STUDIO_GITHUB_OAUTH_READY:'true',STUDIO_GITHUB_OAUTH_CLIENT_ID:'Iv1.testgithub',STUDIO_GITHUB_OAUTH_CLIENT_SECRET:'synthetic-client-secret-only-for-tests',STUDIO_GITHUB_APP_SLUG:'fj-studio-test-app',STUDIO_GITHUB_APP_PRIVATE_KEY:pem});
 const fx=async(url,o)=>{calls.push([url,o]);const p=new URL(url).pathname,m=o.method,t=o.headers?.Authorization,b=o.body&&url!=="https://github.com/login/oauth/access_token"?JSON.parse(o.body):null;
 if(url==='https://github.com/login/oauth/access_token')return Response.json({access_token:uat,expires_in:28800,refresh_token:'never-store-refresh'});
 if(p==='/user')return Response.json({login:'alice-example',id:10,type:'User',email:'private-auth-email@example.com'});
 if(p==='/user/repos'){assert.equal(m,'POST');if(guided)return Response.json({message:'Resource not accessible by integration'},{status:403});assert.equal(b.name,'test-site');assert.equal(b.private,false);return Response.json({id:42,name:'test-site',private:false,fork:false,owner:{type:'User',login:'alice-example'},default_branch:'main'},{status:201})}
 if(guided&&p==='/repos/alice-example/test-site'&&m==='GET')return manualRepo?Response.json(manualRepo):Response.json({},{status:404});
 if(guided&&m==='GET'&&p==='/repos/alice-example/test-site/contents')return Response.json([{name:'README.md',path:'README.md',type:'file',sha:readme},...unsafeContents?[{name:'existing.html',path:'existing.html',type:'file'}]:[]]);
 if(guided&&m==='GET'&&p==='/repos/alice-example/test-site/branches')return Response.json([{name:'main',commit:{sha:head}}]);
 if(guided&&m==='GET'&&p==='/repos/alice-example/test-site/commits')return Response.json([{parents:[],sha:head,commit:{tree:{sha:tree},message:reconnectFault==='commit'?'Not initial':'Initial commit'}}]);
 if(guided&&m==='GET'&&p==='/repos/alice-example/test-site/pages')return Response.json({},{status:reconnectFault==='pages'?200:404});
 if(guided&&m==='GET'&&p==='/repos/alice-example/test-site/contents/README.md')return Response.json({type:'file',path:'README.md',sha:readme,encoding:'base64',content:Buffer.from(reconnectFault==='readme'?'other content':'# test-site\n').toString('base64')});
 if(p==='/user/installations/17/repositories')return Response.json({total_count:reconnectFault==='other-repo'?2:1,repositories:[{id:42,full_name:'alice-example/test-site'},...reconnectFault==='other-repo'?[{id:99,full_name:'alice-example/other'}]:[]]});
 if(p==='/repos/alice-example/test-site/git/trees'){assert.equal(m,'POST');assert.equal(b.base_tree,tree);assert.deepEqual(b.tree.map(x=>x.path),['index.html','.nojekyll']);html=b.tree[0].content;return Response.json({sha:newTree});}
 if(p==='/repos/alice-example/test-site/git/commits'){assert.equal(m,'POST');assert.deepEqual(b.parents,[head]);assert.equal(b.tree,newTree);return Response.json({sha:newCommit},{status:reconnectFault==='commit-fail'?500:201});}
 if(p==='/repos/alice-example/test-site/git/ref/heads/main'){assert.equal(m,'GET');return Response.json({object:{sha:reconnectFault==='race'?newTree:head}});}
 if(p==='/repos/alice-example/test-site/git/refs/heads/main'){assert.equal(m,'PATCH');assert.deepEqual(b,{sha:newCommit,force:false});refChanged=true;return Response.json({object:{sha:newCommit}});}

 if(p==='/repos/alice-example/test-site/installation')return mode==='missing'?Response.json({},{status:404}):Response.json({id:17,account:{login:'alice-example',type:'User'},app_slug:'fj-studio-test-app',repository_selection:mode,suspended_at:null});
 if(p==='/user/installations')return Response.json({installations:[{id:17,account:{login:'alice-example'},repository_selection:'selected'}]});
 if(p==='/app/installations/17/access_tokens'){assert.deepEqual(b.repository_ids,[42]);assert.deepEqual(b.permissions,{contents:'write',pages:'write',administration:'write',metadata:'read'});return Response.json({token:iat,repositories:[{id:42}],permissions:reconnectFault==='permissions'?{...b.permissions,issues:'write'}:b.permissions});}
 if(p.includes('/contents/')){assert.equal(t,'Bearer '+iat);assert(!b.sha);if(p.endsWith('index.html'))html=Buffer.from(b.content,'base64').toString('utf8');return Response.json({},{status:201})}
 if(p==='/repos/alice-example/test-site/pages'){assert.deepEqual(b,{source:{branch:'main',path:'/'}});return Response.json({html_url:'https://alice-example.github.io/test-site/'});}
 if(url==='https://alice-example.github.io/test-site/')return new Response(html,{headers:{'Content-Type':'text/html'}});
 if(p==='/installation/token'||p==='/applications/Iv1.testgithub/token'){assert.equal(m,'DELETE');return new Response(null,{status:204})}
 throw Error('unexpected mocked request');
 };
 const api=(a,d,u=user,origin=host)=>oauthRoute(new Request(host+'/studio/external/oauth/github/'+a,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(d)}),f.e,u,r=>r.json(),fx);
 const start=await api('start',{consent:true});assert(!new URL(start.authorizationUrl).searchParams.get('scope'));assert.equal(new URL(start.authorizationUrl).searchParams.get('code_challenge_method'),'S256');const r=await api('finish',{state:start.state,verifier:start.verifier,code:'synthetic-github-code'});
 const publish={ticket:r.ticket,accountId:'alice-example',accepted:true,pageCount:1,slug:'test-site',project:{...project,...imageFields},bot:seedExportProfile(f,user.sub,'github-test-site'),personalUse:true};assert.deepEqual(r.accounts,[{id:'alice-example',name:'alice-example'}]);assert.doesNotMatch(JSON.stringify(r),/ghu_|never-store-refresh|private-auth-email/);
 return {...f,api,publish,calls,setMode:x=>mode=x,setUnsafe:x=>unsafeContents=x,setReconnectFault:x=>reconnectFault=x,refChanged:()=>refChanged,newRepo:(extra={})=>manualRepo={id:42,name:'test-site',private:false,fork:false,archived:false,disabled:false,is_template:false,owner:{type:'User',login:'alice-example'},default_branch:'main',created_at:new Date().toISOString(),...extra},html:()=>html};
}
test('GitHub Pages creates only a new personal repo, scopes token, verifies marker and revokes both tokens',async()=>{const f=await setup();assert(oauthStatus(f.e).github);let count=f.calls.length;await assert.rejects(()=>f.api('publish',{...f.publish,personalUse:false}),{status:400});assert.equal(f.calls.length,count);const r=await f.api('publish',f.publish);assert.equal(r.status,'published');assert.equal(r.connectionRevoked,true);assert.equal(r.repositoryTokenRevoked,true);assert.match(f.html(),/fj-publication/);imageHTML(f.html());assert.doesNotMatch(f.html(),/ghu_|ghs_|user@example.com/);await assert.rejects(()=>f.api('publish',f.publish),{status:409});});
test('GitHub authorization resumes only exact newly created repo and original draft',async()=>{const f=await setup('missing');const r=await f.api('publish',f.publish);assert.equal(r.status,'installation_required');assert.equal(r.repository,'alice-example/test-site');assert.equal(r.installationUrl,'https://github.com/apps/fj-studio-test-app/installations/new');const d={...f.publish,ticket:r.ticket};await assert.rejects(()=>f.api('resume',d,{...user,sub:'attacker'}),{status:409});const pending=await f.api('resume',d);assert.equal(pending.status,'installation_required');f.setMode('selected');assert.equal((await f.api('resume',d)).status,'published');imageHTML(f.html());assert.equal(f.calls.filter(([url])=>url.endsWith('/user/repos')).length,1);await assert.rejects(()=>f.api('resume',d),{status:409});});
test('GitHub rejects all-repository access; setup callback cannot authorize access; disabled without key',async()=>{const f=await setup('all');const r=await f.api('publish',f.publish);assert.equal(r.status,'installation_required');assert(!f.calls.some(([u])=>u.endsWith('/access_tokens')));delete f.e.STUDIO_GITHUB_APP_PRIVATE_KEY;assert.equal(oauthStatus(f.e).github,false);const response=callbackPage(new Request(host+'/studio/external/callback/github-install?installation_id=spoofed'));assert.match(await response.text(),/fj-github-install/);});

test('Realistic GitHub creation 403 falls back to fresh public README repository and selected-only installation, exactly one provider setup',async()=>{
 const f=await setup('missing',true),r=await f.api('publish',f.publish);
 assert.equal(r.status,'repository_creation_required');assert.equal(r.repository,'alice-example/test-site');
 assert.equal(new URL(r.repositoryUrl).origin,'https://github.com');assert.equal(new URL(r.repositoryUrl).pathname,'/new');assert.equal(new URL(r.repositoryUrl).searchParams.get('name'),'test-site');
 assert.equal(r.installationUrl,'https://github.com/apps/fj-studio-test-app/installations/new');
 assert.doesNotMatch(JSON.stringify(r),/ghu_|ghs_/);
 const d={...f.publish,ticket:r.ticket};
 assert.equal((await f.api('resume',d)).status,'repository_creation_required');
 await assert.rejects(()=>f.api('resume',d,{...user,sub:'attacker'}),{status:409});
 await assert.rejects(()=>f.api('resume',{...d,slug:'wrong-site'}),{status:409});
 f.newRepo({created_at:'2020-01-01T00:00:00Z'});await assert.rejects(()=>f.api('resume',d),{status:409});
 f.newRepo({private:true});await assert.rejects(()=>f.api('resume',d),{status:409});
 f.newRepo();assert.equal((await f.api('resume',d)).status,'installation_required');
 f.setMode('all');assert.equal((await f.api('resume',d)).status,'installation_required');
 assert(!f.calls.some(([u])=>u.endsWith('/access_tokens')));
 f.setMode('selected');const out=await f.api('resume',d);
 assert.equal(out.status,'published');assert.equal(out.connectionRevoked,true);assert.equal(out.repositoryTokenRevoked,true);
 imageHTML(f.html());assert.equal(f.calls.filter(([u])=>u.endsWith('/user/repos')).length,1);assert.equal(f.calls.filter(([u,o])=>u.endsWith('/pages')&&o.method==='POST').length,1);
 await assert.rejects(()=>f.api('resume',d),{status:409});
});
test('Guided repository with existing unrelated files never receives a write; scoped access revoked',async()=>{
 const f=await setup('selected',true),r=await f.api('publish',f.publish);f.newRepo();f.setUnsafe(true);
 await assert.rejects(()=>f.api('resume',{...f.publish,ticket:r.ticket}),{status:409});
 assert(!f.calls.some(([u,o])=>o.method==='PUT'));assert(!f.calls.some(([u,o])=>u.endsWith('/pages')&&o.method==='POST'));
 assert(f.calls.some(([u,o])=>u.endsWith('/installation/token')&&o.method==='DELETE'));assert(f.calls.some(([u,o])=>u.endsWith('/applications/Iv1.testgithub/token')&&o.method==='DELETE'));
});


test('Explicit fresh reconnect publishes only selected untouched repository via one atomic non-force commit',async()=>{
 const f=await setup('selected',true);f.newRepo({created_at:new Date(Date.now()-3600000).toISOString()});
 const d={...f.publish,reconnectExisting:true};
 const out=await f.api('publish',d);assert.equal(out.status,'published');assert.equal(out.connectionRevoked,true);assert.equal(out.repositoryTokenRevoked,true);assert(f.refChanged());imageHTML(f.html());
 assert(!f.calls.some(([u,o])=>u.endsWith('/user/repos')||o.method==='PUT'));assert.equal(f.calls.filter(([u,o])=>o.method==='PATCH').length,1);await assert.rejects(()=>f.api('publish',d),{status:409});
});
test('Explicit fresh reconnect fails closed for stale, private, forked, foreign, modified, Pages-active, broad or inaccessible repository',async()=>{
 for(const [mode,extra,fault,unsafe,status] of [
 ['selected',{created_at:new Date(Date.now()-25*3600000).toISOString()},'',false,409],['selected',{private:true},'',false,409],['selected',{fork:true},'',false,409],['selected',{owner:{type:'User',login:'other'}},'',false,409],['selected',{},'readme',false,409],['selected',{},'commit',false,409],['selected',{},'pages',false,409],['selected',{},'',true,409],['all',{},'',false,403],['selected',{},'other-repo',false,403],['missing',{},'',false,403],['selected',{},'permissions',false,403]]){
  const f=await setup(mode,true);f.newRepo(extra);f.setReconnectFault(fault);f.setUnsafe(unsafe);
  await assert.rejects(()=>f.api('publish',{...f.publish,reconnectExisting:true}),{status});
  assert(!f.calls.some(([u,o])=>o.method==='PUT'||o.method==='PATCH'||u.endsWith('/user/repos')||u.endsWith('/git/trees')||u.endsWith('/pages')&&o.method==='POST'));assert(!f.refChanged());
 }
});
test('Reconnect commit preparation failure and concurrent branch changes never expose partial content',async()=>{
 for(const fault of ['commit-fail','race']){
  const f=await setup('selected',true);f.newRepo();f.setReconnectFault(fault);await assert.rejects(()=>f.api('publish',{...f.publish,reconnectExisting:true}),{status:fault==='race'?409:502});assert(!f.refChanged());assert(!f.calls.some(([u,o])=>o.method==='PATCH'||u.endsWith('/pages')&&o.method==='POST'));assert(f.calls.some(([u,o])=>u.endsWith('/installation/token')&&o.method==='DELETE'));
 }
});
