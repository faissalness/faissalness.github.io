import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {makeWorker} from './worker.mjs';
import {createHash} from 'node:crypto';
import {FREE_VERSION,FREE_TERMS,validate,publicFacts} from './studio.mjs';
import renderer from './public-worker.mjs';
export const host='https://fj-studio-commerce.jimyass.workers.dev',pub='https://fj-studio-public.jimyass.workers.dev';
export const owner=readFileSync(new URL('./starter.mjs',import.meta.url),'utf8').match(/u\.sub==='([A-Za-z0-9]+)'/)[1];
export const project={version:1,theme:'orbit',language:'en',name:'Test page',tagline:'Hello',blocks:[{title:'Services',body:'Public info'}]};
export function fixture(cap=10){
 const sql=new DatabaseSync(':memory:');
 for(const f of readdirSync(new URL('./migrations/',import.meta.url)).sort())sql.exec(readFileSync(new URL('migrations/'+f,import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>{const meta=sql.prepare(q).run(...a);return {success:true,meta}}})})};
 const w=makeWorker({authenticate:async uid=>({sub:uid,email_verified:uid!=='unverified'})});
 const now=Math.floor(Date.now()/1000);
 const e={COMMERCE_DB:db,COMMERCE_ORIGIN:host,PUBLICATION_ORIGIN:pub,PUBLICATION_ENABLED:'true',STUDIO_ENABLED:'true',HOSTING_REVIEWED:'true',STUDIO_MAX_SITES:String(cap),PUBLISH_TERMS_VERSION:FREE_VERSION,PUBLISH_TERMS_TEXT:FREE_TERMS,FREE_PAGE_SINCE:String(now-60),MUSEUM_OWNER_UID:owner};
 const view=(slug,method='GET')=>renderer.fetch(new Request(pub+'/s/'+slug,{method}),e);
 e.PUBLICATION_PROBE={fetch:async req=>{
  const {url,siteId,projectRevision}=await req.json();assert.equal(new URL(url).origin,pub);
  const r=await renderer.fetch(new Request(url),e);
  return Response.json({url,siteId,...projectRevision?{projectRevision:r.headers.get('X-FJ-Project-Revision')}:{},verified:r.ok&&(!projectRevision||r.headers.get('X-FJ-Project-Revision')===projectRevision)&&r.headers.get('X-FJ-Publication-ID')===siteId&&r.headers.get('Content-Security-Policy').includes("form-action 'none'")});
 }};
 const api=(uid,body)=>w.fetch(new Request(host+'/studio/'+(body?'publish':'status'),{method:body?'POST':'GET',headers:{Origin:host,...(body?{'Content-Type':'application/json'}:{}),...(uid?{Authorization:'Bearer '+uid}:{})},body:body?JSON.stringify(body):undefined}),e);
 const publish=(uid,slug,extra={})=>api(uid,{slug,pageCount:1,project,acceptedTermsVersion:uid===owner?'owner-open-v2':FREE_VERSION,...extra});
 const review=(uid,body,origin=host)=>w.fetch(new Request(host+'/studio/reviews',{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',...uid?{Authorization:'Bearer '+uid}:{}},body:body?JSON.stringify(body):undefined}),e);
 const submit=(uid,slug,extra={})=>review(uid,{operation:'request',confirm:true,acceptedTermsVersion:FREE_VERSION,pageCount:1,project,slug,...extra});
 const approve=async(uid,slug,extra={})=>{
  const requested=await submit(uid,slug,extra);
  if(!requested.ok)return requested;
  return review(owner,{operation:'approve',confirm:true,id:(await requested.json()).id});
 };
 return {sql,db,w,e,api,view,publish,now,review,submit,approve};
}

// Local fixtures only. Provider upload tests carry real, bound scoped assistant IDs.
export function seedExportProfile(f,uid,key,draft=project){const id='x_'+createHash('sha256').update(uid+':'+key).digest('hex').slice(0,32);const p=validate({slug:'export',pageCount:1,project:{...draft,botName:'Site Assistant'}});const snap=JSON.stringify(publicFacts(p));f.sql.prepare('INSERT INTO studio_export_bot_sites(uid,site_key,public_id,snapshot,revision,changed,day,saves) VALUES(?,?,?,?,1,1,1,1)').run(uid,key,id,snap);return id;}
