import test from 'node:test';
import assert from 'node:assert/strict';
import ganache from 'ganache';
import {BrowserProvider,ContractFactory,keccak256,ZeroAddress} from 'ethers';
import {compile} from './compile.mjs';
import {expectedRuntime,verifyDeployment,requireTestChain} from './deployment-proof.mjs';
import {runLocalTransferDemo} from './transfer-demo.mjs';

const compiled=compile(),hashPattern=/^0x[0-9a-f]{64}$/i;
test('Genuine in-process EVM token transfer and receipt on local and emulated Sepolia; never public',async()=>{
 for(const chainId of [31337n,11155111n]){
  const result=await runLocalTransferDemo(chainId);
  assert.match(result.mode,/NO VALUE, NOT PUBLIC/);assert.equal(result.network.chainId,chainId);assert.equal(result.network.simulated,true);
  assert.equal(result.contract.chainId,chainId);assert.match(result.contract.codeHash,hashPattern);assert.match(result.contract.creationTx,hashPattern);
  assert.match(result.mining.hash,hashPattern);assert.match(result.mining.proof,/^0x00[0-3]/i);
  assert.match(result.send.transaction,hashPattern);assert.match(result.returnTransfer.transaction,hashPattern);
  assert.equal(result.send.senderBefore,'5.0');assert.equal(result.send.senderAfter,'3.0');assert.equal(result.send.receiverBefore,'0.0');assert.equal(result.send.receiverAfter,'2.0');
  assert.equal(result.send.destination,result.returnTransfer.sender);assert.equal(result.send.sender,result.returnTransfer.destination);
  assert.deepEqual(result.final,{alice:'4.0',bob:'1.0',supply:'5.0'});
 }
 assert.throws(()=>requireTestChain(1n),/Unsupported/);await assert.rejects(runLocalTransferDemo(1n),/Unsupported/);
});
test('Verified deployment rejects wrong chain, token, transaction, creation and immutable/runtime code',async()=>{
 const transport=ganache.provider({chain:{chainId:31337,hardfork:'shanghai'},wallet:{deterministic:true,totalAccounts:2},logging:{quiet:true}});
 const provider=new BrowserProvider(transport,undefined,{cacheTimeout:-1});provider.pollingInterval=15;
 try{
  const owner=await provider.getSigner(0),factory=new ContractFactory(compiled.abi,compiled.bytecode,owner),token=await factory.deploy();
  await token.waitForDeployment();const tx=token.deploymentTransaction(),receipt=await provider.getTransactionReceipt(tx.hash),block=await provider.getBlock(receipt.blockNumber),address=await token.getAddress(),runtime=expectedRuntime(compiled,block.parentHash),requiredCodeHash=keccak256(runtime);
  assert.equal(await provider.getCode(address),runtime);
  const descriptor={chainId:31337n,contractAddress:address,creationTx:tx.hash,requiredCodeHash};
  const verified=await verifyDeployment(provider,compiled,descriptor);assert.equal(verified.address,address);assert.equal(verified.total,0n);
  await assert.rejects(verifyDeployment(provider,compiled,{...descriptor,chainId:1n}),/Unsupported/);
  await assert.rejects(verifyDeployment(provider,compiled,{...descriptor,chainId:11155111n}),/Wrong provider network/);
  await assert.rejects(verifyDeployment(provider,compiled,{...descriptor,contractAddress:ZeroAddress}),/Creation address mismatch/);
  await assert.rejects(verifyDeployment(provider,compiled,{...descriptor,creationTx:'0x'+'0'.repeat(64)}),/Missing successful/);
  await assert.rejects(verifyDeployment(provider,compiled,{...descriptor,requiredCodeHash:'0x'+'0'.repeat(64)}),/Approved runtime hash mismatch/);
  await assert.rejects(verifyDeployment(provider,compiled,{...descriptor,requiredCodeHash:undefined}),/Expected independently reviewed/);
  await assert.rejects(verifyDeployment(provider,{...compiled,bytecode:compiled.bytecode+'00'},descriptor),/Creation bytecode mismatch/);
  const corruptCode=runtime.slice(0,-2)+(runtime.endsWith('ff')?'00':'ff');
  const corruptProvider=new Proxy(provider,{get(target,key){if(key==='getCode')return async()=>corruptCode;const v=Reflect.get(target,key);return typeof v==='function'?v.bind(target):v;}});
  await assert.rejects(verifyDeployment(corruptProvider,compiled,descriptor),/Runtime bytecode mismatch/);
  assert.throws(()=>expectedRuntime({...compiled,immutableReferences:{}},block.parentHash),/Unexpected immutable/);
  assert.throws(()=>expectedRuntime(compiled,'0x'+'0'.repeat(64)),/Invalid deployment parent/);
 }finally{provider.destroy();await transport.disconnect();}
});
