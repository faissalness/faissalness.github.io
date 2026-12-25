/* Only an in-process disposable EVM. No RPC/URL, wallet input, key handling, or public chain. */
import ganache from 'ganache';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {AbiCoder,BrowserProvider,ContractFactory,ZeroAddress,sha256,parseEther,formatEther,keccak256} from 'ethers';
import {compile} from './compile.mjs';
import {requireTestChain,verifyDeployment,expectedRuntime} from './deployment-proof.mjs';
const types=['bytes32','uint256','address','address','uint256','bytes32','uint256'];
const coder=AbiCoder.defaultAbiCoder();
function check(ok,m){if(!ok)throw Error(m);}
async function mined(token,context,miner){
 const address=await miner.getAddress(),domain=await token.DOMAIN(),[epoch,seed]=await token.currentChallenge(),target=await token.TARGET(),contract=await token.getAddress();
 for(let nonce=0n;nonce<65536n;nonce++){
  const proof=sha256(coder.encode(types,[domain,context.chainId,contract,address,epoch,seed,nonce]));
  if(BigInt(proof)>target)continue;
  check(await token.proofFor(address,epoch,nonce)===proof,'On-chain proof mismatch');
  const tx=await token.connect(miner).mine(epoch,nonce);const r=await tx.wait();
  check(r.status===1&&await token.usedProof(proof),'Mining unsuccessful');
  return {hash:r.hash,proof,nonce,epoch};
 }
 throw Error('Bounded local mining attempt did not find a proof');
}
async function balance(token,address){return await token.balanceOf(address);}
async function sent(token,context,from,to,amount){
 check((await context.provider.getNetwork()).chainId===context.chainId,'Chain mismatch before transfer');
 const sender=await from.getAddress(),destination=await to.getAddress();
 check(sender!==destination&&destination!==ZeroAddress&&amount>0n,'Invalid fixture transfer');
 const [senderBefore,receiverBefore]=await Promise.all([balance(token,sender),balance(token,destination)]);
 check(senderBefore>=amount,'Insufficient test balance');
 const tx=await token.connect(from).transfer(destination,amount),receipt=await tx.wait();
 check(receipt.status===1&&receipt.to.toLowerCase()===(await token.getAddress()).toLowerCase(),'Test transfer not confirmed');
 const events=receipt.logs.filter(l=>l.address.toLowerCase()===receipt.to.toLowerCase()).map(l=>{try{return token.interface.parseLog(l)}catch{return null}}).filter(l=>l?.name==='Transfer');
 check(events.length===1&&events[0].args.from===sender&&events[0].args.to===destination&&events[0].args.value===amount,'Transfer event mismatch');
 const [senderAfter,receiverAfter]=await Promise.all([balance(token,sender),balance(token,destination)]);
 check(senderAfter===senderBefore-amount&&receiverAfter===receiverBefore+amount,'Test balance mismatch after settlement');
 check((await context.provider.getNetwork()).chainId===context.chainId,'Chain mismatch after transfer');
 return {transaction:receipt.hash,sender,destination,amount:formatEther(amount),senderBefore:formatEther(senderBefore),senderAfter:formatEther(senderAfter),receiverBefore:formatEther(receiverBefore),receiverAfter:formatEther(receiverAfter)};
}
const json=value=>JSON.stringify(value,(_,v)=>typeof v==='bigint'?v.toString():v,2);
export async function runLocalTransferDemo(chainId=31337n){
 const id=requireTestChain(chainId);
 // Only a private in-memory provider. No HTTP listener or public network, even for ID 11155111.
 const transport=ganache.provider({chain:{chainId:Number(id),hardfork:'shanghai'},wallet:{deterministic:true,totalAccounts:2},logging:{quiet:true}});
 const provider=new BrowserProvider(transport,undefined,{cacheTimeout:-1});provider.pollingInterval=15;
 try{
  const [alice,bob]=await Promise.all([provider.getSigner(0),provider.getSigner(1)]),artifact=compile(),factory=new ContractFactory(artifact.abi,artifact.bytecode,alice);
  const token=await factory.deploy();await token.waitForDeployment();const created=token.deploymentTransaction();
  const context={chainId:id,provider};
  const receipt=await provider.getTransactionReceipt(created.hash),block=await provider.getBlock(receipt.blockNumber);
  const requiredCodeHash=keccak256(expectedRuntime(artifact,block.parentHash));
  const verified=await verifyDeployment(provider,artifact,{chainId:id,contractAddress:await token.getAddress(),creationTx:created.hash,requiredCodeHash});
  check(verified.total===0n,'Unexpected initial supply');
  const mining=await mined(token,context,alice);
  const send=await sent(token,context,alice,bob,parseEther('2'));
  const returnTransfer=await sent(token,context,bob,alice,parseEther('1'));
  const a=await alice.getAddress(),b=await bob.getAddress(),[aliceBalance,bobBalance,total]=await Promise.all([balance(token,a),balance(token,b),token.totalSupply()]);
  check(aliceBalance===parseEther('4')&&bobBalance===parseEther('1')&&total===parseEther('5')&&aliceBalance+bobBalance===total,'Final supply mismatch');
  return {mode:'DISPOSABLE LOCAL EVM ONLY — TEST TOKENS, NO VALUE, NOT PUBLIC',network:{chainId:id,simulated:true},contract:verified,mining,send,returnTransfer,final:{alice:formatEther(aliceBalance),bob:formatEther(bobBalance),supply:formatEther(total)}};
 }finally{provider.destroy();await transport.disconnect();}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==2)throw Error('Demo accepts no command-line network, wallet, address or credential arguments');
 console.log(json(await runLocalTransferDemo()));
}
