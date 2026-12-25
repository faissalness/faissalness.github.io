import test from 'node:test';
import assert from 'node:assert/strict';
import {MAINNET,SEPOLIA,savingsProgress,wei,manualRate,referenceRate,conversionEstimate,readTokenBalance} from './wallet-core.mjs';
test('Savings target exact wei and remaining, reached and no fake savings',()=>{
 const g=savingsProgress(wei('0.25'),'1');assert.equal(g.remaining,wei('0.75'));assert.equal(g.percent,25);assert.equal(g.reached,false);
 const done=savingsProgress(wei('2'),'1');assert.equal(done.remaining,0n);assert.equal(done.percent,100);assert.equal(done.reached,true);
 assert.throws(()=>savingsProgress(null,'1'));assert.throws(()=>savingsProgress(1n,'0'));
});
test('Manual fiat estimate exact BigInt rounding, supported pair and no fabricated zero',()=>{
 const m=manualRate('1234.56789','SEK');assert.equal(m.source,'Manual rate');assert.equal(m.date,null);assert.deepEqual(conversionEstimate('0.25',m),{quote:'SEK',cents:30864n,display:'308.64'});
 assert.equal(conversionEstimate('0.005',manualRate('1','USD')).display,'0.01');
 assert.equal(conversionEstimate('100000000000000000000000000000000000000',manualRate('999999999','USD')).display,'99999999900000000000000000000000000000000000000.00');
 for(const bad of ['0','-1','1e3','1.123456789','1000000000','NaN','1,0'])assert.throws(()=>manualRate(bad,'USD'));
 assert.throws(()=>manualRate('1','BTC'));assert.throws(()=>conversionEstimate('0',m));
});
const date=new Date().toISOString().slice(0,10),fetchResponse=value=>Response.json(value);
test('Frankfurter exact ETH pair, no address/amount/cookies/redirect or key, source date, local estimate',async()=>{
 for(const quote of ['USD','EUR','SEK']){
  let calls=0;const r=await referenceRate(quote,{fetcher:async(url,opt)=>{calls++;assert.equal(url,'https://api.frankfurter.dev/v2/rate/eth/'+quote.toLowerCase());assert.equal(opt.method,'GET');assert.equal(opt.credentials,'omit');assert.equal(opt.referrerPolicy,'no-referrer');assert.equal(opt.redirect,'error');assert(!opt.body);assert(!opt.headers);return fetchResponse({date,base:'ETH',quote,rate:1541.4})}});
  assert.equal(calls,1);assert.equal(r.date,date);assert.equal(r.source,'Frankfurter reference rate');assert.equal(r.quote,quote);assert.equal(conversionEstimate('0.1',r).display,'154.14');
 }
});
test('Reject stale, wrong symbol, missing/oversized, malformed, rate-limit and failed request; no guessed fallback',async()=>{
 for(const raw of [{date:'2000-01-01',base:'ETH',quote:'USD',rate:1},{date,base:'BTC',quote:'USD',rate:1},{date,base:'ETH',quote:'SEK',rate:1},{date,base:'ETH',quote:'USD',rate:0},{date,base:'ETH',quote:'USD',rate:'42'},{date:'2026-99-99',base:'ETH',quote:'USD',rate:1},{}])await assert.rejects(()=>referenceRate('USD',{fetcher:async()=>fetchResponse(raw)}));
 await assert.rejects(()=>referenceRate('USD',{fetcher:async()=>new Response('blocked',{status:429})}));
 await assert.rejects(()=>referenceRate('USD',{fetcher:async()=>new Response('x'.repeat(5000),{headers:{'Content-Type':'application/json'}})}));
 await assert.rejects(()=>referenceRate('USD',{fetcher:async()=>{throw Error('offline')}}));
 await assert.rejects(()=>referenceRate('https://evil.example',{fetcher:async()=>{throw Error('Must not fetch')}}));
 assert.throws(()=>conversionEstimate('1',{...manualRate('10','USD'),source:'Frankfurter reference rate',fetchedAt:Date.now()-86400001}),/Refresh/);
});
const account='0x'+'1'.repeat(40),contract='0x'+'2'.repeat(40),word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
function tokenProvider({c=MAINNET,code='0x01',decimals=6,balance=1234567n,change=false,malformed=false}={}){
 const calls=[];let chainReads=0;return {calls,request:async({method,params})=>{calls.push({method,params});if(method==='eth_chainId'){chainReads++;return change&&chainReads>2?SEPOLIA:c}if(method==='eth_getCode'){assert.deepEqual(params,[contract,'latest']);return code}if(method==='eth_call'){const tx=params[0];assert.equal(tx.to,contract);assert.equal(tx.gas,'0x186a0');assert(!('from' in tx));assert(!('value' in tx));assert.equal(params[1],'latest');if(tx.data==='0x313ce567')return malformed?'bad':word(decimals);assert.equal(tx.data,'0x70a08231'+account.slice(2).padStart(64,'0'));return word(balance)}throw Error('Unexpected RPC')}};
}
test('Optional token balance contract-reported only, bounded read calls, precise display, no approvals or writes',async()=>{
 const p=tokenProvider();assert.deepEqual(await readTokenBalance(p,MAINNET,account,contract),{contract,decimals:6,display:'1.234567'});assert.equal(p.calls.filter(x=>x.method==='eth_call').length,2);
 const empty=tokenProvider({c:SEPOLIA,decimals:18,balance:0n});assert.equal((await readTokenBalance(empty,SEPOLIA,account,contract)).display,'0');
 for(const opt of [{code:'0x'},{code:'bad'},{decimals:37},{malformed:true},{change:true}]){const p=tokenProvider(opt);await assert.rejects(()=>readTokenBalance(p,MAINNET,account,contract))}
 await assert.rejects(()=>readTokenBalance(tokenProvider(),SEPOLIA,account,contract));
 assert(!p.calls.some(x=>/send|sign|approve/i.test(x.method)));
});
