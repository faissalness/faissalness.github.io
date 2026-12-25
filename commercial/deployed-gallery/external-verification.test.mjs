import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,host} from './studio-fixture.mjs';
import {settleVerification,expireExternalVerification} from './external-verification.mjs';
const actor={sub:'u1',email_verified:true},key='synthetic-readback-only-not-a-real-secret-key-123456789';
const marker='a'.repeat(64),exp=()=>Math.floor(Date.now()/1000)+3600,url='https://test-site.pages.dev/';
const target=(provider='pages',urlValue=url)=>({provider,slug:'test-site',marker,url:urlValue});
const noPage=()=>new Response('placeholder',{headers:{'Content-Type':'text/html'}});
const good=()=>new Response('<html><head><meta name="fj-publication" content="'+marker+'"></head></html>',{headers:{'Content-Type':'text/html'}});
function setup(){const f=fixture();f.e.STUDIO_OAUTH_SEAL_KEY=key;return f;}
const call=(f,ticket,uid='u1',origin=host,extra={})=>f.w.fetch(new Request(host+'/studio/external/verify',{method:'POST',headers:{Origin:origin,...uid&&{Authorization:'Bearer '+uid},'Content-Type':'application/json'},body:JSON.stringify({ticket,...extra})}),f.e);
test('Readback ticket contains only opaque accepted target and owner; actual worker no replay, wrong UID/key/origin/tampering, expiry and rate caps',async()=>{
 const f=setup();const accepted=await settleVerification(f.e,actor,async()=>noPage(),target());
 assert.equal(accepted.status,'provider_accepted');assert(!('url' in accepted));assert.doesNotMatch(JSON.stringify(accepted),/pages\.dev|claimToken/);
 const stored=f.sql.prepare('SELECT * FROM studio_external_verifications').get();
 assert.deepEqual(Object.keys(stored),['id','uid','expires','checked_at','checks']);assert.equal(stored.checks,0);
 const ticket=accepted.verificationTicket,orig=globalThis.fetch;let calls=0,mode='no';
 try{
  globalThis.fetch=async(u,opt)=>{calls++;assert.equal(u,url);assert.equal(opt.method,'GET');assert.equal(opt.redirect,'error');assert(!opt.headers);return mode==='yes'?good():noPage();};
  for(const uid of [null,'unverified'])assert.equal((await call(f,ticket,uid)).status,401);
  assert.equal((await call(f,ticket,'other')).status,409);assert.equal((await call(f,ticket,'u1','https://evil.example')).status,403);
  assert.equal((await call(f,ticket,'u1',host,{url:'http://127.0.0.1/'})).status,400);
  const tampered=ticket.slice(0,20)+(ticket[20]==='a'?'b':'a')+ticket.slice(21);assert.equal((await call(f,tampered)).status,409);
  f.e.STUDIO_OAUTH_SEAL_KEY='rotated-'+key;assert.equal((await call(f,ticket)).status,409);f.e.STUDIO_OAUTH_SEAL_KEY=key;
  assert.equal((await(await call(f,ticket)).json()).status,'provider_accepted');assert.equal(calls,0);
  f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
  assert.equal((await(await call(f,ticket)).json()).status,'provider_accepted');assert.equal(calls,1);
  assert.equal((await(await call(f,ticket)).json()).status,'provider_accepted');assert.equal(calls,1);
  mode='yes';f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
  const r=await call(f,ticket);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.deepEqual(await r.json(),{status:'published',url});assert.equal(calls,2);
  f.sql.exec('UPDATE studio_external_verifications SET checks=12,checked_at=0');assert.equal((await call(f,ticket)).status,409);assert.equal(calls,2);
  f.sql.exec('UPDATE studio_external_verifications SET expires=1');await expireExternalVerification(f.e);assert.equal(f.sql.prepare('SELECT count(*) n FROM studio_external_verifications').get().n,0);assert.equal((await call(f,ticket)).status,409);assert.equal(calls,2);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM merchant_orders').get().n,0);
 }finally{globalThis.fetch=orig}
});
test('Every provider target constrained; all exact markers and URLs confirmed without forwarding auth or redirect',async()=>{
 for(const [provider,address] of [['pages',url],['pages','https://test-site-abc.pages.dev/'],['netlify','https://test-site.netlify.app/'],['github','https://alice.github.io/test-site/'],['boomurl','https://boomurl.me/test-site'],['boomurl','https://test-site.boomurl.me/'],['drop','https://test-site.temporary.workers.dev/']]){
  const f=setup(),p={...target(provider,address),...provider==='drop'?{claimUrl:'https://dash.cloudflare.com/claim-preview?claimToken=synthetic-secret-claim-token',expires:exp()}:{}};
  const accepted=await settleVerification(f.e,actor,async()=>noPage(),p);assert.equal(accepted.status,'provider_accepted');assert(!('url' in accepted));assert(!('claimUrl' in accepted));
  f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
  const orig=globalThis.fetch;try{globalThis.fetch=async(u,opt)=>{assert.equal(u,address);assert.equal(opt.method,'GET');assert.equal(opt.redirect,'error');assert(!opt.headers);return good()};const out=await(await call(f,accepted.verificationTicket)).json();assert.equal(out.url,address);assert.equal(out.status,provider==='drop'?'preview':'published');if(provider==='drop'){assert.equal(out.claimUrl,p.claimUrl);assert.equal(out.expires,p.expires)}}finally{globalThis.fetch=orig}
 }
 for(const p of [target('pages','https://127.0.0.1/'),target('pages','https://other.pages.dev/'),target('pages','https://test-site.pages.dev.evil.example/'),target('pages','https://user@test-site.pages.dev/'),target('pages','https://test-site.pages.dev/?secret=x'),target('github','https://alice.github.io/other/'),target('netlify','https://test-site.netlify.app/#x'),target('boomurl','https://boomurl.me/test-site/other'),{...target('drop','https://test-site.temp.workers.dev/'),claimUrl:'https://evil.example/claim-preview?claimToken=synthetic-secret-claim-token',expires:exp()}])await assert.rejects(()=>settleVerification(setup().e,actor,async()=>{throw Error('Network forbidden')},p),{status:502});
});
test('Netlify private-by-default production deploy stays unverified and exposes only exact project setting handoff',async()=>{
 const f=setup(),address='https://test-site.netlify.app/',settings='https://app.netlify.com/projects/test-site/configuration/general/#project-visibility',p=target('netlify',address),orig=globalThis.fetch;
 let calls=0,mode='private';
 const fetcher=async(u,o)=>{calls++;assert.equal(u,address);assert.equal(o.method,'GET');assert.equal(o.redirect,'error');assert(!o.headers);return mode==='private'?new Response('Login Redirect',{status:401,headers:{'Content-Type':'text/html'}}):mode==='ready'?good():noPage();};
 const pending=await settleVerification(f.e,actor,fetcher,p);
 assert.equal(pending.status,'provider_accepted');assert.equal(pending.accessRequired,true);assert.equal(pending.managementUrl,settings);assert(!('url' in pending));assert.equal(calls,1);
 try{
  globalThis.fetch=fetcher;
  assert.equal((await call(f,pending.verificationTicket,'other')).status,409);assert.equal(calls,1);
  f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
  const restricted=await (await call(f,pending.verificationTicket)).json();assert.equal(restricted.accessRequired,true);assert.equal(restricted.managementUrl,settings);assert(!('url' in restricted));assert.equal(calls,2);
  mode='placeholder';f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
  const wait=await (await call(f,pending.verificationTicket)).json();assert.equal(wait.status,'provider_accepted');assert(!('url' in wait));assert.equal(calls,3);
  mode='ready';f.sql.exec('UPDATE studio_external_verifications SET checked_at=0');
  assert.deepEqual(await (await call(f,pending.verificationTicket)).json(),{status:'published',url:address});assert.equal(calls,4);
 }finally{globalThis.fetch=orig}
 const other=await settleVerification(setup().e,actor,async()=>new Response('Restricted',{status:401}),target());assert(!other.accessRequired);assert(!('managementUrl' in other));assert(!('url' in other));
});
