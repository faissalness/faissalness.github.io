/* No app/backend network. All RPC requests are made through the user's injected wallet. */
export const MAINNET='0x1',SEPOLIA='0xaa36a7';
const WEI=10n**18n,MAX=(1n<<256n)-1n;
export class WalletError extends Error {}
const bad=message=>new WalletError(message);
const addressRE=/^0x[0-9a-fA-F]{40}$/;
const hashRE=/^0x[0-9a-fA-F]{64}$/;
export function address(value){if(typeof value!=='string'||!addressRE.test(value)||/^0x0{40}$/i.test(value))throw bad('Enter a complete, nonzero Ethereum address (0x and 40 hex characters).');return value.toLowerCase()}
export function quantity(value){if(typeof value!=='string'||!/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})$/.test(value))throw bad('The wallet returned an invalid quantity.');return BigInt(value)}
const hex=n=>'0x'+n.toString(16);
export function wei(value){
 if(typeof value!=='string'||value.length>60||!/^(?:0|[1-9][0-9]{0,38})(?:\.[0-9]{1,18})?$/.test(value))throw bad('Use a positive decimal amount, up to 18 decimal places.');
 const [whole,fraction='']=value.split('.'),n=BigInt(whole)*WEI+BigInt(fraction.padEnd(18,'0'));
 if(n<=0n||n>MAX)throw bad('Amount must be positive and within Ethereum limits.');return n;
}
export function ether(n){if(typeof n!=='bigint'||n<0n)throw bad('Invalid balance.');const whole=n/WEI,part=(n%WEI).toString().padStart(18,'0').replace(/0+$/,'');return whole.toString()+(part?'.'+part:'')}
export function chainName(chain){return chain===MAINNET?'Ethereum Mainnet':chain===SEPOLIA?'Sepolia Testnet':'Unsupported network'}
export function explorer(chain,kind,value){
 const base=chain===MAINNET?'https://etherscan.io':chain===SEPOLIA?'https://sepolia.etherscan.io':null;
 if(!base)return null;
 if(kind==='address')return base+'/address/'+address(value);
 if(kind==='tx'&&typeof value==='string'&&hashRE.test(value))return base+'/tx/'+value.toLowerCase();
 return null;
}
async function rpc(provider,method,params=[]){if(!provider||typeof provider.request!=='function')throw bad('Open a trusted Ethereum browser wallet first.');return provider.request({method,params})}
const chain=async p=>hex(quantity(await rpc(p,'eth_chainId')));
const accounts=async(p,ask=false)=>{
 const a=await rpc(p,ask?'eth_requestAccounts':'eth_accounts');
 if(!Array.isArray(a)||a.length>100)throw bad('Invalid account response.');
 return a.map(address);
};
export async function connect(provider){return accounts(provider,true)}
export async function snapshot(provider,watchAddress=null){
 const c=await chain(provider),a=watchAddress?address(watchAddress):(await accounts(provider))[0]||null;
 let balance=null;
 if(a&&[MAINNET,SEPOLIA].includes(c))balance=quantity(await rpc(provider,'eth_getBalance',[a,'latest']));
 if(await chain(provider)!==c||(!watchAddress&&((await accounts(provider))[0]||null)!==a))throw bad('Wallet account or network changed. Refresh.');
 return {chain:c,address:a,balance,watch:watchAddress!==null};
}
async function requireSepolia(p,from){
 if(await chain(p)!==SEPOLIA)throw bad('Select Sepolia in your wallet first. Mainnet is read-only.');
 if((await accounts(p))[0]!==from)throw bad('Active wallet account changed. Review again.');
}
const livePreviews=new WeakMap();
export async function prepareTransfer(provider,from,recipient,amount,{clock=Date.now}={}){
 const sender=address(from),to=address(recipient),value=wei(amount);
 if(sender===to)throw bad('Choose a different recipient.');
 await requireSepolia(provider,sender);
 // EIP-5792 chain-bound requests only. No fallback to active-chain sendTransaction.
 const capabilities=await rpc(provider,'wallet_getCapabilities',[sender,[SEPOLIA]]);
 if(!capabilities||typeof capabilities!=='object'||!Object.hasOwn(capabilities,SEPOLIA)||!capabilities[SEPOLIA]||typeof capabilities[SEPOLIA]!=='object')throw bad('This wallet does not expose a compatible Sepolia transfer API. Use your wallet app directly.');
 const code=await rpc(provider,'eth_getCode',[to,'latest']);
 if(code!=='0x')throw bad('Recipient is a contract or delegated account. Only ordinary addresses are supported here.');
 const tx={from:sender,to,value:hex(value),data:'0x'};
 const gas=quantity(await rpc(provider,'eth_estimateGas',[tx])),gasPrice=quantity(await rpc(provider,'eth_gasPrice'));
 const balance=quantity(await rpc(provider,'eth_getBalance',[sender,'latest']));
 if(gas===0n||gasPrice===0n||balance<value+gas*gasPrice)throw bad('Insufficient test ETH for amount and estimated network fee.');
 await requireSepolia(provider,sender);
 const preview=Object.freeze({chain:SEPOLIA,from:sender,to,value,gas,gasPrice,estimatedFee:gas*gasPrice,balance,expiresAt:clock()+60000});
 livePreviews.set(preview,{provider,used:false});return preview;
}
export async function sendTransfer(provider,preview,{confirmed=false,clock=Date.now}={}){
 const state=livePreviews.get(preview);
 if(!state||state.provider!==provider||state.used||confirmed!==true||preview.expiresAt<=clock())throw bad('Review a fresh transfer before continuing.');
 // Consume once before any asynchronous check; rejection/error must never auto-retry.
 state.used=true;
 await requireSepolia(provider,preview.from);
 const code=await rpc(provider,'eth_getCode',[preview.to,'latest']);
 if(code!=='0x')throw bad('Recipient changed. Review again.');
 const balance=quantity(await rpc(provider,'eth_getBalance',[preview.from,'latest']));
 if(balance<preview.value+preview.estimatedFee)throw bad('Insufficient test ETH. Review again.');
 await requireSepolia(provider,preview.from);
 if(preview.expiresAt<=clock())throw bad('Review expired. Prepare again.');
 // EIP-5792 mandates executing on this chain/from; do not use eth_sendTransaction.
 const result=await rpc(provider,'wallet_sendCalls',[{version:'2.0.0',chainId:SEPOLIA,from:preview.from,atomicRequired:false,calls:[{to:preview.to,value:hex(preview.value),data:'0x'}]}]);
 if(typeof result?.id!=='string'||!/^0x[0-9a-fA-F]{1,8192}$/.test(result.id))throw bad('Wallet response unclear. Check its activity before trying again.');
 return {id:result.id,chain:SEPOLIA,from:preview.from};
}
export async function transferStatus(provider,pending){
 if(!pending||pending.chain!==SEPOLIA||typeof pending.id!=='string'||!/^0x[0-9a-fA-F]{1,8192}$/.test(pending.id))throw bad('No active transfer to check.');
 await requireSepolia(provider,address(pending.from));
 const result=await rpc(provider,'wallet_getCallsStatus',[pending.id]);
 if(result?.id!==pending.id||hex(quantity(result.chainId))!==SEPOLIA||!Number.isInteger(result.status))throw bad('The wallet returned an unexpected transfer status.');
 if(result.status===100)return {status:'pending',hash:null};
 if(result.status===200){
  const receipt=Array.isArray(result.receipts)&&result.receipts.length===1?result.receipts[0]:null;
  if(!receipt||quantity(receipt.status)!==1n||!hashRE.test(receipt.transactionHash))return {status:'unverified',hash:null};
  return {status:'included',hash:receipt.transactionHash};
 }
 if([400,500,600].includes(result.status))return {status:'failed',hash:null};
 return {status:'unverified',hash:null};
}
export function errorText(error){
 if(error?.code===4001)return 'Wallet rejected the request. Nothing will be retried automatically.';
 if([4200,-32601,5700].includes(error?.code))return 'Your wallet does not support this request. Use the wallet app directly.';
 // Never echo raw provider errors (may contain addresses, URLs, credentials or other data).
 if(error?.code!==undefined)return 'Wallet request failed or was interrupted. Check wallet activity before retrying.';
 return error instanceof WalletError?error.message:'Wallet unavailable. Review its activity and retry only if safe.';
}

