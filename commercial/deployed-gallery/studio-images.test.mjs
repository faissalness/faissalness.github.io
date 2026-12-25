import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';import {deflateSync} from 'node:zlib';
import {studioImage,render,renderExport,STUDIO_IMAGE_LIMITS} from './asset-overrides/studio/hosted-view.mjs';
import {validate} from './studio.mjs';import {fixture,project,owner,host} from './studio-fixture.mjs';
const rasters=JSON.parse(readFileSync(new URL('./tests/images.json',import.meta.url),'utf8'));
const urls=Object.fromEntries(Object.entries(rasters).map(([m,b64])=>[m,'data:image/'+m+';base64,'+b64]));
function png(w,h){let rng=123;const raw=Buffer.alloc((3*w+1)*h);for(let y=0;y<h;y++)for(let x=1;x<3*w+1;x++){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;raw[y*(3*w+1)+x]=rng&255;}function chunk(tag,data){const header=Buffer.alloc(8);header.writeUInt32BE(data.length);header.write(tag,4);let crc=0xffffffff;for(const byte of Buffer.concat([header.subarray(4),data])){crc^=byte;for(let z=0;z<8;z++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const tail=Buffer.alloc(4);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([header,data,tail]);}
const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=2;return 'data:image/png;base64,'+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
const data=p=>({slug:'test-site',pageCount:1,project:p});
test('canonical bounded static raster, matching MIME, dimension limits, no remote/SVG/metadata/trailing payload',()=>{
 for(const url of Object.values(urls)){assert.equal(studioImage(url,'photo'),url);assert.equal(studioImage(url,'logo'),url);}
 for(const bad of ['https://outside.example/a.png','data:image/svg+xml;base64,PHN2Zz4=','data:image/png;base64,AA==',urls.png.replace('image/png','image/jpeg'),urls.png+'A',urls.png.replace('base64,','base64,\n'),urls.png.slice(0,-4),png(1201,1),png(120,120),png(1,1201)])assert.equal(studioImage(bad,'photo'),null);
 assert.equal(studioImage(png(513,1),'logo'),null);assert.equal(studioImage(png(61,61),'logo'),null);
 assert.equal(STUDIO_IMAGE_LIMITS.photo.bytes,32768);assert.equal(STUDIO_IMAGE_LIMITS.logo.bytes,8192);
 const corrupt=Buffer.from(rasters.png,'base64');corrupt[35]^=1;assert.equal(studioImage('data:image/png;base64,'+corrupt.toString('base64'),'photo'),null);
 const jpeg=Buffer.from(rasters.jpeg,'base64');const exif=Buffer.concat([jpeg.subarray(0,2),Buffer.from([255,225,0,6,65,66,67,68]),jpeg.subarray(2)]);assert.equal(studioImage('data:image/jpeg;base64,'+exif.toString('base64'),'photo'),null);
 const marked=Buffer.concat([Buffer.from(rasters.jpeg,'base64'),Buffer.from('trailing')]);assert.equal(studioImage('data:image/jpeg;base64,'+marked.toString('base64'),'photo'),null);
 for(const bad of [null,12,'https://x.example/a.png',urls.png.replace('image/png','image/webp')])assert.throws(()=>validate(data({...project,photo:bad})),{status:400});
 const original=validate(data(project));assert.deepEqual(validate(data({...project,photo:'',logo:''})),original);
 const lengthy={...project,photo:png(100,100),logo:png(48,48),blocks:Array.from({length:30},()=>({title:'Long',body:'x'.repeat(1500)}))};assert(studioImage(lengthy.photo,'photo'));assert(studioImage(lengthy.logo,'logo'));assert.throws(()=>validate(data(lengthy)),{status:413});
});
test('FJ actual isolated publish/readback, image-only CSP, no injected badge/footer, old rows and named assistant',async()=>{
 const {e,w,sql,publish,view}=fixture();
 const draft={...project,industry:'personal',photo:urls.jpeg,logo:urls.webp,botName:'Guide'};
 for(const slug of ['old-page','new-page'])assert.equal((await publish(owner,slug,slug==='new-page'?{project:draft}:{})).status,200);
 const r=await view('new-page'),html=await r.text();assert.equal(r.status,200);assert.equal(html,render(draft,'new-page'));assert.match(r.headers.get('Content-Security-Policy'),/img-src data:/);assert.match(html,/studio-photo" width="\d+" height="\d+"/);assert.match(html,/studio-logo" width="\d+" height="\d+"/);assert(html.includes(urls.jpeg));assert(html.includes(urls.webp));assert.match(html,/Ask Guide/);
 for(const page of [html,await(await view('old-page')).text(),renderExport(validate(data(draft)),{id:'x_'+'a'.repeat(32),name:'Guide'})])assert.doesNotMatch(page,/User-generated website|No payment, login or account verification forms|<p class="badge">|>personal</);
 const s=await(await w.fetch(new Request(host+'/bot/status?site=new-page'),e)).json();assert.equal(s.site.name,'Guide');assert.doesNotMatch(JSON.stringify(s),/base64|data:image/);
 let prompt='';
 Object.assign(e,{BOT_AI_ENABLED:'true',BOT_FREE_PLAN_REVIEWED:'true',AI:{run:async(model,opt)=>{prompt=JSON.stringify(opt.messages);return {choices:[{message:{content:'Public info'},finish_reason:'stop'}]}}}});
 const ask=await w.fetch(new Request(host+'/bot/ask?site=new-page',{method:'POST',headers:{Authorization:'Bearer synthetic-visitor',Origin:host,'Content-Type':'application/json'},body:JSON.stringify({mode:'chat',consent:true,question:'Tell me about this website'})}),e);
 assert.equal(ask.status,200);assert.match(prompt,/Test page|Public info/);assert.doesNotMatch(prompt,/base64|data:image/);
 const stored=JSON.parse(sql.prepare("SELECT project FROM studio_sites WHERE slug='new-page'").get().project);assert.equal(stored.photo,urls.jpeg);assert.equal(stored.logo,urls.webp);
 assert.equal((await publish(owner,'new-page',{project:draft})).status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_sites').get().n,2);
 assert.equal((await publish(owner,'bad-page',{project:{...project,photo:'https://outside.example/image'}})).status,400);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM studio_sites').get().n,2);assert.equal(sql.prepare('SELECT COUNT(*) n FROM merchant_orders').get().n,0);
});

test('actual larger valid body (>32 KiB) uses only bounded project routes, no image payload in exported assistant snapshot',async()=>{
 const {e,w,sql,publish}=fixture();
 const photo=png(100,100),logo=png(48,48),big={...project,photo,logo,botName:'Guide'};
 assert(studioImage(photo,'photo'));assert(studioImage(logo,'logo'));
 const direct=await publish(owner,'large-pic',{project:big});assert.equal(direct.status,200);
 const snapshotReq=new Request(host+'/studio/export-bot?siteKey=drop-large-pic',{method:'POST',headers:{Authorization:'Bearer synthetic-user',Origin:host,'Content-Type':'application/json'},body:JSON.stringify({operation:'save',confirm:true,revision:0,project:{...project,botName:'Guide'}})});
 const profile=await (await w.fetch(snapshotReq,e)).json();assert.match(profile.id,/^x_[a-f0-9]{32}$/);
 assert.doesNotMatch(sql.prepare('SELECT snapshot FROM studio_export_bot_sites').get().snapshot,/base64|data:image/);
 Object.assign(e,{STUDIO_DROP_READY:'true',STUDIO_OAUTH_SEAL_KEY:'test-only-key-for-encryption-1234567890123456789'});
 const body=JSON.stringify({accepted:true,pageCount:1,slug:'large-pic',project:big,bot:profile.id});assert(body.length>32768&&body.length<98304);
 const oldFetch=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async(url)=>{calls++;assert(String(url).includes('/provisioning/previews/challenge'));return Response.json({success:true,result:{challengeToken:'synthetic-provider-challenge-token',seed:Buffer.alloc(32,23).toString('base64url'),k:3,g:7}})};
  const req=(path,bodyData)=>new Request(host+path,{method:'POST',headers:{Authorization:'Bearer synthetic-user',Origin:host,'Content-Type':'application/json'},body:bodyData});
  const result=await w.fetch(req('/studio/external/oauth/drop/start',body),e);assert.equal(result.status,200);assert.equal((await result.json()).status,'challenge');assert.equal(calls,1);
  assert.equal((await w.fetch(req('/quote',body),e)).status,413);
 }finally{globalThis.fetch=oldFetch}
});
