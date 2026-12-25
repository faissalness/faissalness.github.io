import {test} from 'node:test';
import {readFileSync as imageFixtureRead} from 'node:fs';
const rasters=JSON.parse(imageFixtureRead(new URL('./tests/images.json',import.meta.url),'utf8'));
const imageFields={photo:'data:image/jpeg;base64,'+rasters.jpeg,logo:'data:image/png;base64,'+rasters.png};
const imageHTML=html=>{assert(html.includes(imageFields.photo));assert(html.includes(imageFields.logo));assert.match(html,/studio-photo/);assert.match(html,/studio-logo/);assert.doesNotMatch(html,/User-generated website|No payment, login or account verification forms|<p class="badge">/)};
import assert from 'node:assert/strict';
import {fixture,host,project,seedExportProfile} from './studio-fixture.mjs';
import {externalHost} from './external-hosts.mjs';
const owner={sub:'u1',email_verified:true,email:'user@example.com'};
const payload={accepted:true,pageCount:1,slug:'test-site',project:{...project,...imageFields},bot:true};
function setup(){const f=fixture(),calls=[]; f.e.STUDIO_EXTERNAL_BOOMURL='true';let label='',content='';
 const network=async(url,o)=>{calls.push({url,method:o.method});const data=o.body?JSON.parse(o.body):{};
  if(url.endsWith('/keys/request')){assert.deepEqual(data,{email:owner.email});return Response.json({sent:true})}
  if(url.endsWith('/keys')&&o.method==='POST'){assert.equal(data.code,'123456');label=data.label;return Response.json({key:'boom_sk_abc123456789xyz'})}
  if(url.endsWith('/keys')&&o.method==='GET')return Response.json({keys:[{id:'other',label:'existing'},{id:'new-key',label}]});
  if(url.endsWith('/keys/new-key')){assert.equal(o.method,'DELETE');return Response.json({revoked:true})}
  if(url.endsWith('/sites/test-site')&&o.method==='GET')return Response.json({exists:false});
  if(url.endsWith('/sites/test-site')&&o.method==='PUT'){content=data.files['index.html'];return Response.json({url:'https://test-site.boomurl.me/'},{status:201})}
  if(url==='https://test-site.boomurl.me/')return new Response(content,{headers:{'Content-Type':'text/html'}});
  throw Error('Unexpected mocked request '+url);
 };
 const ids={boom:seedExportProfile(f,owner.sub,'boomurl-test-site'),pages:seedExportProfile(f,owner.sub,'pages-test-site')};
 const api=(path,body,user=owner,origin=host,fetcher=network)=>externalHost(new Request(host+'/studio/external/'+path,{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body?.bot===true?{...body,bot:ids[path.startsWith('pages/')?'pages':'boom']}:body)}:{})}),f.e,user,r=>r.json(),fetcher);
 return {...f,api,calls,content:()=>content};}
