import test from 'node:test';
import assert from 'node:assert/strict';
import ganache from 'ganache';
import {AbiCoder,BrowserProvider,ContractFactory,ZeroAddress,sha256,parseEther} from 'ethers';
import {compile} from './compile.mjs';
const compiled=compile(),coder=AbiCoder.defaultAbiCoder();
const target=(2n**256n-1n)>>10n,REWARD=parseEther('5'),CAP=parseEther('100');
const types=['bytes32','uint256','address','address','uint256','bytes32','uint256'];
function proof(domain,chain,contract,miner,epoch,seed,nonce){return sha256(coder.encode(types,[domain,chain,contract,miner,epoch,seed,nonce]));}
async function chain(chainId){
 // No HTTP listener, no external RPC, no seed from user. In-process deterministic fixture accounts only.
 const transport=ganache.provider({chain:{chainId,hardfork:'shanghai'},wallet:{deterministic:true,totalAccounts:3},logging:{quiet:true}});
 const provider=new BrowserProvider(transport,undefined,{cacheTimeout:-1});provider.pollingInterval=15;
 const signers=await Promise.all([0,1,2].map(i=>provider.getSigner(i)));
 return {transport,provider,signers,chainId,close:async()=>{provider.destroy();await transport.disconnect();}};
}
async function deployed(c){const factory=new ContractFactory(compiled.abi,compiled.bytecode,c.signers[0]);const token=await factory.deploy();await token.waitForDeployment();return token;}
async function info(token,c,miner){const [epoch,seed]=await token.currentChallenge();return {domain:await token.DOMAIN(),chain:BigInt(c.chainId),contract:await token.getAddress(),miner,epoch,seed};}
const hash=(p,n)=>proof(p.domain,p.chain,p.contract,p.miner,p.epoch,p.seed,n);
function find(p,start=0n,accept=()=>true){for(let nonce=start;nonce<start+200000n;nonce++){const digest=hash(p,nonce);if(BigInt(digest)<=target&&accept(nonce,digest))return {nonce,digest};}throw Error('No fixture proof found');}
const reject=async(p,name)=>assert.rejects(p,e=>e?.revert?.name===name||String(e.shortMessage||e.message).includes(name),name);
const mined=async(token,signer,p,n)=>await(await token.connect(signer).mine(p.epoch,n)).wait();

