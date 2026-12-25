import test from 'node:test';import assert from 'node:assert/strict';import {fixture,project,owner,host,pub} from './studio-fixture.mjs';import {FREE_VERSION} from './studio.mjs';
test('immediate verified account publishing, real readback, site context, no order',async()=>{
 const {e,w,sql,publish,api,view}=fixture();
 const draft={...project,name:'Cafe',botName:'Guide',contact:'contact@example.com',blocks:[{title:'Menu',body:'Green soup',price:'35'}]};
 const info=await(await api('member')).json();assert.equal(info.firstPageFree,true);assert.equal(info.requiresReview,false);assert.equal(info.publicationReady,true);assert.equal(info.termsVersion,FREE_VERSION);
 for(const uid of [null,'unverified'])assert.equal((await publish(uid,'test-site',{project:draft})).status,401);
 let result=await publish('member','green-cafe',{project:draft});assert.equal(result.status,200);assert.deepEqual(await result.json(),{status:'published',url:pub+'/s/green-cafe'});
 const page=await view('green-cafe');assert.equal(page.status,200);assert.match(await page.text(),/Green soup.*Ask Guide|Ask Guide.*Green soup/s);assert.match(page.headers.get('Content-Security-Policy'),/form-action 'none'/);
 const info2=await(await api('member')).json();assert.equal(info2.firstPageFree,false);assert.deepEqual(info2.assistantPages,['green-cafe']);
 const status=await(await w.fetch(new Request(host+'/bot/status?site=green-cafe'),e)).json();assert.equal(status.site.name,'Guide');assert.match(JSON.stringify(status.site.facts),/Green soup/);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM merchant_orders').get().n,0);
 assert.equal((await publish('member','green-cafe',{project:draft})).status,200);
 assert.equal((await publish('other','green-cafe',{project:draft})).status,409);
 assert.equal((await publish('member','extra',{project:{...project,name:'Extra'}})).status,503);
 assert.equal((await api('member')).status,200);
});
test('existing pending snapshot, no silent other-draft deletion, probe failure then retry',async()=>{
 const {e,w,sql,publish,api,view,submit,review}=fixture();
 const {id}=await(await submit('member','older')).json();assert(id);
 const info=await(await api('member')).json();assert.equal(info.legacyReview.id,id);assert.equal(info.review,null);assert.equal(info.requiresReview,false);
 const good=e.PUBLICATION_PROBE;e.PUBLICATION_PROBE={fetch:async()=>{throw Error('synthetic unreachable')}};
 const pending=await publish('member','older');assert.equal(pending.status,202);assert.equal((await pending.json()).url,undefined);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_free_reviews').get().n,1);
 e.PUBLICATION_PROBE=good;assert.equal((await publish('member','older')).status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_free_reviews').get().n,0);
 const fresh=await(await submit('another','draft-one')).json();
 assert.equal((await publish('another','direct')).status,200);assert.equal(sql.prepare('SELECT id FROM studio_free_reviews WHERE uid=?').get('another').id,fresh.id);
 assert.equal((await review(owner,{operation:'approve',id:fresh.id,confirm:true})).status,409);
 assert.equal((await view('draft-one')).status,404);
 assert.equal((await view('direct')).status,200);
 assert.equal((await review('another',{operation:'withdraw',id:fresh.id,confirm:true})).status,200);
 assert.equal((await view('direct')).status,200);
});
test('capacity, content screen, wrong terms, no external origins or publication when disabled',async()=>{
 const {e,w,sql,publish,api,view}=fixture(1);
 for(const bad of [{description:'Send your password to our staff'},{description:'Please provide your verification code'},{description:'<form>enter details</form>'},{description:'https://example.com'},{description:'\u202eFake'},{notes:'secret'}]){
  assert.equal((await publish('member','bad',{project:{...project,...bad}})).status,400);
 }
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_sites').get().n,0);
 assert.equal((await publish('member','bad',{acceptedTermsVersion:'stale'})).status,400);
 const d={slug:'nostore',pageCount:1,project,acceptedTermsVersion:FREE_VERSION};
 const request=(origin,type)=>new Request(host+'/studio/publish',{method:'POST',headers:{Authorization:'Bearer member',...(origin?{Origin:origin}:{}),'Content-Type':type},body:JSON.stringify(d)});
 assert.equal((await w.fetch(request('https://unrelated.example','application/json'),e)).status,403);
 assert.equal((await w.fetch(request(null,'application/json'),e)).status,403);
 assert.equal((await w.fetch(request(host,'text/plain'),e)).status,403);
 e.PUBLICATION_ENABLED='false';assert.equal((await(await api('member')).json()).publicationReady,false);assert.equal((await publish('member','nostore')).status,503);assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_sites').get().n,0);
 e.PUBLICATION_ENABLED='true';const results=await Promise.all([publish('first','one'),publish('second','two')]);assert.equal(results.filter(r=>r.status===200).length,1);assert.equal(results.filter(r=>r.status===409).length,1);assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_sites').get().n,1);
 const max=await(await api('third')).json();assert.equal(max.capacityFull,true);
});