// Planning helpers use exact native units and do not request or move funds.
const SCALE=100000000n;
export const FIAT_QUOTES=Object.freeze(['USD','EUR','SEK']);
const fiatCode=value=>{if(!FIAT_QUOTES.includes(value))throw bad('Choose USD, EUR or SEK.');return value};
export function savingsProgress(balance,targetInput){
 if(typeof balance!=='bigint'||balance<0n)throw bad('View a mainnet balance first.');
 const target=wei(targetInput),remaining=balance>=target?0n:target-balance;
 return {target,remaining,percent:Math.min(100,Number((balance*1000n)/target)/10),reached:remaining===0n};
}
export function manualRate(raw,quote){
 fiatCode(quote);
 if(typeof raw!=='string'||!/^(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,8})?$/.test(raw))throw bad('Enter a positive rate with up to 8 decimal places.');
 const [w,f='']=raw.split('.'),units=BigInt(w)*SCALE+BigInt(f.padEnd(8,'0'));
 if(units<=0n)throw bad('Rate must be positive.');
 return {quote,units,display:raw,source:'Manual rate',date:null,fetchedAt:null};
}
export async function referenceRate(quote,{fetcher=globalThis.fetch,clock=Date.now}={}){
 fiatCode(quote);
 // Fixed public currency symbols only: never send address, account, wallet balance or amount.
 const endpoint='https://api.frankfurter.dev/v2/rate/eth/'+quote.toLowerCase();
 let raw;
 try{
  const response=await fetcher(endpoint,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(7000)});
  if(!response.ok||!response.headers.get('Content-Type')?.toLowerCase().includes('application/json')||!response.body)throw Error();
  const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,text='';
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();throw Error();}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();
  raw=JSON.parse(text);
 }catch{throw bad('Reference rate unavailable. Enter a manual rate or try again later.');}
 const fetchedAt=clock(),date=raw?.date,ts=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date+'T00:00:00Z'):NaN;
 if(raw?.base!=='ETH'||raw.quote!==quote||!Number.isFinite(raw.rate)||raw.rate<=0||raw.rate>=1e9||!Number.isFinite(ts)||new Date(ts).toISOString().slice(0,10)!==date||ts>fetchedAt+86400000||fetchedAt-ts>8*86400000)throw bad('Reference rate is invalid or too old. Enter a manual rate.');
 let normalized;try{normalized=manualRate(raw.rate.toFixed(8).replace(/\.?0+$/,''),quote)}catch{throw bad('Reference rate is out of range. Enter a manual rate.');}
 return {...normalized,source:'Frankfurter reference rate',date,fetchedAt};
}
export function conversionEstimate(amount,rate){
 const value=wei(amount);
 if(!rate||typeof rate.units!=='bigint'||rate.units<=0n||rate.units>=1000000000n*SCALE)throw bad('Select or enter a valid rate.');
 fiatCode(rate.quote);
 if(rate.source==='Frankfurter reference rate'&&(!Number.isFinite(rate.fetchedAt)||Date.now()-rate.fetchedAt>86400000))throw bad('Refresh this reference rate before estimating.');
 // Round local approximate fiat value to currency cents; exact BigInt avoids binary float drift.
 const denom=WEI*SCALE,cents=(value*rate.units*100n+denom/2n)/denom;
 return {quote:rate.quote,cents,display:(cents/100n).toString()+'.'+(cents%100n).toString().padStart(2,'0')};
}
function abiWord(raw){if(typeof raw!=='string'||!/^0x[0-9a-fA-F]{64}$/.test(raw))throw bad('Token contract returned an invalid read response.');return BigInt(raw)}
export async function readTokenBalance(provider,currentChain,holder,contract){
 const owner=address(holder),token=address(contract);
 if(![MAINNET,SEPOLIA].includes(currentChain)||await chain(provider)!==currentChain)throw bad('Select a supported network and refresh.');
 const code=await rpc(provider,'eth_getCode',[token,'latest']);
 if(typeof code!=='string'||!/^0x(?:[0-9a-fA-F]{2}){1,65536}$/.test(code))throw bad('No supported contract at that address.');
 if(await chain(provider)!==currentChain)throw bad('Wallet account or network changed. Refresh.');
 const decimals=abiWord(await rpc(provider,'eth_call',[{to:token,data:'0x313ce567',gas:'0x186a0'},'latest']));
 if(decimals>36n)throw bad('Token decimals outside supported range.');
 if(await chain(provider)!==currentChain)throw bad('Wallet account or network changed. Refresh.');
 const balance=abiWord(await rpc(provider,'eth_call',[{to:token,data:'0x70a08231'+owner.slice(2).padStart(64,'0'),gas:'0x186a0'},'latest']));
 if(await chain(provider)!==currentChain)throw bad('Wallet account or network changed. Refresh.');
 const unit=10n**decimals,whole=balance/unit,frac=decimals?(balance%unit).toString().padStart(Number(decimals),'0').replace(/0+$/,''):'';
 return {contract:token,decimals:Number(decimals),display:whole.toString()+(frac?'.'+frac:'')};
}
