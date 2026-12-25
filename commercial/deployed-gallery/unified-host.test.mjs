import assert from 'node:assert/strict';import test from 'node:test';
import {makeWorker} from './worker.mjs';import {safeSignInNext} from './sign-in-next.mjs';import {isFrequencyPath} from './frequency-bridge.mjs';
const host='https://fj-studio-commerce.jimyass.workers.dev',w=makeWorker({authenticate:async()=>null});
test('public Home asset, exact safe old buyer return, VIP legacy fallback',async()=>{
 const e={COMMERCE_ORIGIN:host,ASSETS:{fetch:async r=>new Response('<h1>Home</h1>',{headers:{'Content-Type':'text/html'}})}};
 assert.match(await(await w.fetch(new Request(host+'/'),e)).text(),/Home/);
 for(const target of ['/studio/?step=publish','/starter-pack/','/museum/?slot=2','/content-admin/','/bot/?site=valid-slug']){
  const r=await w.fetch(new Request(host+'/?next='+encodeURIComponent(target)),e);
  assert.equal(r.status,302);assert.equal(new URL(r.headers.get('Location')).pathname,'/sign-in/');assert.equal(new URL(r.headers.get('Location')).searchParams.get('next'),target);
 }
 for(const target of ['https://evil.invalid','//evil.invalid','/api/users/register','/\\evil.invalid','/%2f%2fevil.invalid','/sign-in/'])assert.equal(safeSignInNext(target),'/studio/');
 const bad=await w.fetch(new Request(host+'/?next=%2Fmuseum%2F&next=%2Fshop%2F'),e);assert.equal(new URL(bad.headers.get('Location')).searchParams.get('next'),'/studio/');
 const vip=await w.fetch(new Request(host+'/vip-09/?x=y'),e);assert.equal(vip.headers.get('Location'),'https://faissalness.github.io/vip-09/?x=y');
 assert.match(await(await w.fetch(new Request(host+'/vip-09/'),{...e,VIP_CANONICAL_READY:'true'})).text(),/Home/);
 assert.equal((await w.fetch(new Request(host+'/commercial/worker.mjs'),e)).status,404);
});
test('frequency exact namespace, preserved method/query/Bearer/origin/body, no cookie/CORS/cache exposure',async()=>{
 let calls=0;
 const e={COMMERCE_ORIGIN:host,FREQUENCY_API:{fetch:async r=>{
  calls++;assert.equal(r.url,'https://fj-api.jimyass.workers.dev/api/equb/groups?limit=1');assert.equal(r.method,'POST');assert.equal(r.headers.get('Authorization'),'Bearer synthetic');assert.equal(r.headers.get('Origin'),host);assert.equal(await r.text(),'{"example":true}');assert.equal(r.headers.get('Cookie'),null);
  return new Response('{"error":"Access denied"}',{status:401,headers:{'Content-Type':'application/json','Set-Cookie':'bad=1','Access-Control-Allow-Origin':'*','Cache-Control':'public,max-age=60'}})
 }}};
 const r=await w.fetch(new Request(host+'/api/equb/groups?limit=1',{method:'POST',headers:{Authorization:'Bearer synthetic',Origin:host,'Content-Type':'application/json',Cookie:'do-not-forward=1'},body:'{"example":true}'}),e);
 assert.equal(r.status,401);assert.equal(r.headers.get('Set-Cookie'),null);assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);assert.match(r.headers.get('Cache-Control'),/no-store/);
 for(const path of ['/api/unknown','/api/equb/%2fescape','/api/equb/%5cescape','/api/admin/%00']){assert.equal(isFrequencyPath(path),false);assert.equal((await w.fetch(new Request(host+path),e)).status,404)}
 assert.equal((await w.fetch(new Request(host+'/api/equb/groups',{headers:{Origin:'https://evil.invalid'}}),e)).status,403);
 assert.equal((await w.fetch(new Request(host+'/api/equb/groups'),{COMMERCE_ORIGIN:host})).status,503);assert.equal(calls,1);
});
