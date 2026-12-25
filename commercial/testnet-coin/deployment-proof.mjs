/* Private readiness verifier, no RPC configuration or signing. */
import {Contract,getAddress,getCreateAddress,keccak256,toBeHex} from 'ethers';
const ALLOWED=new Set([31337n,11155111n]);
const CAP=100n*10n**18n,REWARD=5n*10n**18n,TARGET=(2n**256n-1n)>>10n;
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x);
function check(ok,message){if(!ok)throw Error(message);}
export function requireTestChain(chainId){const id=BigInt(chainId);check(ALLOWED.has(id),'Unsupported test chain');return id;}
export function expectedRuntime(artifact,parentHash){
 check(hash(parentHash)&&!/^0x0+$/.test(parentHash),'Invalid deployment parent hash');
 const refs=artifact.immutableReferences;
 check(refs&&Object.keys(refs).length===2&&Array.isArray(refs._cap)&&refs._cap.length&&Array.isArray(refs.initialSeed)&&refs.initialSeed.length,'Unexpected immutable declarations');
 let code=artifact.runtime.slice(2);
 const known={_cap:toBeHex(CAP,32).slice(2),initialSeed:parentHash.slice(2).toLowerCase()};
 const touched=new Set();
 for(const [key,slots] of Object.entries(refs))for(const slot of slots){
  const {start,length}=slot;check(Number.isSafeInteger(start)&&start>=0&&length===32&&(start+length)*2<=code.length,'Invalid immutable slot');
  for(let i=start;i<start+length;i++){check(!touched.has(i),'Overlapping immutable slots');touched.add(i);}
  const from=start*2,to=(start+length)*2;check(/^0+$/.test(code.slice(from,to)),'Unexpected compiler runtime placeholder');
  code=code.slice(0,from)+known[key]+code.slice(to);
 }
 return '0x'+code;
}
export async function verifyDeployment(provider,artifact,{chainId,contractAddress,creationTx,requiredCodeHash}){
 const expected=requireTestChain(chainId);
 check((await provider.getNetwork()).chainId===expected,'Wrong provider network');
 const address=getAddress(contractAddress);check(hash(creationTx),'Invalid creation hash');check(hash(requiredCodeHash),'Expected independently reviewed runtime hash required');
 const tx=await provider.getTransaction(creationTx),receipt=await provider.getTransactionReceipt(creationTx);
 check(tx&&receipt&&receipt.status===1&&tx.to===null&&tx.chainId===expected,'Missing successful test deployment');
 check(tx.hash.toLowerCase()===creationTx.toLowerCase()&&receipt.hash.toLowerCase()===creationTx.toLowerCase()&&tx.blockHash===receipt.blockHash&&tx.blockNumber===receipt.blockNumber,'Wrong creation transaction');
 check(getAddress(receipt.contractAddress)===address&&getCreateAddress({from:tx.from,nonce:tx.nonce})===address,'Creation address mismatch');
 check(tx.data.toLowerCase()===artifact.bytecode.toLowerCase(),'Creation bytecode mismatch');
 const block=await provider.getBlock(receipt.blockNumber);
 check(block&&block.hash===receipt.blockHash&&hash(block.parentHash),'Deployment block unavailable');
 const expectedCode=expectedRuntime(artifact,block.parentHash);
 const code=await provider.getCode(address);
 check(code.toLowerCase()===expectedCode.toLowerCase(),'Runtime bytecode mismatch');
 const codeHash=keccak256(code);
 check(codeHash.toLowerCase()===requiredCodeHash.toLowerCase(),'Approved runtime hash mismatch');
 const token=new Contract(address,artifact.abi,provider);
 const [name,symbol,decimals,cap,reward,target,epochBlocks,total]=await Promise.all([token.name(),token.symbol(),token.decimals(),token.cap(),token.REWARD(),token.TARGET(),token.EPOCH_BLOCKS(),token.totalSupply()]);
 check(name==='FJ Test Coin - No Value'&&symbol==='FJTEST'&&decimals===18n&&cap===CAP&&reward===REWARD&&target===TARGET&&epochBlocks===64n&&total>=0n&&total<=cap,'Token metadata or supply mismatch');
 check((await provider.getNetwork()).chainId===expected,'Provider network changed');
 return {chainId:expected,address,creationTx:tx.hash,creationBlock:receipt.blockNumber,creationBlockHash:receipt.blockHash,codeHash,name,symbol,decimals,cap,reward,total};
}
