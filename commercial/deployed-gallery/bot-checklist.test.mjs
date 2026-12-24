import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {checklist,handleBot,MODEL,HELP_TOKENS,FJ_HELP_ORIGIN} from './bot.mjs';
const expected=['Find an empty tray.','Move loose pens into the tray.','Wipe the desk surface.'];
for(const raw of [JSON.stringify({answer:'Ready',items:expected}),JSON.stringify(expected),'```json\n'+JSON.stringify({items:expected})+'\n```','```markdown\n'+expected.map(s=>'- '+s).join('\n')+'\n```',expected.map((s,i)=>`${i+1}. ${s}`).join('\n'),'**Study desk checklist**\n'+expected.map(s=>'- [ ] '+s).join('\n'),'Here are three small steps:\n'+expected.map(s=>'• '+s).join('\n')+'\n\nTake your time.','<|channel>thought\nPRIVATE REASONING MUST NOT BE RETURNED<channel|>'+expected.map(s=>'- '+s).join('\n')])assert.deepEqual(checklist(raw)?.items,expected,raw);
assert.equal(checklist(JSON.stringify(expected),'length').partial,true);
assert.deepEqual(checklist('- Put the book in your bag.').items,['Put the book in your bag.']);
assert.deepEqual(checklist(expected.map(s=>'- '+s).join('\n')+'\n- Organize the remaining un','length'),{answer:'Partial checklist. Add any remaining steps.',items:expected,partial:true});
assert.deepEqual(checklist(expected.map(s=>'- '+s).join('\n')+'\n- Organize the remaining…'),{answer:'Partial checklist. Add any remaining steps.',items:expected,partial:true});
for(const bad of ['I should think of a detailed plan, but no concrete actions were provided.','{"items":["Find an empty tray.", "Move pens', '```json\n{"items":["Find a tray",]}\n```','{"items":[{"text":"Find an empty tray"}]}','- Step 1\n- Step 2','<think>unfinished reasoning\n- Find an empty tray\n- Move pens','<|channel>thought\n- Find an empty tray\n- Move pens','Private reasoning<channel|>\n- Find an empty tray\n- Move pens',Array(25).fill('- Clear the desk.').join('\n'),'- '+ 'a'.repeat(401),'- Find an empty tray.\n- Pick the remaining…'])assert.equal(checklist(bad),null,bad.slice(0,100));
const db=new DatabaseSync(':memory:');for(const m of ['0004_bot_quota.sql','0010_bot_ip_quota.sql'])db.exec(readFileSync(new URL('./migrations/'+m,import.meta.url),'utf8'));
const COMMERCE_DB={prepare(sql){return {bind(...args){return {async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}}}};
const origin='https://fj-example.workers.dev';let calls=0,who=0,raw=expected.map(s=>'- '+s).join('\n'),finish='stop';
const env={COMMERCE_DB,BOT_AI_ENABLED:'true',BOT_FREE_PLAN_REVIEWED:'true',COMMERCE_ORIGIN:origin,AI:{async run(model,input){calls++;assert.equal(model,MODEL);assert.equal(input.max_completion_tokens,HELP_TOKENS);assert.deepEqual(input.chat_template_kwargs,{enable_thinking:false});assert.match(input.messages[0].content,/one independently actionable step per line/);return {choices:[{message:{content:raw,reasoning_content:'DO NOT RETURN'},finish_reason:finish}]}}}};
const opts={now:()=>1800000000,verifyFirebaseIdToken:async()=>({sub:'user'+(++who),email_verified:true})};
const req=()=>new Request(origin+'/bot/ask',{method:'POST',headers:{Origin:FJ_HELP_ORIGIN,Authorization:'Bearer synthetic','Content-Type':'application/json'},body:JSON.stringify({mode:'help',topic:'todo',question:'Organize a study desk',options:{detail:'3',taskMode:'breakdown'},consent:true})});
let r=await handleBot(req(),env,opts);assert.equal(r.status,200);assert.deepEqual((await r.json()).items,expected);assert.equal(calls,1);
raw=expected.map(s=>'- '+s).join('\n')+'\n- Sweep the l';finish='length';r=await handleBot(req(),env,opts);assert.equal(r.status,200);assert.deepEqual(await r.json(),{answer:'Partial checklist. Add any remaining steps.',items:expected,partial:true,source:'workers-ai',mode:'help'});assert.equal(calls,2);
raw='No list. A paragraph alone cannot form a checklist.';finish='stop';r=await handleBot(req(),env,opts);assert.equal(r.status,503);assert.equal(calls,3); // no extra retry or duplicate quota
assert.equal(db.prepare('SELECT count(*) n FROM fj_bot_usage').get().n,3);
// Some provider JSON modes return a structured response object rather than a JSON string.
const objectEnv={...env,AI:{async run(){return {response:{items:expected}}}}};r=await handleBot(req(),objectEnv,opts);assert.equal(r.status,200);assert.deepEqual((await r.json()).items,expected);
console.log('PASS Help live-contract prompt, no-thinking flag, JSON/object/fenced/checklist formats, partial response disclosure, private-reasoning rejection, malformed/prose fail-closed and no extra inference or quota bypass');
