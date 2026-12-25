import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,project,owner,pub,host} from './studio-fixture.mjs';
import {FREE_TERMS,FREE_VERSION} from './studio.mjs';
import {readFileSync} from 'node:fs';
test('free policy, terms, verified identity, immutable ownership, retry, scheduling and isolation',async()=>{
 const {e,w,sql,publish,approve,api,view}=fixture();
 assert(readFileSync(new URL('commerce.example.toml',import.meta.url),'utf8').includes('PUBLISH_TERMS_TEXT = "'+FREE_TERMS+'"'));
 const info=await(await api('one')).json();assert.equal(info.firstPageFree,true);assert.equal(info.termsVersion,FREE_VERSION);
 assert.match(info.termsText,/No scheduled expiry/);
 for(const uid of [null,'unverified'])assert.equal((await publish(uid,'no')).status,401);
 assert.equal((await publish('one','stale',{acceptedTermsVersion:'free-pilot-v1'})).status,400);
 const data=await(await publish('one','free-one')).json();
 assert.deepEqual(data,{status:'published',url:pub+'/s/free-one'});
 assert.equal((await publish('one','free-one')).status,200);
 assert.equal((await publish('other','free-one')).status,409);
 assert.equal((await publish('one','free-one',{project:{...project,name:'Changed'}})).status,409);
 assert.equal((await publish('one','second',{ownerPublishing:true,free_slot:1,uid:owner})).status,503);
 assert.equal((await api('one')).status,200);
 assert.equal((await(await api('one')).json()).freePageURL,data.url);
 assert.equal((await(await api('other')).json()).freePageURL,null);
 assert.equal((await(await api(null)).json()).freePageURL,null);
 sql.exec("UPDATE studio_sites SET published_at=1500000000");
 const before=sql.prepare('SELECT * FROM studio_sites').all();
 await w.scheduled({},e);
 assert.deepEqual(sql.prepare('SELECT * FROM studio_sites').all(),before);
 assert.equal((await view('free-one')).status,200);assert.equal((await view('free-one','POST')).status,404);
 assert.equal((await view('unknown')).status,404);
 sql.exec("UPDATE studio_sites SET state='suspended'");
 assert.equal((await view('free-one')).status,404);
 assert.equal((await publish('one','free-one')).status,409);
 assert.equal(sql.prepare("SELECT count(*) n FROM merchant_orders").get().n,0);
});
test('legacy active pages survive cutoff, lapsed and suspended sites do not resurface',async()=>{
 const {sql,view,e,now,publish,api}=fixture();
 for(const [slug,age,state] of [['active',30*86400,'published'],['expired',32*86400,'published'],['suspended',80,'suspended'],['reserved',0,'reserved']]){
  sql.prepare('INSERT INTO studio_sites(id,uid,slug,project,terms_version,free_slot,state,created_at,published_at) VALUES(?,?,?,?,?,1,?,?,?)')
   .run(slug,slug,slug,JSON.stringify(project),'free-pilot-v1',state,now-age,age?now-age:null);
 }
 const snap=sql.prepare('SELECT * FROM studio_sites').all();
 assert.equal((await view('active')).status,200);
 for(const slug of ['expired','suspended','reserved'])assert.equal((await view(slug)).status,404);
 assert.deepEqual(sql.prepare('SELECT * FROM studio_sites').all(),snap);
 e.FREE_PAGE_SINCE='0';assert.equal((await view('active')).status,404);
 assert.equal((await publish('missing','unconfigured')).status,503);
 e.FREE_PAGE_SINCE=String(now-60);e.PUBLISH_TERMS_TEXT='Unreviewed free terms must not be shown.';
 assert.equal((await(await api('new')).json()).publicationReady,false);
 assert.equal((await publish('new','wrongterms')).status,503);
});
test('bounded owner grants without changing annual contracts, account cap and full fallback',async()=>{
 const {e,api,publish,view,sql,submit}=fixture(3);
 assert.equal((await(await api(owner)).json()).ownerPublishing,true);
 assert.equal((await(await api('member')).json()).ownerPublishing,false);
 for(const slug of ['first','second','third']){
  assert.equal((await publish(owner,slug)).status,200);
  assert.equal((await view(slug)).status,200);
 }
 assert.equal((await(await api('another')).json()).capacityFull,true);
 assert.equal((await publish(owner,'fourth')).status,409);
 assert.equal((await publish('another','fourth')).status,409);
 assert.equal((await submit('another','fourth')).status,409);
 assert.equal((await publish(owner,'second')).status,200);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM merchant_orders").get().n,0);
 sql.exec("UPDATE studio_sites SET published_at=1500000000");
 assert.equal((await view('first')).status,200);assert.equal((await view('second')).status,200);
 sql.exec("UPDATE studio_sites SET state='suspended' WHERE slug='second'");
 assert.equal((await view('second')).status,404);
 sql.exec("UPDATE studio_sites SET terms_version='paid-annual' WHERE slug='third'");
 assert.equal((await view('third')).status,404);
 assert.equal((await publish(owner,'third')).status,409);
 e.MUSEUM_OWNER_UID='member';
 assert.equal((await(await api('member')).json()).ownerPublishing,false);
 assert.equal((await publish(owner,'blocked')).status,503);
 const larger=fixture(25);
 for(let i=0;i<20;i++)assert.equal((await larger.publish(owner,'owner-'+i)).status,200);
 assert.equal((await larger.publish(owner,'too-many')).status,409);
 assert.equal((await(await larger.api(owner)).json()).capacityFull,true);
});
test('simultaneous requests, disabled routes, abuse checks, no false success on failed verification',async()=>{
 const {e,publish,api,sql,view,approve}=fixture();
 assert.equal((await publish('one','unsafe',{project:{...project,description:'https://outside.example/'}})).status,400);
 assert.equal((await publish('one','unsafe',{project:{...project,notes:'not public'}})).status,400);
 await Promise.all(['a1','a2'].map(slug=>publish('one',slug)));
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM studio_sites").get().n,1);
 e.PUBLICATION_PROBE={fetch:async()=>Response.json({verified:false})};
 const pending=await publish('two','beta');assert.equal(pending.status,202);
 assert.equal((await pending.json()).url,undefined);
 e.PUBLICATION_ENABLED='false';assert.equal((await view('beta')).status,503);
});
