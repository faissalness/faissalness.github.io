import {Wallet,Transaction,getAddress,hexlify,randomBytes,keccak256} from './vendor/ethers-6.18.0.mjs';

export const LAB_ORIGIN='https://fj-wallet-lab.jimyass.workers.dev',RPC='https://ethereum-sepolia-rpc.publicnode.com',CHAIN=11155111n,CHAIN_HEX='0xaa36a7';
export const VAULT_KEY='fj-lab-v1',PENDING_KEY='fj-lab-pending-v1';
const WEI=10n**18n,GWEI=10n**9n,MAX=10n*WEI;
export class LabError extends Error{}
const fail=m=>new LabError(m);
export function trustedOrigin(origin){return origin===LAB_ORIGIN||/^http:\/\/(?:127\.0\.0\.1|localhost):[0-9]{1,5}$/.test(origin)}
export function passphrase(value){if(typeof value!=='string'||value.length<14||value.length>128||!value.trim()||/[\u0000-\u001f]/.test(value))throw fail('Use a unique passphrase of 14–128 characters.');return value}
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
const rawHex=(v,n)=>typeof v==='string'&&new RegExp('^[a-f0-9]{'+n+'}$','i').test(v);
export function readVault(raw){
 if(typeof raw!=='string'||raw.length>8192)throw fail('Invalid Lab backup.');
 let p;try{p=JSON.parse(raw)}catch{throw fail('Invalid Lab backup.')}
 if(!keys(p,['format','chain','keystore'])||p.format!=='fj-sepolia-lab-v1'||p.chain!==11155111)throw fail('Restore only a backup created by this Lab.');
 const v=p.keystore,c=v?.Crypto,k=c?.kdfparams;
 if(!keys(v,['address','id','version','Crypto'])||v.version!==3||!rawHex(v.address,40)||typeof v.id!=='string'||!(/^[a-f0-9-]{36}$/i.test(v.id))||!keys(c,['cipher','cipherparams','ciphertext','kdf','kdfparams','mac'])||c.cipher!=='aes-128-ctr'||!keys(c.cipherparams,['iv'])||!rawHex(c.cipherparams.iv,32)||!rawHex(c.ciphertext,64)||!rawHex(c.mac,64)||c.kdf!=='scrypt'||!keys(k,['salt','n','dklen','p','r'])||!rawHex(k.salt,64)||k.n!==131072||k.dklen!==32||k.p!==1||k.r!==8)throw fail('Backup format or security parameters are unsupported.');
 return {raw:JSON.stringify(p),address:getAddress('0x'+v.address.toLowerCase()),keystore:JSON.stringify(v)};
}
export async function makeVault(password){
 passphrase(password);
 let w;try{w=new Wallet(hexlify(randomBytes(32)))}catch{throw fail('Secure key generation failed. Try again on a trusted device.')}
 const encrypted=await w.encrypt(password);
 const v=readVault(JSON.stringify({format:'fj-sepolia-lab-v1',chain:11155111,keystore:JSON.parse(encrypted)}));
 return v.raw; // Never return plaintext private material from creation.
}
export async function unlockVault(raw,password){
 const v=readVault(raw);passphrase(password);
 let wallet;try{wallet=await Wallet.fromEncryptedJson(v.keystore,password)}catch{throw fail('Incorrect passphrase or damaged backup.')}
 if(wallet.address!==v.address)throw fail('Backup address verification failed.');
 return wallet;
}
export function info(wallet){return {address:wallet.address,publicKey:wallet.signingKey.publicKey}}
export function quantity(x){if(typeof x!=='string'||!/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})$/.test(x))throw fail('Unexpected Sepolia RPC response.');return BigInt(x)}
const hex=x=>'0x'+x.toString(16);
export function amountWei(value){
 if(typeof value!=='string'||!/^(?:0|[1-9][0-9]{0,1})(?:\.[0-9]{1,18})?$/.test(value))throw fail('Enter a positive test ETH amount, up to 18 decimals.');
 const [w,f='']=value.split('.'),n=BigInt(w)*WEI+BigInt(f.padEnd(18,'0'));if(n<=0n||n>MAX)throw fail('Lab transfer limit is 10 test ETH.');return n;
}
export function ether(n){const whole=n/WEI,part=(n%WEI).toString().padStart(18,'0').replace(/0+$/,'');return whole.toString()+(part?'.'+part:'')}
const address=x=>{if(typeof x!=='string'||!/^0x[0-9a-fA-F]{40}$/.test(x)||/^0x0{40}$/i.test(x))throw fail('Enter a full nonzero Ethereum address.');try{return getAddress(x)}catch{throw fail('Invalid address checksum.')}};
const hash=x=>typeof x==='string'&&/^0x[a-f0-9]{64}$/i.test(x);
const READ=new Set(['eth_chainId','eth_getBalance','eth_getTransactionCount','eth_getCode','eth_estimateGas','eth_maxPriorityFeePerGas','eth_getBlockByNumber','eth_getTransactionReceipt']);
// All network access is a fixed public HTTPS Sepolia endpoint. No arbitrary RPC, account token or analytics.
export function makeRPC(fetcher=globalThis.fetch){let sequence=0;
 return async(method,params=[])=>{
  if(!READ.has(method)&&method!=='eth_sendRawTransaction')throw fail('Unsupported Lab RPC method.');
  if(method==='eth_sendRawTransaction'){
   try{if(params.length!==1||typeof params[0]!=='string'||params[0].length>1500)throw Error();const tx=Transaction.from(params[0]);if(tx.type!==2||tx.chainId!==CHAIN||!tx.signature||!tx.to||address(tx.to)!==tx.to||tx.data!=='0x'||tx.value<=0n||tx.value>MAX||tx.accessList.length!==0)throw Error();}
   catch{throw fail('Only signed native Sepolia Lab transfers can be broadcast.');}
  }

  const id=++sequence,body=JSON.stringify({jsonrpc:'2.0',id,method,params});
  if(body.length>4096)throw fail('Unexpected RPC request size.');
  try{
   const r=await fetcher(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!r.ok||!r.body)throw Error();
   const rd=r.body.getReader(),dec=new TextDecoder();let text='',n=0;
   while(true){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>131072){await rd.cancel();throw Error();}text+=dec.decode(value,{stream:true})}text+=dec.decode();
   const j=JSON.parse(text);if(j?.jsonrpc!=='2.0'||j.id!==id||Object.hasOwn(j,'error')||!Object.hasOwn(j,'result'))throw Error();
   return j.result;
  }catch{throw fail('Sepolia RPC unavailable or rejected the request. Check activity before retrying.')}
 }
}
const requireChain=async rpc=>{if(quantity(await rpc('eth_chainId'))!==CHAIN)throw fail('RPC did not report Sepolia. No transaction allowed.')};
export async function readBalance(rpc,owner){await requireChain(rpc);const balance=quantity(await rpc('eth_getBalance',[address(owner),'latest']));await requireChain(rpc);return balance}
const pendingPreviews=new WeakMap();
export async function prepare(rpc,w,recipient,amount,{clock=Date.now}={}){
 const from=address(w.address),to=address(recipient),value=amountWei(amount);
 if(from===to)throw fail('Choose a different recipient.');
 await requireChain(rpc);
 if(await rpc('eth_getCode',[to,'latest'])!=='0x')throw fail('Only ordinary address recipients are supported.');
 const nonce=quantity(await rpc('eth_getTransactionCount',[from,'pending']));
 if(nonce>BigInt(Number.MAX_SAFE_INTEGER))throw fail('Unsupported nonce.');
 const gas=quantity(await rpc('eth_estimateGas',[{from,to,value:hex(value),data:'0x'}]));
 const priority=quantity(await rpc('eth_maxPriorityFeePerGas'));
 const baseFee=quantity((await rpc('eth_getBlockByNumber',['latest',false]))?.baseFeePerGas);
 const cap=baseFee*2n+priority;
 if(gas<21000n||gas>100000n||priority>100n*GWEI||cap===0n||cap>1000n*GWEI)throw fail('Network fee outside Lab safety limits.');
 const maxFee=gas*cap,balance=quantity(await rpc('eth_getBalance',[from,'latest']));
 if(balance<value+maxFee)throw fail('Insufficient test ETH for amount and maximum fee.');
 await requireChain(rpc);
 const preview=Object.freeze({from,to,value,nonce:Number(nonce),gas,priority,cap,maxFee,expires:clock()+60000});
 pendingPreviews.set(preview,{rpc,w,used:false});return preview;
}
export async function signAndBroadcast(rpc,w,preview,{confirmed=false,backupConfirmed=false,guard=()=>false,onSigned=()=>{throw fail('Record pending transaction before broadcast.')},clock=Date.now}={}){
 const state=pendingPreviews.get(preview);
 if(!state||state.used||state.rpc!==rpc||state.w!==w||!confirmed||!backupConfirmed||!guard()||clock()>=preview.expires)throw fail('Confirm backup and review a fresh Sepolia transfer.');
 state.used=true;
 await requireChain(rpc);
 if(await rpc('eth_getCode',[preview.to,'latest'])!=='0x'||quantity(await rpc('eth_getTransactionCount',[preview.from,'pending']))!==BigInt(preview.nonce)||quantity(await rpc('eth_getBalance',[preview.from,'latest']))<preview.value+preview.maxFee)throw fail('Recipient, nonce or balance changed. Review again.');
 if(quantity((await rpc('eth_getBlockByNumber',['latest',false]))?.baseFeePerGas)>preview.cap-preview.priority)throw fail('Fee changed. Review again.');
 await requireChain(rpc);
 if(!guard()||clock()>=preview.expires)throw fail('Wallet locked or review expired. Nothing signed.');
 const tx={type:2,chainId:CHAIN,nonce:preview.nonce,to:preview.to,value:preview.value,gasLimit:preview.gas,maxFeePerGas:preview.cap,maxPriorityFeePerGas:preview.priority,data:'0x',accessList:[]};
 const raw=await w.signTransaction(tx),signed=Transaction.from(raw);
 // Independently decode and verify full exact payload before any transmission. No mainnet signature.
 if(signed.type!==2||signed.chainId!==CHAIN||signed.from!==preview.from||signed.to!==preview.to||signed.value!==preview.value||signed.nonce!==preview.nonce||signed.gasLimit!==preview.gas||signed.maxFeePerGas!==preview.cap||signed.maxPriorityFeePerGas!==preview.priority||signed.data!=='0x'||signed.accessList.length!==0)throw fail('Signed transaction verification failed.');
 const localHash=keccak256(raw);
 if(!guard()||clock()>=preview.expires)throw fail('Wallet locked or review expired. Nothing broadcast.');
 // The UI stores only the public hash before network submission. Never persist raw signed bytes.
 onSigned({hash:localHash,nonce:preview.nonce,address:preview.from});
 let returned;try{returned=await rpc('eth_sendRawTransaction',[raw])}catch{throw fail('Broadcast outcome unknown. Check the recorded transaction hash before any retry.')}
 if(!hash(returned)||returned.toLowerCase()!==localHash.toLowerCase())throw fail('Broadcast response mismatch. Check the recorded transaction hash.');
 return localHash;
}
export async function transactionStatus(rpc,id){
 if(!hash(id))throw fail('Invalid transaction hash.');
 await requireChain(rpc);const receipt=await rpc('eth_getTransactionReceipt',[id]);
 if(receipt===null)return {state:'unknown'};
 if(!receipt||receipt.transactionHash?.toLowerCase()!==id.toLowerCase()||!hash(receipt.blockHash)||quantity(receipt.blockNumber)<0n)throw fail('Invalid receipt.');
 const state=quantity(receipt.status);if(state!==0n&&state!==1n)throw fail('Invalid receipt status.');
 await requireChain(rpc);return {state:state===1n?'included':'failed'};
}
export function pendingRecord(raw){
 if(raw==null)return null;
 try{const p=JSON.parse(raw);if(!keys(p,['hash','nonce','address','createdAt'])||!hash(p.hash)||!Number.isSafeInteger(p.nonce)||p.nonce<0||!Number.isSafeInteger(p.createdAt)||p.createdAt<=0||p.createdAt>Date.now()+60000)throw Error();return {hash:p.hash,nonce:p.nonce,address:address(p.address),createdAt:p.createdAt}}catch{throw fail('Pending transaction record is damaged. Check wallet activity and do not send.')}
}
export const message=e=>e instanceof LabError?e.message:'Lab request failed. No automatic retry.';

export async function canClearPending(rpc,p,clock=Date.now){
 if(!p||clock()-p.createdAt<300000)return false;
 if((await transactionStatus(rpc,p.hash)).state!=='unknown')return false;
 await requireChain(rpc);const nonce=quantity(await rpc('eth_getTransactionCount',[p.address,'pending']));await requireChain(rpc);
 return nonce===BigInt(p.nonce);
}
