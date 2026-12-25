import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,project,host,pub,seedExportProfile} from './studio-fixture.mjs';
import {render,renderExport} from './asset-overrides/studio/hosted-view.mjs';
import {createVCard,cleanUtilities,publicLocation} from './asset-overrides/studio/site-utilities.mjs';
import {clean,publicProject,createPage} from './asset-overrides/studio/studio.js';
import {validate} from './studio.mjs';
import {siteShareRoute,shareQr} from './site-share.mjs';
import {recordExternalPublication} from './site-message-links.mjs';

const utility={saveContact:true,sharePage:true,printFriendly:true,directions:true};
const sample={...project,name:'Café Äthiopien አዲስ',tagline:'Menu',description:'Welcome',contact:'public@example.com',phone:'+46 (70) 1234567',whatsapp:'+251911223344',location:'Sveavägen 14, Borås',currency:'SEK',blocks:[{title:'Coffee',body:'Freshly brewed',price:'35'}],utilities:utility};

function decodedCard(html){
 const match=html.match(/data:text\/vcard;charset=utf-8;base64,([A-Za-z0-9+/=]+)/);
 return match?Buffer.from(match[1],'base64').toString('utf8'):'';
}
test('Utilities default absent; only true booleans persist through clean, public project and server validation',()=>{
 const old=clean(project),oldPublic=publicProject(project);assert(!('utilities' in old));assert(!('utilities' in oldPublic));
 assert.deepEqual(cleanUtilities({sharePage:'true',saveContact:false,printFriendly:true,evil:true}),{printFriendly:true});
 assert.deepEqual(publicProject({...sample,notes:'PRIVATE-DO-NOT-PUBLISH'}).utilities,utility);
 assert(!('notes' in publicProject({...sample,notes:'PRIVATE-DO-NOT-PUBLISH'})));
 assert.deepEqual(validate({slug:'cafe',pageCount:1,project:publicProject(sample)}).utilities,utility);
 for(const bad of [{sharePage:'true'},{saveContact:1},{other:true},[],null,{directions:{}}])assert.throws(()=>validate({slug:'cafe',pageCount:1,project:{...project,utilities:bad}}),/Invalid public website tools/);
 assert(!('utilities' in validate({slug:'cafe',pageCount:1,project:{...project,utilities:{sharePage:false}}})));
});
test('Old, disabled and unverified export pages have no added visitor tools; opted-in vCard stays inert and public-only',()=>{
 const old=render(project,'old');assert.equal(old,render({...project,utilities:{sharePage:false,directions:false}},'old'));
 assert.doesNotMatch(old,/site-utilities|site-share|data:text\/vcard|@media print/);
 const html=render({...sample,notes:'PRIVATE-DO-NOT-PUBLISH',uid:'secret-user'},'cafe');
 assert.match(html,/download="contact.vcf"/);assert.match(html,/Share \/ QR/);assert.match(html,/site-share\/\?site=cafe#directions/);assert.match(html,/@media print/);
 assert.doesNotMatch(html,/<script\b|<form\b|<iframe\b|PRIVATE-DO-NOT-PUBLISH|secret-user|openstreetmap\.org/);
 const v=decodedCard(html);assert.match(v,/FN:Café Äthiopien አዲስ/);assert.match(v,/EMAIL;TYPE=INTERNET:public@example.com/);assert.match(v,/TEL;TYPE=VOICE:\+46701234567/);assert.match(v,/TEL;TYPE=CELL:\+251911223344/);assert.doesNotMatch(v,/PRIVATE|Sveavägen|owner|uid|NOTE:/i);
 const bad=render({...sample,contact:'a@example.com\r\nX-BAD:evil',phone:'123',whatsapp:'bad'},'cafe');assert.doesNotMatch(bad,/data:text\/vcard/);
 const card=createVCard('A\r\nEMAIL:evil; comma, slash\\','ok@example.org','46701234567');
 assert.match(card,/FN:A\\nEMAIL:evil\\; comma\\, slash\\\\/);assert.equal((card.match(/\r\nEMAIL;TYPE=INTERNET:/g)||[]).length,1);
 assert.equal(createVCard('A','','',''),'');
 assert.equal(publicLocation('https://bad.example/'),'');
 for(const line of createVCard('አ'.repeat(80),'public@example.com').split('\r\n'))assert(Buffer.byteLength(line)<=75);
 const draft=clean(sample),id='x_'+('a'.repeat(32)),manual=renderExport(draft,{name:'Guide',id});
 assert.match(manual,/Share using your browser/);assert.doesNotMatch(manual,/site-share\/\?site=/);
 const verifiedIntent=renderExport(draft,{name:'Guide',id,shareEligible:true});
 assert.match(verifiedIntent,new RegExp('site-share/\\?site='+id));
 assert.doesNotMatch(createPage({...sample,notes:'PRIVATE-NOTES'},false),/PRIVATE-NOTES|site-share\/\?site=/);
});
test('Hosted share action is exact, verified, opt-in and fail-closed on unpublish, expiry and arbitrary parameters',async()=>{
 const f=fixture();assert.equal((await f.publish('alice','cafe',{project:publicProject(sample)})).status,200);
 const endpoint=host+'/site-share/?site=cafe';
 const response=await f.w.fetch(new Request(endpoint),f.e);
 assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.match(response.headers.get('Content-Security-Policy'),/default-src 'none'/);
 const body=await response.text();assert.match(body,/Public address/);assert.match(body,new RegExp(pub+'/s/cafe'));assert.match(body,/data:image\/svg\+xml;base64/);assert.match(body,/openstreetmap\.org\/search\?query=Sveav%C3%A4gen%2014%2C%20Bor%C3%A5s/);assert.doesNotMatch(body,/public@example|alice|<script|<form/);
 for(const u of [host+'/site-share/?site=https://evil.example/',host+'/site-share/?site=cafe&url=https://evil.example/',host+'/site-share/?site=cafe&site=other',host+'/site-share/?site=x_'+('a'.repeat(32)),host+'/site-share/',host+'/site-share/?site=cafe%2F..'])assert.equal((await f.w.fetch(new Request(u),f.e)).status,404,u);
 assert.equal((await f.w.fetch(new Request(endpoint,{method:'POST'}),f.e)).status,404);
 f.sql.prepare("UPDATE studio_sites SET owner_hidden_at=? WHERE slug='cafe'").run(f.now);
 assert.equal((await f.w.fetch(new Request(endpoint),f.e)).status,404);
 assert.equal((await f.publish('bob','default',{project})).status,200);
 assert.equal((await f.w.fetch(new Request(host+'/site-share/?site=default'),f.e)).status,404);
 assert.equal((await f.publish('carol','map-only',{project:publicProject({...sample,utilities:{directions:true}})})).status,200);
 const mapOnly=await(await f.w.fetch(new Request(host+'/site-share/?site=map-only'),f.e)).text();
 assert.match(mapOnly,/Open map/);assert.doesNotMatch(mapOnly,/data:image\/svg\+xml|Save QR|Public address/);
});
test('Independent share requires exact verified provider proof; direction flag and marker checks are independent',async()=>{
 const f=fixture(),id=seedExportProfile(f,'alice','netlify-cafe',sample),scope=host+'/site-share/?site='+id;
 const make=marker=>'<html><head><meta name="fj-publication" content="'+marker+'"></head><body>sample</body></html>';
 const marker='a'.repeat(64),other='b'.repeat(64);let seen=[],revealed=marker;
 const fetcher=async(url,opt)=>{seen.push([url,opt]);if('cache' in opt)throw Error("The 'cache' field on 'RequestInitializerDict' is not implemented.");return new Response(make(revealed),{headers:{'Content-Type':'text/html'}})};
 const get=()=>siteShareRoute(new Request(scope),f.e,fetcher);
 assert.equal((await get()).status,404);assert.equal(seen.length,0);
 const actual='https://cafe.netlify.app/';
 assert.equal(await recordExternalPublication(f.db,'alice',id,'netlify','cafe',actual,marker,true,false,sample.name,'SECRET-DIRECTION'),true);
 const r=await get();assert.equal(r.status,200);
 const body=await r.text();assert.match(body,/https:\/\/cafe\.netlify\.app\//);assert.match(body,/Save QR/);assert.doesNotMatch(body,/SECRET-DIRECTION|Open map|alice|fj-publication|a{64}/);
 assert.equal(seen.length,1);assert.equal(seen[0][0],actual);assert.equal(seen[0][1].redirect,'error');
 const opt=seen[0][1],headers=new Headers(opt.headers);assert.equal(opt.method,'GET');assert.equal(opt.credentials,'omit');assert(!('cache' in opt));assert.equal(headers.get('Cache-Control'),'no-cache, no-store, max-age=0');assert.equal(headers.get('Pragma'),'no-cache');assert.equal(headers.get('Authorization'),null);assert.equal(headers.get('Cookie'),null);assert.equal(opt.cf.cacheTtlByStatus['100-599'],-1);
 revealed=other;assert.equal((await get()).status,404);revealed=marker;
 assert.equal(await recordExternalPublication(f.db,'alice',id,'netlify','cafe',actual,marker,false,true,sample.name,sample.location),true);
 const map=await(await get()).text();assert.match(map,/Open map/);assert.doesNotMatch(map,/Save QR/);
 assert.equal(await recordExternalPublication(f.db,'bob',id,'netlify','cafe','https://evil.example/',marker,true,true,'Other','Other'),false);
 f.sql.prepare('UPDATE studio_export_bot_sites SET public_id=NULL,snapshot=NULL WHERE public_id=?').run(id);
 assert.equal((await get()).status,404);
});
test('QR generation has bounded length, quiet zone, plain numeric path and no external images',()=>{
 const q=shareQr('https://example.net/my-page');assert(q);assert.equal(q.matrix.length,41);assert.match(q.svg,/viewBox="0 0 49 49"/);assert.match(q.svg,/fill="#fff"/);assert.doesNotMatch(q.svg,/script|href|foreignObject/);
 assert.equal(shareQr('x'.repeat(107)),null);
});