test('Solidity compilation uses pinned ERC20 ABI, no privileged or payable issuance/withdrawal methods',()=>{
 assert.match(compiled.compiler,/^0\.8\.30\+/);assert(compiled.runtime.length>1000);
 const methods=compiled.abi.filter(x=>x.type==='function');
 for(const name of ['transfer','approve','transferFrom','balanceOf','allowance','cap','mine','proofFor','currentChallenge','usedProof'])assert(methods.some(x=>x.name===name),name);
 assert(!methods.some(x=>['owner','mint','burn','withdraw','upgradeTo','setReward','setDifficulty','setCap','pause','sell','buy'].includes(x.name)||x.stateMutability==='payable'));
 assert(!compiled.abi.some(x=>['receive','fallback'].includes(x.type)));assert.equal(methods.find(x=>x.name==='mine').stateMutability,'nonpayable');
});
test('Constructor rejects unsupported chain IDs even in local EVM execution, accepts local Sepolia emulator',async()=>{
 for(const id of [1,5,10]){
  const c=await chain(id);
  try{const factory=new ContractFactory(compiled.abi,compiled.bytecode,c.signers[0]);const tx=await factory.deploy({gasLimit:3000000});await assert.rejects(tx.waitForDeployment());}
  finally{await c.close();}
 }
 const c=await chain(11155111);
 try{const token=await deployed(c);assert.equal(await token.totalSupply(),0n);assert.equal(await token.cap(),CAP);assert.equal(await token.TARGET(),target);
  const a=await c.signers[0].getAddress(),p=await info(token,c,a),solution=find(p);
  assert.equal(await token.proofFor(a,p.epoch,solution.nonce),solution.digest);
  await mined(token,c.signers[0],p,solution.nonce);assert.equal(await token.balanceOf(a),REWARD);
 }finally{await c.close();}
});
test('Actual local EVM proof is address-, contract-, chain-, epoch-bound; rejects nonce replay and stale epoch',async()=>{
 const c=await chain(31337);
 try{
  const [alice,bob]=c.signers,a=await alice.getAddress(),b=await bob.getAddress(),token=await deployed(c),other=await deployed(c);
  assert.equal(await token.name(),'FJ Test Coin - No Value');assert.equal(await token.symbol(),'FJTEST');assert.equal(await token.totalSupply(),0n);
  assert.equal(await token.REWARD(),REWARD);assert.equal(await token.cap(),CAP);
  const p=await info(token,c,a),pBob=await info(token,c,b),pOther=await info(other,c,a);
  const solution=find(p,0n,n=>BigInt(hash(pBob,n))>target&&BigInt(hash(pOther,n))>target);
  assert.equal(await token.proofFor(a,p.epoch,solution.nonce),solution.digest);
  assert.notEqual(hash({...p,chain:11155111n},solution.nonce),solution.digest);
  assert.notEqual(await token.proofFor(b,p.epoch,solution.nonce),solution.digest);
  await reject(token.connect(bob).mine.staticCall(p.epoch,solution.nonce),'InvalidProof');
  await reject(other.mine.staticCall(pOther.epoch,solution.nonce),'InvalidProof');
  await reject(token.proofFor(ZeroAddress,p.epoch,0n),'InvalidMiner');
  await reject(token.mine.staticCall(p.epoch+1n,solution.nonce),'StaleEpoch');
  const receipt=await mined(token,alice,p,solution.nonce);assert.equal(receipt.status,1);
  assert(receipt.logs.map(l=>{try{return token.interface.parseLog(l)}catch{return null}}).some(l=>l?.name==='Mined'&&l.args.miner===a&&l.args.proof===solution.digest));
  assert.equal(await token.totalSupply(),REWARD);assert.equal(await token.balanceOf(a),REWARD);assert.equal(await token.balanceOf(b),0n);
  assert.equal(await token.usedProof(solution.digest),true);await reject(token.mine.staticCall(p.epoch,solution.nonce),'ReplayedProof');
  await assert.rejects((async()=>{const tx=await token.mine(p.epoch,solution.nonce,{gasLimit:150000});await tx.wait()})());
  assert.equal(await token.totalSupply(),REWARD);
  for(let i=0;i<64;i++)await c.transport.request({method:'evm_mine',params:[]});
  const next=await info(token,c,a);assert(next.epoch>p.epoch);assert.notEqual(next.seed,p.seed);
  await reject(token.mine.staticCall(p.epoch,solution.nonce),'StaleEpoch');
  const validNext=find(next);await mined(token,alice,next,validNext.nonce);assert.equal(await token.balanceOf(a),2n*REWARD);
 }finally{await c.close();}
});
test('Actual EVM capped supply and standard ERC20 transfers/allowances; no extra rewards or ether deposits',async()=>{
 const c=await chain(31337);
 try{
  const [alice,bob,carol]=c.signers,a=await alice.getAddress(),b=await bob.getAddress(),d=await carol.getAddress(),token=await deployed(c);
  let cursor=0n;
  for(let i=0;i<20;i++){const p=await info(token,c,a),s=find(p,cursor);cursor=s.nonce+1n;await mined(token,alice,p,s.nonce);}
  assert.equal(await token.totalSupply(),CAP);assert.equal(await token.balanceOf(a),CAP);
  const p=await info(token,c,b),s=find(p);await reject(token.connect(bob).mine.staticCall(p.epoch,s.nonce),'SupplyExhausted');
  await assert.rejects((async()=>{const tx=await token.connect(bob).mine(p.epoch,s.nonce,{gasLimit:150000});await tx.wait()})());
  assert.equal(await token.totalSupply(),CAP);assert.equal(await token.usedProof(s.digest),false);
  await (await token.transfer(b,parseEther('12'))).wait();assert.equal(await token.balanceOf(b),parseEther('12'));
  await (await token.connect(bob).approve(d,parseEther('3'))).wait();assert.equal(await token.allowance(b,d),parseEther('3'));
  await (await token.connect(carol).transferFrom(b,d,parseEther('3'))).wait();assert.equal(await token.balanceOf(d),parseEther('3'));assert.equal(await token.allowance(b,d),0n);
  await assert.rejects(token.connect(carol).transferFrom.staticCall(b,d,1n));await assert.rejects(token.connect(bob).transfer.staticCall(d,parseEther('10')));
  assert.equal(await token.balanceOf(a)+await token.balanceOf(b)+await token.balanceOf(d),CAP);
  await reject(token.transfer.staticCall(ZeroAddress,1n),'ERC20InvalidReceiver');
  await assert.rejects((async()=>{const tx=await alice.sendTransaction({to:await token.getAddress(),value:1n,gasLimit:40000});await tx.wait()})());
  assert.equal(await c.provider.getBalance(await token.getAddress()),0n);
 }finally{await c.close();}
});
