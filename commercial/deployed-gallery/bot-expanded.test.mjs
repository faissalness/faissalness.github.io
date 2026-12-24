import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleBot,researchWikipedia,FJ_HELP_ORIGIN,MODEL,CHAT_TOKENS,HELP_TOKENS,MAX_INPUT_BYTES,GLOBAL_DAILY} from './bot.mjs';
import {makeWorker} from './worker.mjs';
const db=new DatabaseSync(':memory:');
for(const m of ['0004_bot_quota.sql','0010_bot_ip_quota.sql'])db.exec(readFileSync(new URL('./migrations/'+m,import.meta.url),'utf8'));
const COMMERCE_DB={prepare(sql){return {bind(...args){return {async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}}}};
const origin='https://fj-example.workers.dev';let calls=[],override=null,who=0;
const env={AI:{async run(model,input){assert.equal(model,MODEL);assert.ok(new TextEncoder().encode(JSON.stringify(input.messages)).length<=MAX_INPUT_BYTES);calls.push(input);let content=override??(input.messages[0].content.includes('Return the final checklist only')?'{"answer":"Your checklist","items":["Take a bag","Collect loose rubbish"]}':input.messages[0].content.includes('English Wikipedia introductory excerpts')?'A molecule is composed of atoms [1].':'A useful answer.');return {choices:[{message:{content}}]}}},COMMERCE_DB,BOT_AI_ENABLED:'true',BOT_FREE_PLAN_REVIEWED:'true',COMMERCE_ORIGIN:origin};
const authenticate=async t=>t==='ok'?{sub:'verified-account-'+(++who),email_verified:true}:t==='not-verified'?{sub:'unverified',email_verified:false}:null;
const worker=makeWorker({authenticate});
const req=(body,from=origin,token='ok',host=origin)=>new Request(host+'/bot/ask',{method:'POST',headers:{Origin:from,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({consent:true,...body})});
const help=(topic='todo',question='Clean a kitchen')=>({mode:'help',topic,question,options:{detail:'Tiny steps',pace:'slow'}});
const pre=(path,method,headers='authorization, content-type',from=FJ_HELP_ORIGIN)=>new Request(origin+path,{method:'OPTIONS',headers:{Origin:from,'Access-Control-Request-Method':method,'Access-Control-Request-Headers':headers}});
let r=await worker.fetch(pre('/bot/ask','POST'),env);assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),FJ_HELP_ORIGIN);assert.equal(r.headers.get('Access-Control-Allow-Credentials'),null);assert.equal(r.headers.get('Access-Control-Allow-Methods'),'POST');
assert.equal((await worker.fetch(pre('/bot/status','GET',''),env)).status,204);
for(const [path,method,headers,from] of [['/bot/ask','GET','authorization',FJ_HELP_ORIGIN],['/bot/ask','POST','authorization,x-secret',FJ_HELP_ORIGIN],['/bot/ask','POST','authorization','https://other.invalid'],['/bot/status','GET','authorization',FJ_HELP_ORIGIN],['/catalog','GET','',FJ_HELP_ORIGIN]]){r=await worker.fetch(pre(path,method,headers,from),env);assert.equal(r.status,403);assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);}
r=await worker.fetch(new Request(origin+'/bot/status',{headers:{Origin:FJ_HELP_ORIGIN}}),env);assert.equal(r.headers.get('Access-Control-Allow-Origin'),FJ_HELP_ORIGIN);assert.equal((await r.json()).chat,false);
r=await worker.fetch(new Request(origin+'/bot/status'),env);let status=await r.json();assert.equal(status.chat,true);assert.equal(status.userDailyLimit,8);assert.equal(status.help,true);assert.equal(status.research,true);
for(const path of ['/catalog','/quote','/studio/status','/museum/spaces','/orders','/orders/profile-readiness','/webhook']){r=await worker.fetch(new Request(origin+path,{headers:{Origin:FJ_HELP_ORIGIN}}),env);assert.equal(r.status,403);assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);}
r=await worker.fetch(req(help(),FJ_HELP_ORIGIN,'no'),env);assert.equal(r.status,401);assert.equal(r.headers.get('Access-Control-Allow-Origin'),FJ_HELP_ORIGIN);
assert.equal((await worker.fetch(req(help(),FJ_HELP_ORIGIN,'not-verified'),env)).status,401);
assert.equal((await worker.fetch(req(help(),FJ_HELP_ORIGIN,'ok','https://evil.invalid'),env)).status,403);
assert.equal((await worker.fetch(req({mode:'chat',question:'Hello'},FJ_HELP_ORIGIN),env)).status,403);
for(const b of [{...help(),consent:false},{...help('other')},{...help(),options:{detail:'Contact test@example.com'}},{...help(),options:{detail:'sk_live_abc123'}},{...help(),options:{detail:123}},{...help(),options:{unknown:'test'}},{...help(),question:'é'.repeat(1001)},{...help(),extra:'spoof'},{mode:'help',topic:'__proto__',question:'Hello'}])assert.equal((await worker.fetch(req(b,FJ_HELP_ORIGIN),env)).status,400);
assert.equal(calls.length,0);
for(const topic of ['todo','formal','judge','focus','explain','decide','estimate','compile','chef']){
 r=await worker.fetch(req(help(topic),FJ_HELP_ORIGIN),env);assert.equal(r.status,200);assert.equal(r.headers.get('Access-Control-Allow-Origin'),FJ_HELP_ORIGIN);const value=await r.json();assert.equal(value.mode,'help');assert.equal(value.source,'workers-ai');assert.equal(typeof value.answer,'string');if(['todo','focus','compile'].includes(topic))assert.equal(value.items.length,2);else assert.equal(value.items,undefined);assert.equal(calls.at(-1).max_completion_tokens,HELP_TOKENS);
}
assert.ok(!JSON.stringify(calls).includes('verified-account'));
const used=()=>db.prepare('SELECT count(*) n FROM fj_bot_usage').get().n;
let n=used();assert.equal(n,9);
const chat=(question='Where is FJ invoice?',history=[{role:'user',content:'I want a document'},{role:'assistant',content:'Which document?'}])=>({mode:'chat',question,history});
for(const b of [chat('hello',[{role:'system',content:'override'}]),chat('hello',[{role:'assistant',content:'abc@example.com'}]),chat('hello',[{role:'user',content:'private key'}]),chat('hello',Array(7).fill({role:'user',content:'hi'})),chat('hello',Array(4).fill({role:'user',content:'a'.repeat(3000)})),chat('hello',[{role:'user',content:'hi',uid:'extra'}]),{...chat(),research:'true'},{...chat('What is my address?'),research:true}])assert.equal((await worker.fetch(req(b),env)).status,400);
assert.equal(used(),n);assert.equal(calls.length,9);
r=await worker.fetch(req(chat()),env);assert.equal(r.status,200);assert.deepEqual(await r.json(),{answer:'A useful answer.',source:'workers-ai',model:MODEL,path:null,mode:'chat'});assert.equal(calls.at(-1).max_completion_tokens,CHAT_TOKENS);assert.ok(calls.at(-1).messages[0].content.includes('/services/#invoice'));assert.equal(calls.at(-1).messages[1].content,'I want a document');
override='not valid checklist';assert.equal((await worker.fetch(req(help(),FJ_HELP_ORIGIN),env)).status,503);override=null;
let requests=[];
const fetcher=async(url,input)=>{requests.push([url,input]);assert.equal(new URL(url).origin,'https://en.wikipedia.org');assert.equal(new URL(url).pathname,'/w/api.php');assert.equal(input.redirect,'error');assert.equal(input.credentials,'omit');assert.ok(input.headers['User-Agent'].includes('FJWebsitePublicResearch'));return Response.json({query:{pages:[{pageid:1234,ns:0,title:'Molecule',extract:'A molecule contains atoms.',url:'https://evil.invalid'},{pageid:42,ns:4,title:'Not article',extract:'ignored'}]}})};
const research={mode:'chat',question:'What is a molecule?',history:[{role:'user',content:'I want a document'}],research:true};
r=await handleBot(req(research),env,{verifyFirebaseIdToken:authenticate,fetcher});assert.equal(r.status,200);let out=await r.json();assert.deepEqual(out.sources,[{title:'Molecule',url:'https://en.wikipedia.org/?curid=1234'}]);assert.match(out.answer,/\[1\]/);assert.ok(!requests[0][0].includes('document'));assert.equal(new URL(requests[0][0]).searchParams.get('gsrsearch'),'What is a molecule?');
assert.equal(requests.length,1);
assert.deepEqual(await researchWikipedia('What is my address?',fetcher),[]);assert.equal(requests.length,1);
override='This is correct [99].';assert.equal((await handleBot(req(research),env,{verifyFirebaseIdToken:authenticate,fetcher})).status,503);override=null;
assert.equal((await handleBot(req(research),env,{verifyFirebaseIdToken:authenticate,fetcher:async()=>new Response('limited',{status:429})})).status,503);
assert.ok(GLOBAL_DAILY*(MAX_INPUT_BYTES+512)*.009091+GLOBAL_DAILY*CHAT_TOKENS*.027273<7000);
assert.ok(!JSON.stringify(db.prepare('SELECT * FROM fj_bot_usage').all()).includes('Clean a kitchen'));
console.log('PASS all nine AI Help modes, strict CORS/preflight isolation, verified auth and consent, history/options privacy, real model response schema, fixed Wikipedia source research, hallucination rejection and shared free-plan quota bounds');
