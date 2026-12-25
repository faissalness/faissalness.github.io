import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture,project,host,owner,pub} from './studio-fixture.mjs';
import probe from './probe.mjs';
const raster='data:image/png;base64,'+JSON.parse(readFileSync(new URL('./tests/images.json',import.meta.url),'utf8')).png;
const api=(f,slug,uid,data,origin=host)=>f.w.fetch(new Request(host+'/studio/sites'+(slug?'/'+slug:''),{method:data?'POST':'GET',headers:{Origin:origin,...uid&&{Authorization:'Bearer '+uid},...data&&{'Content-Type':'application/json'}},body:data?JSON.stringify(data):undefined}),f.e);
const read=async(f,slug,uid)=>{const r=await api(f,slug,uid);assert.equal(r.status,200);return r.json()};
const edit=(o,p=o.project)=>({operation:'update',confirm:true,pageCount:1,project:p,projectRevision:o.projectRevision,visibilityRevision:o.site.visibilityRevision});
const vis=(slug,operation,revision)=>({slug,operation,confirm:true,visibilityRevision:revision});
const row=(f,slug)=>f.sql.prepare('SELECT * FROM studio_sites WHERE slug=?').get(slug);
const bot=(f,slug)=>f.w.fetch(new Request(host+'/bot/status?site='+slug),f.e);
test('Owner updates existing FJ slug and same public page byte revision, actual renderer, scoped bot, utilities, logo and photo; never charges',async()=>{
 const f=fixture(2);
 assert.equal((await f.publish('tenant','alpha')).status,200);
 assert.equal((await f.publish(owner,'jimyasset')).status,200);
 const previous=row(f,'alpha'),old=await read(f,'alpha','tenant');
 assert.equal(old.site.canEdit,true);assert.match(old.projectRevision,/^[a-f0-9]{64}$/);assert.equal(old.project.name,project.name);assert(!('uid' in old.site));
 assert.equal((await api(f,'alpha',null)).status,401);assert.equal((await api(f,'alpha','unverified')).status,401);assert.equal((await api(f,'alpha','other')).status,404);assert.equal((await api(f,'alpha',owner)).status,404);
 assert.equal((await api(f,'alpha','other',edit(old))).status,404);assert.equal((await api(f,'alpha','tenant',edit(old),'https://evil.example')).status,403);
 assert.equal((await api(f,'alpha','tenant',{...edit(old),confirm:false})).status,400);
 assert.equal((await api(f,'alpha','tenant',edit(old,{...old.project,notes:'Private never publish'}))).status,400);
 assert.equal((await api(f,'alpha','tenant',edit(old,{...old.project,tagline:'Send your password now'}))).status,400);
 assert.deepEqual(row(f,'alpha'),previous);
 const updated={...old.project,name:'New public title',tagline:'Fresh tagline',photo:raster,logo:raster,botName:'Mira',theme:'lunar',location:'Borås',utilities:{sharePage:true,directions:true}};
 const r=await api(f,'alpha','tenant',edit(old,updated));assert.equal(r.status,200);
 const result=await r.json();assert.equal(result.status,'published');assert.equal(result.url,pub+'/s/alpha');assert.notEqual(result.projectRevision,old.projectRevision);
 const publicR=await f.view('alpha'),html=await publicR.text();assert.equal(publicR.headers.get('X-FJ-Project-Revision'),result.projectRevision);assert.equal(publicR.headers.get('X-FJ-Publication-ID'),previous.id);
 assert.match(html,/New public title/);assert.match(html,/Ask Mira/);assert.match(html,/rel="icon"/);assert.match(html,/studio-photo/);assert.match(html,/Share \/ QR/);assert(html.includes(raster));
 const profile=await(await bot(f,'alpha')).json();assert.equal(profile.site.name,'Mira');assert.equal(profile.site.site,'New public title');assert.doesNotMatch(JSON.stringify(profile),/data:image|_fjEditNonce|botChangedAt/);
 const latest=await read(f,'alpha','tenant');assert.deepEqual(latest.project,updated);assert(!('botChangedAt' in latest.project));assert(!('_fjEditNonce' in latest.project));
 const {project:newBytes,...unchanged}=row(f,'alpha');const {project:oldBytes,...prior}=previous;assert.deepEqual(unchanged,prior);assert.notEqual(newBytes,oldBytes);
 const repeat=await api(f,'alpha','tenant',edit(old,updated));assert.equal(repeat.status,200);assert.equal((await repeat.json()).projectRevision,result.projectRevision);
 assert.equal((await api(f,'alpha','tenant',edit(old,{...old.project,name:'Stale overwrite'}))).status,409);
 assert.equal((await f.publish('tenant','alpha',{project:updated})).status,409);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM studio_sites').get().n,2);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM merchant_orders').get().n,0);
 const ownerDraft=await read(f,'jimyasset',owner);assert.equal((await api(f,'jimyasset',owner,edit(ownerDraft,{...ownerDraft.project,name:'Owner edit'}))).status,200);
 assert.match(await(await f.view('jimyasset')).text(),/rel="icon" type="image\/svg\+xml"/);
});
test('Hidden site stays hidden during update; expired/suspended denied; stale visibility and ABA revisions rejected',async()=>{
 const f=fixture();assert.equal((await f.publish('tenant','alpha')).status,200);
 const initial=await read(f,'alpha','tenant');assert.equal((await api(f,null,'tenant',vis('alpha','unpublish',0))).status,200);
 assert.equal((await api(f,'alpha','tenant',edit(initial,{...initial.project,name:'Stale visibility'}))).status,409);
 const hidden=await read(f,'alpha','tenant');const r=await api(f,'alpha','tenant',edit(hidden,{...hidden.project,name:'Hidden revision'}));assert.equal(r.status,200);assert.equal((await r.json()).status,'hidden');assert.equal((await f.view('alpha')).status,404);assert.equal((await bot(f,'alpha')).status,404);
 assert.equal((await api(f,null,'tenant',vis('alpha','restore',1))).status,200);
 assert.match(await(await f.view('alpha')).text(),/Hidden revision/);
 const changed=await read(f,'alpha','tenant');assert.equal((await api(f,'alpha','tenant',edit(changed,initial.project))).status,200);
 const restored=await read(f,'alpha','tenant');assert.deepEqual(restored.project,initial.project);assert.notEqual(restored.projectRevision,initial.projectRevision);
 assert.equal((await api(f,'alpha','tenant',edit(initial,{...initial.project,name:'ABA attempt'}))).status,409);
 const both=await Promise.all([api(f,'alpha','tenant',edit(restored,{...restored.project,name:'Race one'})),api(f,'alpha','tenant',edit(restored,{...restored.project,name:'Race two'}))]);assert.deepEqual(both.map(r=>r.status).sort(),[200,409]);
 f.sql.exec("UPDATE studio_sites SET free_slot=0,terms_version='paid',hosting_expires_at=1 WHERE slug='alpha'");
 const expired=await read(f,'alpha','tenant');assert.equal(expired.site.canEdit,false);assert.equal((await api(f,'alpha','tenant',edit(expired,{...expired.project,name:'Expired edit'}))).status,409);
 f.sql.exec("UPDATE studio_sites SET state='suspended' WHERE slug='alpha'");
 const suspended=await read(f,'alpha','tenant');assert.equal(suspended.site.canEdit,false);assert.equal((await api(f,'alpha','tenant',edit(suspended))).status,409);
});
test('Real private probe rejects stale project header and returns only exact current revision; pending update retry does not resave',async()=>{
 const f=fixture();assert.equal((await f.publish('tenant','alpha')).status,200);
 const old=await read(f,'alpha','tenant'),before=row(f,'alpha');const genuine=f.e.PUBLICATION_PROBE;
 f.e.PUBLICATION_PROBE={fetch:async req=>{const d=await req.json();return Response.json({verified:true,url:d.url,siteId:d.siteId,projectRevision:old.projectRevision})}};
 const d=edit(old,{...old.project,name:'Saved but probe stale'}),r=await api(f,'alpha','tenant',d);assert.equal(r.status,202);const pending=await r.json();assert.equal(pending.status,'publication_pending');assert(!('url' in pending));
 const saved=row(f,'alpha');assert.notEqual(saved.project,before.project);assert.equal(saved.id,before.id);
 f.e.PUBLICATION_PROBE=genuine;const retry=await api(f,'alpha','tenant',d);assert.equal(retry.status,200);assert.equal((await retry.json()).projectRevision,pending.projectRevision);assert.deepEqual(row(f,'alpha'),saved);
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async (url,opt)=>{assert.equal(opt.redirect,'manual');return f.view('alpha')};
  const check=projectRevision=>probe.fetch(new Request('https://probe.internal/verify',{method:'POST',body:JSON.stringify({url:pub+'/s/alpha',siteId:saved.id,projectRevision})}),f.e);
  assert.equal((await check(old.projectRevision)).status,503);
  assert.equal((await check('bad')).status,400);
  const proven=await check(pending.projectRevision);assert.equal(proven.status,200);assert.equal((await proven.json()).projectRevision,pending.projectRevision);
  assert.equal((await check(undefined)).status,200); // prior publication contract unchanged
 }finally{globalThis.fetch=original}
});

