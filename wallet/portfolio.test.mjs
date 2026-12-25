import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NETWORKS,validateAddress,readBalance,units,bitcoinExplorer} from './portfolio.mjs';
const a='0x0000000000000000000000000000000000000000';
const sol='11111111111111111111111111111111';
const btc='1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
const make=(handler)=>async(url,init)=>{const j=JSON.parse(init.body);assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.referrerPolicy,'no-referrer');assert.equal(init.cache,'no-store');const result=handler(j,url);return new Response('{"jsonrpc":"2.0","id":'+JSON.stringify(j.id)+',"result":'+result+'}')};
test('mainnet address types and checksum',async()=>{
 assert.equal(await validateAddress('bitcoin',btc),btc);
 assert.equal(await validateAddress('bitcoin','bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'),'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq');
 for(const bad of [btc.slice(0,-1)+'b','bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdx','tb1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',a,'seed phrase'])await assert.rejects(validateAddress('bitcoin',bad));
 assert.equal(await validateAddress('solana',sol),sol);await assert.rejects(validateAddress('solana','1111111111'));await assert.rejects(validateAddress('ethereum',sol));assert.equal(await validateAddress('base',a),a);
});
test('BTC validated explorer only; no automatic API requests',async()=>{
 assert.equal(await bitcoinExplorer(btc),'https://blockstream.info/address/'+btc);
 await assert.rejects(readBalance('bitcoin',btc,{consent:true,fetcher:()=>assert.fail('Forbidden request')}),/Direct API permission/);
});
test('no consent, invalid address or unauthorized network cannot fetch',async()=>{
 for(const [key,addr,consent] of [['ethereum',a,false],['ethereum','wrong',true],['__proto__',a,true]])await assert.rejects(readBalance(key,addr,{consent,fetcher:()=>assert.fail('Forbidden request')}));
});
for(const key of ['ethereum','base','optimism','polygon'])test(key+' chain-verified exact balance',async()=>{
 let count=0;const net=NETWORKS[key];const fetcher=make((j,url)=>{assert.equal(url,net.endpoint);count++;if(j.method==='eth_chainId'){assert.deepEqual(j.params,[]);return JSON.stringify(net.chain)}assert.equal(j.method,'eth_getBalance');assert.deepEqual(j.params,[a,'latest']);return '"0xde0b6b3a7640001"'});
 const r=await readBalance(key,a,{consent:true,fetcher});assert.equal(r.display,'1.000000000000000001');assert.equal(count,2);assert.equal(r.symbol,net.symbol);
});
test('incorrect network never sends address',async()=>{let calls=0;await assert.rejects(readBalance('base',a,{consent:true,fetcher:make(j=>{calls++;assert.equal(j.method,'eth_chainId');return '"0x1"'})}),/Incorrect chain/);assert.equal(calls,1)});
test('Solana finalized exact u64 integer',async()=>{
 const net=NETWORKS.solana;const r=await readBalance('solana',sol,{consent:true,fetcher:make(j=>{if(j.method==='getGenesisHash')return JSON.stringify(net.genesis);assert.deepEqual(j.params,[sol,{commitment:'finalized'}]);return '{"context":{"slot":12},"value":18446744073709551615}'})});assert.equal(r.display,'18446744073.709551615');
});
test('malformed provider errors, response size, negative and invalid quantity fail closed',async()=>{
 for(const fetcher of [async()=>new Response('x',{status:429}),async()=>new Response('x'.repeat(20000)),make(j=>j.method==='eth_chainId'?'"0x1"':'"0x00"'),async()=>new Response('{"jsonrpc":"2.0","id":"wrong","result":"0x1"}')])await assert.rejects(readBalance('ethereum',a,{consent:true,fetcher}));
 assert.equal(units(1n,18),'0.000000000000000001');assert.equal(units(-1n,8),'-0.00000001');
});
