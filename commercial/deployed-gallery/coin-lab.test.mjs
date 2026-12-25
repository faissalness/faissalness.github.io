import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {emptyLedger,nextCandidate,header,hashCandidate,meetsTarget,verifyLedger,appendVerified,decodeLedger,mineOnce,REWARD,SUPPLY_CAP,MAX_BLOCKS,MAX_ATTEMPTS,MAX_MILLISECONDS,GENESIS,MAX_NONCE} from './asset-overrides/coin/ledger.mjs';
const id='ab'.repeat(16);
async function solve(c){for(let nonce=0;nonce<200000;nonce++){const hash=await hashCandidate(c,nonce);if(meetsTarget(hash))return {...c,nonce,hash};}throw Error('No deterministic proof in fixture range');}
test('Real SHA-256 header is domain-separated and target is exactly 10 leading zero bits',async()=>{
 const c=nextCandidate(emptyLedger(id));assert.equal(c.previous,GENESIS);
 const expected=createHash('sha256').update(header(c,42)).digest('hex');
 assert.equal(await hashCandidate(c,42),expected);
 assert.equal(meetsTarget('003'+'f'.repeat(61)),true);assert.equal(meetsTarget('004'+'0'.repeat(61)),false);assert.equal(meetsTarget('0000'),false);
 assert.throws(()=>header({...c,reward:6},0));assert.throws(()=>header(c,-1));
});
test('Every block, link and exact reward verifies; supply capped at 100 local credits',async()=>{
 let ledger=emptyLedger(id);assert(await verifyLedger(ledger));
 for(let i=0;i<MAX_BLOCKS;i++){
  const block=await solve(nextCandidate(ledger));ledger=await appendVerified(ledger,block);
  assert.equal(ledger.blocks.length,i+1);
 }
 assert.equal(ledger.blocks.reduce((v,b)=>v+b.reward,0),SUPPLY_CAP);assert.equal(SUPPLY_CAP,100);
 assert(await verifyLedger(ledger));assert.equal(nextCandidate(ledger),null);
 assert.deepEqual(await decodeLedger(JSON.stringify(ledger)),ledger);
 assert(!await verifyLedger({...ledger,blocks:[...ledger.blocks,ledger.blocks[0]]}));await assert.rejects(appendVerified(ledger,ledger.blocks[0]));
 const tamper=structuredClone(ledger);tamper.blocks[0].reward=REWARD+1;assert(!await verifyLedger(tamper));
 const badHash=structuredClone(ledger);badHash.blocks[1].hash='0'.repeat(64);assert(!await verifyLedger(badHash));
 const badParent=structuredClone(ledger);badParent.blocks[2].previous=GENESIS;assert(!await verifyLedger(badParent));
 const badNonce=structuredClone(ledger);badNonce.blocks[0].nonce=MAX_NONCE;assert(!await verifyLedger(badNonce));
 const wrongId=structuredClone(ledger);wrongId.id='cd'.repeat(16);assert(!await verifyLedger(wrongId));
 const extra=structuredClone(ledger);extra.blocks[0].balance=99999;assert(!await verifyLedger(extra));
 await assert.rejects(decodeLedger(JSON.stringify(tamper)));await assert.rejects(decodeLedger('x'.repeat(20001)));await assert.rejects(decodeLedger('null'));
});
test('Single attempt is bounded by nonce, time and abort; proof independently checked before append',async()=>{
 const ledger=emptyLedger(id),c=nextCandidate(ledger),block=await solve(c);
 const found=await mineOnce(c,block.nonce,{now:()=>0,sleep:async()=>{}});
 assert.equal(found.status,'found');assert.deepEqual(found.block,block);assert.equal(found.attempts,1);
 assert.equal((await appendVerified(ledger,found.block)).blocks.length,1);
 await assert.rejects(appendVerified(ledger,{...found.block,reward:99}));
 await assert.rejects(appendVerified(ledger,{...found.block,hash:'0'.repeat(64)}));
 await assert.rejects(appendVerified(await appendVerified(ledger,found.block),found.block));
 const interrupted=await mineOnce(c,0,{stopped:()=>true});assert.equal(interrupted.attempts,0);
 let ticks=0;const timeout=await mineOnce(c,0,{now:()=>ticks++===0?0:MAX_MILLISECONDS,sleep:async()=>{}});assert.equal(timeout.status,'stopped');assert.equal(timeout.attempts,0);
 const bounded=await mineOnce(c,0,{now:()=>0,sleep:async()=>{}});assert(bounded.attempts<=MAX_ATTEMPTS);
 assert((await mineOnce(c,MAX_NONCE,{now:()=>0,sleep:async()=>{}})).attempts<=1);
});
test('UI is a no-network no-account lab; worker only starts on click, stops on hide and exit',()=>{
 const base=new URL('./asset-overrides/coin/',import.meta.url),read=n=>readFileSync(new URL(n,base),'utf8');
 const html=read('index.html'),ui=read('coin.mjs'),miner=read('miner.mjs');
 assert.match(html,/Test credits only, no monetary value/);assert.match(html,/connect-src 'none'/);assert.match(html,/worker-src 'self'/);
 assert.doesNotMatch(html+ui+miner,/fetch\(|XMLHttpRequest|sendBeacon|ethereum\.request|serviceWorker|WebSocket|setInterval|wallet_requestPermissions/i);
 assert.match(ui,/Start|start/);assert.match(ui,/\$\('start'\)\.addEventListener\('click',start\)/);assert.equal((ui.match(/new Worker\(/g)||[]).length,1);
 assert.match(ui,/worker\.terminate\(\)/);assert.match(ui,/visibilitychange/);assert.match(ui,/pagehide/);assert.match(miner,/if\(used\)return/);
 assert.doesNotMatch(html,/<script[^>]*>[^<]+<\/script>/);
});
test('Dedicated miner module handles one request then closes; result is verified independently',async()=>{
 const {Worker}=await import('node:worker_threads'),c=nextCandidate(emptyLedger(id)),block=await solve(c),moduleURL=new URL('./asset-overrides/coin/miner.mjs',import.meta.url).href;
 const shim=`import {parentPort} from 'node:worker_threads';
 globalThis.self={addEventListener:(type,fn)=>parentPort.on(type==='message'?'message':type,data=>fn({data})),postMessage:data=>parentPort.postMessage(data),close:()=>parentPort.close()};
 await import(${JSON.stringify(moduleURL)});`;
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(shim)));
 const results=[];
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{worker.terminate();reject(Error('Miner did not close'));},5000);
  worker.on('message',r=>results.push(r));worker.on('error',e=>{clearTimeout(timer);reject(e)});
  worker.on('exit',code=>{clearTimeout(timer);code?reject(Error('Worker exit '+code)):resolve();});
  worker.postMessage({candidate:c,startNonce:block.nonce});worker.postMessage({candidate:c,startNonce:block.nonce});
 });
 assert.equal(results.length,1);assert.equal(results[0].type,'result');assert.equal(results[0].status,'found');assert.deepEqual(results[0].block,block);
 assert.equal((await appendVerified(emptyLedger(id),results[0].block)).blocks.length,1);
});
