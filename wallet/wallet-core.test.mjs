import test from 'node:test';
import assert from 'node:assert/strict';
import {MAINNET,SEPOLIA,address,wei,ether,quantity,explorer,connect,snapshot,prepareTransfer,sendTransfer,transferStatus,errorText} from './wallet-core.mjs';
const a='0x'+'1'.repeat(40),b='0x'+'2'.repeat(40),hash='0x'+'a'.repeat(64),id='0x'+'b'.repeat(64);
function provider(chain=SEPOLIA){
 const state={chain,account:a,balance:'0xde0b6b3a7640000',code:'0x',capabilities:{[SEPOLIA]:{}},calls:[],status:100};
 const p={request:async({method,params})=>{state.calls.push({method,params});switch(method){
 case 'eth_chainId':return state.chain;case 'eth_accounts':case 'eth_requestAccounts':return state.account?[state.account]:[];
 case 'eth_getBalance':return state.balance;case 'wallet_getCapabilities':return state.capabilities;case 'eth_getCode':return state.code;
 case 'eth_estimateGas':return '0x5208';case 'eth_gasPrice':return '0x3b9aca00';
 case 'wallet_sendCalls':return {id};case 'wallet_getCallsStatus':return {id,chainId:state.chain,status:state.status,receipts:[{status:'0x1',transactionHash:hash}]};
 default:throw Error('Forbidden mock RPC '+method);
 }}};
 return {p,state};
}
test('Exact integer wei, address and known explorer URL validation',()=>{
 for(const bad of ['0','0.0','1e-3','1.0000000000000000001','-1',' 1','+1','01','NaN','Infinity','1,0'])assert.throws(()=>wei(bad));
 assert.equal(wei('0.000000000000000001'),1n);assert.equal(wei('1.234567890123456789'),1234567890123456789n);assert.equal(ether(1234567890123456789n),'1.234567890123456789');assert.equal(ether(0n),'0');
 for(const bad of ['0x0','https://evil.example/','0x'+'0'.repeat(40),'0x'+'g'.repeat(40)])assert.throws(()=>address(bad));
 for(const bad of ['0x','0x00','-0x1','1','0xgg','0x'+'f'.repeat(65)])assert.throws(()=>quantity(bad));
 assert.equal(explorer(MAINNET,'address',a),'https://etherscan.io/address/'+a);assert.equal(explorer(SEPOLIA,'tx',hash),'https://sepolia.etherscan.io/tx/'+hash);assert.equal(explorer('0x999','address',a),null);assert.equal(explorer(SEPOLIA,'tx','https://evil.example'),null);
});
test('Mainnet balance and watch-only, unknown chain never guessed; no write RPC on mainnet',async()=>{
 const {p,state}=provider(MAINNET);assert.deepEqual(await connect(p),[a]);const snap=await snapshot(p);assert.equal(snap.chain,MAINNET);assert.equal(snap.balance,10n**18n);
 state.calls=[];const watched=await snapshot(p,b);assert.equal(watched.watch,true);assert.equal(watched.address,b);assert(!state.calls.some(c=>c.method==='eth_requestAccounts'||c.method==='eth_accounts'));
 await assert.rejects(()=>prepareTransfer(p,a,b,'0.01'),/Sepolia/);assert(!state.calls.some(c=>/send|sign/i.test(c.method)));
 state.chain='0x123';state.calls=[];assert.equal((await snapshot(p)).balance,null);assert(!state.calls.some(c=>c.method==='eth_getBalance'));
});
test('Exact Sepolia review, native transfer only via mandatory explicit chain-bound request; no double submit',async()=>{
 const {p,state}=provider();const t=await prepareTransfer(p,a,b,'0.01');assert.equal(t.value,10n**16n);assert.equal(t.estimatedFee,21000n*1000000000n);
 assert(!state.calls.some(c=>c.method==='wallet_sendCalls'));
 await assert.rejects(()=>sendTransfer(p,t),/Review a fresh/);
 const out=await sendTransfer(p,t,{confirmed:true});assert.deepEqual(out,{id,chain:SEPOLIA,from:a});
 const sent=state.calls.filter(c=>c.method==='wallet_sendCalls');assert.equal(sent.length,1);assert.deepEqual(sent[0].params,[{version:'2.0.0',chainId:SEPOLIA,from:a,atomicRequired:false,calls:[{to:b,value:'0x2386f26fc10000',data:'0x'}]}]);
 await assert.rejects(()=>sendTransfer(p,t,{confirmed:true}),/Review a fresh/);
 assert.equal((await transferStatus(p,out)).status,'pending');state.status=200;assert.deepEqual(await transferStatus(p,out),{status:'included',hash});
 state.status=500;assert.equal((await transferStatus(p,out)).status,'failed');
 assert(!state.calls.some(c=>['eth_sendTransaction','eth_sign','personal_sign','wallet_switchEthereumChain','eth_sendRawTransaction'].includes(c.method)));
});
test('Reject incompatible wallet, contract/zero/self, insufficient balance, stale/expired/changed account or network',async()=>{
 let {p,state}=provider();state.capabilities={};await assert.rejects(()=>prepareTransfer(p,a,b,'0.01'),/compatible/);state.capabilities={[SEPOLIA]:{}};state.code='0x1234';await assert.rejects(()=>prepareTransfer(p,a,b,'0.01'),/contract/);state.code='0x';await assert.rejects(()=>prepareTransfer(p,a,a,'1'),/different recipient/);
 state.balance='0x1';await assert.rejects(()=>prepareTransfer(p,a,b,'0.01'),/Insufficient/);state.balance='0xde0b6b3a7640000';
 const t=await prepareTransfer(p,a,b,'0.01',{clock:()=>0});await assert.rejects(()=>sendTransfer(p,t,{confirmed:true,clock:()=>60001}),/Review a fresh/);
 const t2=await prepareTransfer(p,a,b,'0.01');state.chain=MAINNET;await assert.rejects(()=>sendTransfer(p,t2,{confirmed:true}),/Sepolia/);
 state.chain=SEPOLIA;const t3=await prepareTransfer(p,a,b,'0.01');state.account=b;await assert.rejects(()=>sendTransfer(p,t3,{confirmed:true}),/account changed/);
 assert(!state.calls.some(c=>c.method==='wallet_sendCalls'));assert.throws(()=>address('0x'+'0'.repeat(40)));
});
test('Single-use preview prevents concurrent duplicate or forged request, error detail never leaks',async()=>{
 const {p,state}=provider();const t=await prepareTransfer(p,a,b,'0.01');const copy={...t};await assert.rejects(()=>sendTransfer(p,copy,{confirmed:true}),/Review a fresh/);
 const result=await Promise.allSettled([sendTransfer(p,t,{confirmed:true}),sendTransfer(p,t,{confirmed:true})]);assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.equal(state.calls.filter(c=>c.method==='wallet_sendCalls').length,1);
 assert.doesNotMatch(errorText({code:-32603,message:'private-key-secret'}),/secret/);
 const e=Object.assign(new Error('private data'),{code:4001});assert.match(errorText(e),/rejected/);
});