test('direct publishing verifies a code, builds a static export, validates live host, revokes just the temporary key',async()=>{const f=setup();const r=await f.api('boomurl/request',payload);assert.equal(r.status,'code_sent');const p=await f.api('boomurl/publish',{...payload,challenge:r.challenge,code:'123456'});assert.deepEqual(p,{status:'published',url:'https://test-site.boomurl.me/',temporaryKeyRevoked:true});assert.match(f.content(),/Test page/);imageHTML(f.content());assert.match(f.content(),/Ask Site Assistant/);assert.doesNotMatch(f.content(),/user@example.com|boom_sk_|123456/);assert.equal(f.calls.filter(x=>x.method==='DELETE').length,1);const row=f.sql.prepare('SELECT * FROM studio_external_attempts').get();assert.doesNotMatch(JSON.stringify(row),/user@example.com|boom_sk_|123456/);await assert.rejects(()=>f.api('boomurl/publish',{...payload,challenge:r.challenge,code:'123456'}),{status:409});});
test('reject missing consent, unverified user, cross-origin, notes, cooldown, changed draft and cross-user challenge',async()=>{const f=setup();await assert.rejects(()=>f.api('boomurl/request',{...payload,accepted:false}),{status:400});await assert.rejects(()=>f.api('boomurl/request',payload,{...owner,email_verified:false}),{status:401});await assert.rejects(()=>f.api('boomurl/request',payload,owner,'https://evil.example'),{status:403});await assert.rejects(()=>f.api('boomurl/request',{...payload,project:{...project,notes:'private'}}),{status:400});const r=await f.api('boomurl/request',payload);await assert.rejects(()=>f.api('boomurl/request',payload),{status:429});await assert.rejects(()=>f.api('boomurl/publish',{...payload,challenge:r.challenge,code:'123456',project:{...project,name:'Changed'}}),{status:409});await assert.rejects(()=>f.api('boomurl/publish',{...payload,challenge:r.challenge,code:'123456'},{...owner,sub:'u2'}),{status:409});assert.equal(f.calls.length,1);});
test('status gated, route is not forwarded to studio publish, no live requests',async()=>{const f=fixture();const r=await f.w.fetch(new Request(host+'/studio/external/status'),f.e);assert.deepEqual(await r.json(),{boomurl:false,pages:false,verified:false,connections:{pages:false,netlify:false,github:false,drop:false,firebase:false,neocities:false,gitlab:false}});});
test('Cloudflare Pages creates new project, scopes asset JWT to asset requests, uploads matching manifest, verifies content',async()=>{
 const f=setup();f.e.STUDIO_EXTERNAL_PAGES='true';f.e.STUDIO_OAUTH_SEAL_KEY='synthetic-key-for-pages-readback-only-not-a-real-credential';let available=false;const accountId='a'.repeat(32),token='cf_test_'+('x'.repeat(40)),jwt='test.upload.jwt',d={...payload,accountId,token};
 let html='',hash='',calls=[];const network=async(url,o)=>{calls.push(url);const path=new URL(url).pathname;
  if(url==='https://test-site.pages.dev/')return new Response(available?html:'<html>Placeholder</html>',{headers:{'Content-Type':'text/html'}});
  assert.equal(new URL(url).hostname,'api.cloudflare.com');assert.equal(o.headers.Authorization,'Bearer '+(path.startsWith('/client/v4/pages/assets/')?jwt:token));
  const data=o.body instanceof FormData?o.body:o.body?JSON.parse(o.body):undefined;
  if(path.endsWith('/projects/test-site')&&o.method==='GET')return Response.json({success:false},{status:404});
  if(path.endsWith('/projects')&&o.method==='POST'){assert.deepEqual(data,{name:'test-site',production_branch:'main'});return Response.json({success:true,result:{subdomain:'test-site.pages.dev'}})}
  if(path.endsWith('/upload-token'))return Response.json({success:true,result:{jwt}});
  if(path.endsWith('/check-missing')){hash=data.hashes[0];assert.match(hash,/^[a-f0-9]{32}$/);return Response.json({success:true,result:[hash]})}
  if(path.endsWith('/assets/upload')){assert.equal(data[0].key,hash);assert.equal(data[0].metadata.contentType,'text/html');html=Buffer.from(data[0].value,'base64').toString('utf8');assert.match(html,/fj-publication/);imageHTML(html);assert.doesNotMatch(html,/cf_test_|user@example.com/);return Response.json({success:true,result:{successful_key_count:1,unsuccessful_keys:[]}})}
  if(path.endsWith('/upsert-hashes')){assert.deepEqual(data,{hashes:[hash]});return Response.json({success:true})}
  if(path.endsWith('/deployments')){assert.equal(data.get('branch'),'main');assert.deepEqual(JSON.parse(data.get('manifest')),{'/index.html':hash});return Response.json({success:true,result:{id:'mock-id'}})}
  throw Error('Unexpected mocked request '+url);
 };
 const accepted=await f.api('pages/publish',d,owner,host,network);assert.equal(accepted.status,'provider_accepted');assert(!('url' in accepted));assert.equal(accepted.revokeToken,true);assert.match(accepted.verificationTicket,/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);assert.equal(calls.length,8);
 f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');available=true;
 const {verifyExternal}=await import('./external-verification.mjs');
 const out=await verifyExternal(new Request(host+'/studio/external/verify',{method:'POST',headers:{Origin:host,'Content-Type':'application/json'},body:JSON.stringify({ticket:accepted.verificationTicket})}),f.e,owner,r=>r.json(),network);
 assert.deepEqual(out,{status:'published',url:'https://test-site.pages.dev/'});assert.equal(calls.length,9);assert.equal(calls.filter(u=>u.endsWith('/deployments')).length,1);assert.doesNotMatch(JSON.stringify(f.sql.prepare('SELECT * FROM studio_external_attempts').get()),/cf_test_|user@example.com/);
 await assert.rejects(()=>f.api('pages/publish',d,owner,host,network),{status:429});
});
test('Cloudflare existing project is not overwritten; provider placeholder cannot be called published',async()=>{
 const f=setup();f.e.STUDIO_EXTERNAL_PAGES='true';const d={...payload,accountId:'a'.repeat(32),token:'c'.repeat(40)};let calls=0;
 await assert.rejects(()=>f.api('pages/publish',d,owner,host,async()=>{calls++;return Response.json({success:true,result:{subdomain:'test-site.pages.dev'}})}),{status:409});assert.equal(calls,1);
 const g=setup();const r=await g.api('boomurl/request',payload);const fetcher=async(url,o)=>{
 if(url.endsWith('/keys')&&o.method==='POST')return Response.json({key:'boom_sk_abc123456789xyz'});
 if(url.endsWith('/keys')&&o.method==='GET')return Response.json({keys:[]});
 if(url.endsWith('/test-site')&&o.method==='GET')return Response.json({exists:false});
 if(url.endsWith('/test-site')&&o.method==='PUT')return Response.json({url:'https://test-site.boomurl.me/'},{status:201});
 return new Response('<html>Placeholder</html>',{headers:{'Content-Type':'text/html'}});
 };
 const result=await g.api('boomurl/publish',{...payload,challenge:r.challenge,code:'123456'},owner,host,fetcher);assert.equal(result.status,'provider_accepted');assert.equal(result.temporaryKeyRevoked,false);assert(!('url' in result));
});