test('Legacy intentionally disabled assistant remains disabled during content update even inside rename cooldown',async()=>{
 const f=fixture();assert.equal((await f.publish('tenant','alpha')).status,200);
 const existing=row(f,'alpha'),stored=JSON.parse(existing.project);stored.botChangedAt=Math.floor(Date.now()/1000);
 f.sql.prepare('UPDATE studio_sites SET project=? WHERE id=?').run(JSON.stringify(stored),existing.id);
 const old=await read(f,'alpha','tenant');assert.equal(old.assistantEnabled,false);assert(!('botName' in old.project));assert(!('botChangedAt' in old.project));
 assert.equal((await bot(f,'alpha')).status,404);
 const d=edit(old,{...old.project,name:'Updated content without assistant'});
 const out=await api(f,'alpha','tenant',d);assert.equal(out.status,200);assert.equal((await out.json()).assistantEnabled,false);
 const page=await(await f.view('alpha')).text();assert.match(page,/Updated content without assistant/);assert.doesNotMatch(page,/Ask Site Assistant/);assert.equal((await bot(f,'alpha')).status,404);
 const after=await read(f,'alpha','tenant');
 assert.equal((await api(f,'alpha','tenant',edit(after,{...after.project,botName:'Mira'}))).status,429);
 assert.equal(JSON.parse(row(f,'alpha').project).botChangedAt,stored.botChangedAt);
});
