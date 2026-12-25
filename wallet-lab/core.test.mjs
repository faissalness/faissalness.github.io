import test from 'node:test';
import assert from 'node:assert/strict';
import {Wallet,Transaction,hexlify,randomBytes,keccak256} from './vendor/ethers-6.18.0.mjs';
import {trustedOrigin,makeVault,readVault,unlockVault,info,passphrase,amountWei,ether,readBalance,prepare,signAndBroadcast,transactionStatus,makeRPC,canClearPending,CHAIN,CHAIN_HEX,RPC,pendingRecord} from './core.mjs';
const password='Unique synthetic passphrase for test only!',recipient='0x'+'2'.repeat(40);
const newKey=()=>new Wallet(hexlify(randomBytes(32)));
function mock(w,{chain=CHAIN_HEX,code='0x',balance='0xde0b6b3a7640000'}={}){
 const state={chain,code,balance,nonce:'0x0',baseFee:'0x3b9aca00',priority:'0x3b9aca00',calls:[],sent:[],receipt:null};
 const rpc=async(method,params=[])=>{state.calls.push(method);
  switch(method){case 'eth_chainId':return state.chain;case 'eth_getCode':return state.code;
  case 'eth_getTransactionCount':return state.nonce;case 'eth_estimateGas':return '0x5208';case 'eth_maxPriorityFeePerGas':return state.priority;
  case 'eth_getBlockByNumber':return {baseFeePerGas:state.baseFee};case 'eth_getBalance':return state.balance;
  case 'eth_sendRawTransaction':state.sent.push(params[0]);return keccak256(params[0]);case 'eth_getTransactionReceipt':return state.receipt;default:throw Error('Forbidden mock RPC');}
 };
 return {state,rpc};
}
test('Exact origin permits isolated Lab or loopback only; strong password, genuine key/secure encrypted backup, wrong password and tamper rejected',async()=>{
 for(const bad of ['https://fj-studio-commerce.jimyass.workers.dev','https://fj-wallet-lab.jimyass.workers.dev.evil.example','http://fj-wallet-lab.jimyass.workers.dev','https://localhost:3000','file://','null'])assert.equal(trustedOrigin(bad),false);
 assert.equal(trustedOrigin('https://fj-wallet-lab.jimyass.workers.dev'),true);assert.equal(trustedOrigin('http://127.0.0.1:8000'),true);
 assert.throws(()=>passphrase('short'));assert.throws(()=>passphrase('              '));
 const raw=await makeVault(password),v=readVault(raw),w=await unlockVault(raw,password),publicInfo=info(w);
 assert.equal(v.address,publicInfo.address);assert.match(publicInfo.publicKey,/^0x04[0-9a-f]{128}$/i);
 assert(!raw.includes(w.privateKey.slice(2)));assert(!raw.includes(password));assert.equal(JSON.parse(raw).keystore.Crypto.kdfparams.n,131072);
 await assert.rejects(()=>unlockVault(raw,'wrong synthetic password 123'));
 const tamper=JSON.parse(raw);tamper.keystore.Crypto.kdfparams.n=2**24;assert.throws(()=>readVault(JSON.stringify(tamper)));
 const tamper2=JSON.parse(raw);tamper2.keystore.address='a'.repeat(40);await assert.rejects(()=>unlockVault(JSON.stringify(tamper2),password));
 assert.throws(()=>readVault(JSON.stringify(JSON.parse(v.keystore))));assert.throws(()=>readVault('x'.repeat(9000)));
 const other=await makeVault(password);assert.notEqual(readVault(other).address,v.address);
});
test('Native Sepolia exact transaction signature decode, one-time confirmation+backup, local hash recorded before mock broadcast; no raw signing mainnet',async()=>{
 const w=newKey(),{rpc,state}=mock(w);
 assert.equal(await readBalance(rpc,w.address),10n**18n);
 const p=await prepare(rpc,w,recipient,'0.01');assert.equal(p.maxFee,63000n*10n**9n);
 assert.equal(p.value,10n**16n);assert.equal(state.sent.length,0);
 await assert.rejects(()=>signAndBroadcast(rpc,w,p,{confirmed:true,backupConfirmed:false,guard:()=>true}));
 let recorded=null;
 const id=await signAndBroadcast(rpc,w,p,{confirmed:true,backupConfirmed:true,guard:()=>true,onSigned:record=>{assert.equal(state.sent.length,0);recorded=record}});
 assert.equal(state.sent.length,1);assert.equal(recorded.hash,id);assert.equal(recorded.address,w.address);assert.equal(Object.keys(recorded).length,3);
 const signed=Transaction.from(state.sent[0]);assert.equal(signed.chainId,CHAIN);assert.equal(signed.from,w.address);assert.equal(signed.to,recipient);assert.equal(signed.value,amountWei('0.01'));assert.equal(signed.type,2);assert.equal(signed.data,'0x');assert.equal(signed.maxFeePerGas,p.cap);assert.equal(signed.gasLimit,p.gas);
 await assert.rejects(()=>signAndBroadcast(rpc,w,p,{confirmed:true,backupConfirmed:true,guard:()=>true,onSigned:()=>{}}));assert.equal(state.sent.length,1);
 state.receipt={transactionHash:id,blockHash:'0x'+'a'.repeat(64),blockNumber:'0x1',status:'0x1'};
 assert.deepEqual(await transactionStatus(rpc,id),{state:'included'});
 assert(!state.sent[0].includes(w.privateKey.slice(2)));
});
test('Wrong network, expired/rejected/locked, contract recipient, changed nonce or fee, no broadcast',async()=>{
 const w=newKey(),{rpc,state}=mock(w);
 state.chain='0x1';await assert.rejects(()=>prepare(rpc,w,recipient,'0.1'),/Sepolia/);state.chain=CHAIN_HEX;
 state.code='0x1234';await assert.rejects(()=>prepare(rpc,w,recipient,'0.1'),/ordinary/);state.code='0x';
 for(const x of ['0','-1','1e-2','10.1','0.0000000000000000001','NaN'])assert.throws(()=>amountWei(x));assert.equal(ether(amountWei('0.000000000000000001')),'0.000000000000000001');
 const run=(p,more={})=>signAndBroadcast(rpc,w,p,{confirmed:true,backupConfirmed:true,guard:()=>true,onSigned:()=>{},...more});
 const p=await prepare(rpc,w,recipient,'0.1',{clock:()=>0});await assert.rejects(()=>run(p,{clock:()=>60001}),/fresh/);
 const n=await prepare(rpc,w,recipient,'0.1');state.nonce='0x1';await assert.rejects(()=>run(n),/nonce/);state.nonce='0x0';
 const fee=await prepare(rpc,w,recipient,'0.1');state.baseFee='0x3b9aca000';await assert.rejects(()=>run(fee),/Fee changed/);state.baseFee='0x3b9aca00';
 const c=await prepare(rpc,w,recipient,'0.1');state.chain='0x1';await assert.rejects(()=>run(c),/Sepolia/);state.chain=CHAIN_HEX;
 const lock=await prepare(rpc,w,recipient,'0.1');await assert.rejects(()=>run(lock,{guard:()=>false}),/fresh/);
 const failedWrite=await prepare(rpc,w,recipient,'0.1');await assert.rejects(()=>run(failedWrite,{onSigned:()=>{throw Error('storage failed')}}));assert.equal(state.sent.length,0);
 const d=await prepare(rpc,w,recipient,'0.1');const outcomes=await Promise.allSettled([run(d),run(d)]);assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);assert.equal(state.sent.length,1);
});
test('Fixed RPC endpoint, no credentials/referrer, reject raw mainnet or arbitrary method; bounded response and matched id',async()=>{
 const w=newKey(),raw=await w.signTransaction({type:2,chainId:1,nonce:0,to:recipient,value:1n,gasLimit:21000n,maxFeePerGas:3n,maxPriorityFeePerGas:1n});
 let calls=0;const rpc=makeRPC(async(url,opt)=>{calls++;assert.equal(url,RPC);assert.equal(opt.credentials,'omit');assert.equal(opt.referrerPolicy,'no-referrer');assert.equal(opt.redirect,'error');const d=JSON.parse(opt.body);assert.equal(d.method,'eth_chainId');return Response.json({jsonrpc:'2.0',id:d.id,result:CHAIN_HEX})});
 assert.equal(await rpc('eth_chainId'),CHAIN_HEX);
 await assert.rejects(()=>rpc('eth_sendRawTransaction',[raw]),/Sepolia/);await assert.rejects(()=>rpc('eth_sign',[]),/Unsupported/);assert.equal(calls,1);
 await assert.rejects(()=>makeRPC(async()=>new Response('x'.repeat(131073)))('eth_chainId'));
 await assert.rejects(()=>makeRPC(async()=>Response.json({jsonrpc:'2.0',id:123,result:CHAIN_HEX}))('eth_chainId'));
});
test('Unknown outcome pending record stays unresolved until explicit eligible checks; no retry',async()=>{
 const w=newKey(),{rpc,state}=mock(w),id='0x'+'a'.repeat(64),p={hash:id,address:w.address,nonce:0,createdAt:Date.now()-400000};
 assert.deepEqual(pendingRecord(JSON.stringify(p)),p);
 assert.equal(await canClearPending(rpc,p),true);
 assert.equal(await canClearPending(rpc,{...p,createdAt:Date.now()}),false);
 state.nonce='0x1';assert.equal(await canClearPending(rpc,p),false);
 assert.throws(()=>pendingRecord('{"hash":"bad"}'));assert.equal(state.sent.length,0);
 state.receipt={transactionHash:id,blockHash:'0x'+'b'.repeat(64),blockNumber:'0x1',status:'0x0'};
 assert.deepEqual(await transactionStatus(rpc,id),{state:'failed'});
});
