/* FJ Coin Lab: local teaching protocol, not a financial asset or network. */
export const VERSION=1, NETWORK='FJ-COIN-LAB-ONLY',MAX_BLOCKS=20,REWARD=5,SUPPLY_CAP=MAX_BLOCKS*REWARD,DIFFICULTY_BITS=10,GENESIS='0'.repeat(64),MAX_NONCE=0xffffffff;
export const MAX_ATTEMPTS=2048,MAX_MILLISECONDS=2200;
export const STORE_KEY='fj.coin.lab.v1';
const enc=new TextEncoder(),hex=v=>Array.from(v,x=>x.toString(16).padStart(2,'0')).join('');
const validId=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const validHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const candidateKeys=['ledgerId','height','previous','reward'];
const blockKeys=[...candidateKeys,'nonce','hash'];
const validNonce=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_NONCE;
function validCandidate(c){return exact(c,candidateKeys)&&validId(c.ledgerId)&&Number.isSafeInteger(c.height)&&c.height>=1&&c.height<=MAX_BLOCKS&&validHash(c.previous)&&c.reward===REWARD;}
export function emptyLedger(id=hex(crypto.getRandomValues(new Uint8Array(16)))){if(!validId(id))throw Error('Invalid lab identifier');return {version:VERSION,id,blocks:[]};}
export function nextCandidate(ledger){
 if(!exact(ledger,['version','id','blocks'])||ledger.version!==VERSION||!validId(ledger.id)||!Array.isArray(ledger.blocks)||ledger.blocks.length>=MAX_BLOCKS)return null;
 const previous=ledger.blocks.at(-1)?.hash??GENESIS;if(!validHash(previous))return null;
 return {ledgerId:ledger.id,height:ledger.blocks.length+1,previous,reward:REWARD};
}
export function header(candidate,nonce){
 if(!validCandidate(candidate)||!validNonce(nonce))throw Error('Invalid block header');
 // Explicit field order and network domain; no ambiguous object serialization.
 return JSON.stringify([NETWORK,VERSION,DIFFICULTY_BITS,candidate.ledgerId,candidate.height,candidate.previous,candidate.reward,nonce]);
}
export async function hashCandidate(candidate,nonce){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(header(candidate,nonce)))));}
export function meetsTarget(hash){return validHash(hash)&&hash.startsWith('00')&&parseInt(hash[2],16)<4;}
export async function verifyLedger(ledger){
 if(!exact(ledger,['version','id','blocks'])||ledger.version!==VERSION||!validId(ledger.id)||!Array.isArray(ledger.blocks)||ledger.blocks.length>MAX_BLOCKS)return false;
 let previous=GENESIS;
 for(let i=0;i<ledger.blocks.length;i++){
  const block=ledger.blocks[i],expected={ledgerId:ledger.id,height:i+1,previous,reward:REWARD};
  if(!exact(block,blockKeys)||!validNonce(block.nonce)||!meetsTarget(block.hash)||candidateKeys.some(k=>block[k]!==expected[k]))return false;
  if(await hashCandidate(expected,block.nonce)!==block.hash)return false;
  previous=block.hash;
 }
 return true;
}
export async function appendVerified(ledger,block){
 if(!await verifyLedger(ledger))throw Error('Ledger verification failed');
 const c=nextCandidate(ledger);
 if(!c||!exact(block,blockKeys)||candidateKeys.some(k=>block[k]!==c[k])||!validNonce(block.nonce)||!meetsTarget(block.hash)||await hashCandidate(c,block.nonce)!==block.hash)throw Error('Invalid proof of work');
 return {...ledger,blocks:[...ledger.blocks,{...block}]};
}
export async function decodeLedger(raw){
 if(typeof raw!=='string'||raw.length>20000)throw Error('Invalid local ledger');
 let ledger;try{ledger=JSON.parse(raw)}catch{throw Error('Invalid local ledger')}
 if(!await verifyLedger(ledger))throw Error('Local ledger verification failed');
 return ledger;
}
// One explicit, throttled attempt. The caller also sets a hard worker timeout.
// The worker never reads localStorage, accounts or wallets.
export async function mineOnce(candidate,startNonce=0,{now=()=>performance.now(),sleep=()=>new Promise(r=>setTimeout(r,8)),progress=()=>{},stopped=()=>false}={}){
 if(!validCandidate(candidate)||!validNonce(startNonce))throw Error('Invalid lab request');
 const started=now();let attempts=0,nonce=startNonce;
 while(attempts<MAX_ATTEMPTS&&nonce<=MAX_NONCE&&now()-started<MAX_MILLISECONDS&&!stopped()){
  const hash=await hashCandidate(candidate,nonce);attempts++;
  if(stopped()||now()-started>=MAX_MILLISECONDS)break;
  if(meetsTarget(hash))return {status:'found',block:{...candidate,nonce,hash},attempts,nextNonce:nonce===MAX_NONCE?0:nonce+1};
  nonce++;
  if(attempts%16===0){progress({attempts,nextNonce:nonce>MAX_NONCE?0:nonce,hash});await sleep();}
 }
 return {status:'stopped',attempts,nextNonce:nonce>MAX_NONCE?0:nonce};
}
