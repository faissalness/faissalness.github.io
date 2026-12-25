import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,project,host} from './studio-fixture.mjs';
import {handleBot} from './bot.mjs';
const draft={...project,botName:'Mira',contact:'public@example.org',phone:'+46701234567'};
const save=(override={},revision=0)=>({operation:'save',confirm:true,revision,project:{...draft,...override}});
const disable=revision=>({operation:'disable',confirm:true,revision});
function setup(){
 const app=fixture(1),{w,e}=app;
 const manage=(uid,body,origin=host,key=null)=>w.fetch(new Request(host+'/studio/export-bot'+(key!==null?'?siteKey='+encodeURIComponent(key):''),{method:body?'POST':'GET',headers:{...uid?{Authorization:'Bearer '+uid}:{},...origin?{Origin:origin}:{},'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),e);
 const read=id=>w.fetch(new Request(host+'/bot/status?site='+id),e);
 return {...app,manage,read};
}
test('Verified owner, consent, bounded body, no URLs, no invented owner or private fields',async()=>{
 const {manage,sql}=setup();
 for(const who of [null,'unverified']){
  assert.equal((await manage(who)).status,401);
  assert.equal((await manage(who,save())).status,401);
 }
 for(const origin of ['https://example.org',null])assert.equal((await manage('a',save(),origin)).status,403);
 for(const invalid of [{...save(),confirm:false},{...save(),uid:'other'},save({notes:'private'}),save({botName:'FJ Admin'}),save({description:'https://bad.example'}),save({botName:''}),save({blocks:[{body:'x',url:'https://example.org'}]})]){
  assert.equal((await manage('a',invalid)).status,400);
 }
 for(const n of [17,25])assert.equal((await manage('a',save({blocks:Array(n).fill({body:'x'.repeat(1500)})}))).status,413);
 assert.equal(sql.prepare('select count(*) n from studio_export_bots').get().n,0);
});
test('Independent links despite full hosting, public-only data, isolated account and revocation',async()=>{
 const {manage,read,sql,approve}=setup();
 assert.equal((await approve('owner','occupied')).status,200);
 const first=await(await manage('alice',save({contact:'private-invalid',phone:'private-invalid',whatsapp:'private-invalid'}))).json();
 assert.match(first.id,/^x_[0-9a-f]{32}$/);
 const r=await read(first.id);assert.equal(r.headers.get('cache-control'),'no-store');
 const data=await r.json();assert.deepEqual(Object.keys(data.site),['name','site','facts','independent']);
 assert.doesNotMatch(JSON.stringify(data),/alice|private-invalid|owner|revision|uid/);
 assert.equal((await manage('bob',disable(1))).status,409);
 assert.deepEqual(await(await manage('bob')).json(),{id:null,name:'',site:'',revision:0});
 assert.equal((await manage('alice',save({},1))).status,429);
 sql.exec("UPDATE studio_export_bots SET changed=1");
 const updated=await(await manage('alice',save({name:'New name'},1))).json();
 assert.equal(updated.id,first.id);assert.equal((await(await read(first.id)).json()).site.site,'New name');
 assert.equal((await manage('alice',save({name:'New name'},2))).status,200);
 assert.equal((await manage('alice',disable(1))).status,409);
 sql.exec("UPDATE studio_export_bots SET saves=12,changed=1");
 assert.equal((await manage('alice',save({},2))).status,429);
 assert.equal((await manage('alice',disable(2))).status,200);
 assert.equal(sql.prepare('select snapshot from studio_export_bots').get().snapshot,null);
 assert.equal((await read(first.id)).status,404);
 assert.equal((await manage('alice',save({},3))).status,429);
 sql.exec("UPDATE studio_export_bots SET day=0");
 const second=await(await manage('alice',save({},3))).json();
 assert.notEqual(second.id,first.id);assert.equal((await read(second.id)).status,200);assert.equal((await read(first.id)).status,404);
 assert.equal(sql.prepare('SELECT count(*) n FROM studio_sites').get().n,1);
 assert.equal(sql.prepare('SELECT count(*) n FROM merchant_orders').get().n,0);
});
test('Atomic slot cap including disabled profiles',async()=>{
 const {manage,sql}=setup();
 for(let i=0;i<99;i++)assert.equal((await manage('user'+i,save())).status,200);
 const attempts=await Promise.all(['a','b'].map(uid=>manage(uid,save())));
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
 assert.equal((await manage('user0',disable(1))).status,200);
 assert.equal((await manage('new',save())).status,409);
 assert.equal(sql.prepare('select count(*) n from studio_export_bots').get().n,100);
});
test('Independent assistant shares consent and AI budget, never crosses tenant contexts',async()=>{
 const {manage,e,sql}=setup();
 const ids=await Promise.all(['orange','green'].map(async color=>(await(await manage(color,save({name:color+' Bakery'}))).json()).id));
 let input,calls=0,searches=0;
 Object.assign(e,{BOT_AI_ENABLED:'true',BOT_FREE_PLAN_REVIEWED:'true',AI:{run:async(model,opt)=>{calls++;input=JSON.stringify(opt.messages);return {choices:[{message:{content:'Fixture reply [1]'},finish_reason:'stop'}]}}}});
 const ask=(id,extra={},offset=0,user='viewer',origin=host)=>handleBot(new Request(host+'/bot/ask?site='+id,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+user,'Content-Type':'application/json'},body:JSON.stringify({mode:'chat',consent:true,question:'About this bakery',...extra})}),e,{verifyFirebaseIdToken:async token=>({sub:token,email_verified:token!=='pending'}),now:()=>1810000000+offset,fetcher:async url=>{
  const q=new URL(url);assert.equal(q.origin,'https://en.wikipedia.org');
  assert.equal(q.searchParams.get('gsrsearch'),'About this bakery');
  searches++;
  return Response.json({query:{pages:[{pageid:1,title:'Bread',ns:0,extract:'Fixture content.'}]}});
 }});
 const [a,b]=ids;
 assert.equal((await ask(a,{},0,'pending')).status,401);
 assert.equal((await ask(a,{consent:false})).status,400);
 assert.equal((await ask(a,{site:b})).status,400);
 assert.equal((await ask(a,{},0,'visitor','https://third.example')).status,403);
 assert.equal((await ask(a+'&site='+b)).status,403);
 assert.equal((await ask(a)).status,200);assert.match(input,/orange Bakery/);assert.doesNotMatch(input,/green Bakery|public@example|46701234567|public FJ catalog/);
 assert.equal((await ask(b)).status,429);
 assert.equal((await ask(b,{deep:true},20)).status,200);assert.match(input,/green Bakery/);assert.doesNotMatch(input,/orange Bakery/);
 assert.equal((await ask(b,{mode:'general'},40)).status,200);
 assert.equal((await ask(a,{research:true},60)).status,200);assert.equal(searches,1);
 assert.match(input,/Fixture content/);assert.doesNotMatch(input,/orange Bakery|green Bakery|publishedExcerpts/);
 assert.equal(sql.prepare('SELECT count(*) n FROM fj_bot_usage').get().n,5);
 assert.equal((await manage('green',disable(1))).status,200);
 assert.equal((await ask(b,{},80)).status,404);assert.equal(calls,4);
});

test('Dedicated profile per creator+site preserves legacy IDs and never overwrites unrelated pages',async()=>{const {manage,read,sql}=setup();const legacy=await(await manage('owner',save({name:'Legacy snapshot'}))).json();const a=await(await manage('owner',save({name:'Alpha snapshot'}),host,'drop-alpha')).json(),b=await(await manage('owner',save({name:'Beta snapshot'}),host,'github-beta')).json();assert.notEqual(a.id,b.id);assert.notEqual(a.id,legacy.id);assert.equal((await(await read(a.id)).json()).site.site,'Alpha snapshot');assert.equal((await(await read(b.id)).json()).site.site,'Beta snapshot');assert.equal((await(await read(legacy.id)).json()).site.site,'Legacy snapshot');assert.equal((await manage('other',disable(1),host,'drop-alpha')).status,409);assert.equal((await manage('owner',save({},1),host,'invalid?key')).status,400);assert.equal((await manage('owner',save({name:'New Alpha'},1),host,'drop-alpha')).status,429);sql.exec("UPDATE studio_export_bot_sites SET changed=1");const next=await(await manage('owner',save({name:'New Alpha'},1),host,'drop-alpha')).json();assert.equal(next.id,a.id);assert.equal((await(await read(a.id)).json()).site.site,'New Alpha');assert.equal((await(await read(b.id)).json()).site.site,'Beta snapshot');assert.equal((await manage('owner',disable(2),host,'drop-alpha')).status,200);assert.equal((await read(a.id)).status,404);assert.equal((await read(b.id)).status,200);const long='github-'+('a'.repeat(40));assert.equal((await manage('owner',save({name:'Long site'}),host,long)).status,200);});

test('External publication requires the exact owner, provider and slug and unchanged public facts',async()=>{const {manage,db}=setup();const {pageHTML}=await import('./external-hosts.mjs');const owner={sub:'buyer'},a=(await(await manage(owner.sub,save(),host,'pages-alpha')).json()).id,b=(await(await manage(owner.sub,save(),host,'drop-alpha')).json()).id;const d={slug:'alpha',project:draft,bot:a};assert.match(await pageHTML(db,owner,d,'pages'),new RegExp('bot/\\?site='+a));await assert.rejects(()=>pageHTML(db,owner,d,'drop'),{status:409});await assert.rejects(()=>pageHTML(db,{sub:'other'},d,'pages'),{status:409});await assert.rejects(()=>pageHTML(db,owner,{...d,slug:'beta'},'pages'),{status:409});await assert.rejects(()=>pageHTML(db,owner,{...d,bot:true},'pages'),{status:409});await assert.rejects(()=>pageHTML(db,owner,{...d,project:{...draft,name:'Wrong draft'}},'pages'),{status:409});assert.match(await pageHTML(db,owner,{...d,bot:b},'drop'),new RegExp('bot/\\?site='+b));});
