/* Public address reads only. No signing, custody, persistence or account access. */
const networks=Object.freeze({
 bitcoin:Object.freeze({name:'Bitcoin',symbol:'BTC',decimals:8,provider:'Blockstream',externalOnly:true,explorer:'https://blockstream.info/address/'}),
 ethereum:Object.freeze({name:'Ethereum',symbol:'ETH',decimals:18,provider:'PublicNode',endpoint:'https://ethereum-rpc.publicnode.com',chain:'0x1',explorer:'https://etherscan.io/address/'}),
 base:Object.freeze({name:'Base',symbol:'ETH',decimals:18,provider:'PublicNode',endpoint:'https://base-rpc.publicnode.com',chain:'0x2105',explorer:'https://basescan.org/address/'}),
 optimism:Object.freeze({name:'Optimism',symbol:'ETH',decimals:18,provider:'PublicNode',endpoint:'https://optimism-rpc.publicnode.com',chain:'0xa',explorer:'https://optimistic.etherscan.io/address/'}),
 polygon:Object.freeze({name:'Polygon',symbol:'POL',decimals:18,provider:'PublicNode',endpoint:'https://polygon-bor-rpc.publicnode.com',chain:'0x89',explorer:'https://polygonscan.com/address/'}),
 solana:Object.freeze({name:'Solana',symbol:'SOL',decimals:9,provider:'PublicNode',endpoint:'https://solana-rpc.publicnode.com',genesis:'5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',explorer:'https://explorer.solana.com/address/'})
});
export const NETWORKS=networks;
const fail=msg=>new Error(msg);
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(s){
 if(!/^[1-9A-HJ-NP-Za-km-z]{1,65}$/.test(s))throw fail('Invalid public address.');
 let n=0n;for(const c of s)n=n*58n+BigInt(alphabet.indexOf(c));
 const b=[];while(n){b.unshift(Number(n&255n));n>>=8n}
 return Uint8Array.from([...Array((s.match(/^1*/)||[''])[0].length).fill(0),...b]);
}
function bech32(s){
 if(s!==s.toLowerCase()&&s!==s.toUpperCase())throw fail('Mixed-case Bitcoin address.');
 s=s.toLowerCase();if(!/^bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]+$/.test(s)||s.length>90||s.length<14)throw fail('Invalid Bitcoin address.');
 const chars='qpzry9x8gf2tvdw0s3jn54khce6mua7l',d=[...s.slice(3)].map(c=>chars.indexOf(c));
 let chk=1;for(const v of [3,3,0,2,3,...d]){const top=chk>>>25;chk=((chk&0x1ffffff)<<5)^v;for(let i=0;i<5;i++)if((top>>>i)&1)chk^=[0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3][i]}
 const ver=d[0],program=d.slice(1,-6);if(ver>16||chk!==(ver===0?1:0x2bc830a3))throw fail('Invalid Bitcoin checksum.');
 let bits=0,acc=0,size=0;for(const v of program){acc=(acc<<5)|v;bits+=5;if(bits>=8){bits-=8;size++}}
 if(bits>=5||((acc<<(8-bits))&255)||size<2||size>40||(ver===0&&size!==20&&size!==32))throw fail('Invalid Bitcoin witness program.');
 return s;
}
export async function validateAddress(key,value){
 if(!Object.hasOwn(networks,key)||typeof value!=='string'||value.length>90||value!==value.trim())throw fail('Enter a complete mainnet public address.');
 if(key==='bitcoin'){
  if(/^bc1/i.test(value))return bech32(value);
  const bytes=base58(value);if(bytes.length!==25||![0,5].includes(bytes[0]))throw fail('Enter a Bitcoin mainnet address.');
  const hash=await crypto.subtle.digest('SHA-256',await crypto.subtle.digest('SHA-256',bytes.slice(0,21)));
  if(!bytes.slice(21).every((v,i)=>v===new Uint8Array(hash)[i]))throw fail('Invalid Bitcoin checksum.');
  return value;
 }
 if(key==='solana'){if(base58(value).length!==32)throw fail('Enter a 32-byte Solana address.');return value}
 if(!/^0x[0-9a-fA-F]{40}$/.test(value))throw fail('Enter a 20-byte Ethereum-compatible public address.');
 return value.toLowerCase();
}
export function units(n,decimals){
 if(typeof n!=='bigint'||!Number.isInteger(decimals)||decimals<0||decimals>18)throw fail('Invalid amount.');
 const sign=n<0n?'-':'';if(n<0n)n=-n;
 const scale=10n**BigInt(decimals),p=(n%scale).toString().padStart(decimals,'0').replace(/0+$/,'');
 return sign+(n/scale).toString()+(p?'.'+p:'');
}
function integer(v){if(typeof v==='bigint')return v;if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw fail('Invalid or inexact provider amount.');return BigInt(v)}
function parseExact(text){
 // New browsers expose original JSON number lexemes; older browsers reject unsafe amounts.
 return JSON.parse(text,(k,v,ctx)=>typeof v==='number'&&!Number.isSafeInteger(v)&&ctx?.source&&/^\d{1,20}$/.test(ctx.source)?BigInt(ctx.source):v);
}
async function request(fetcher,url,init={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const r=await fetcher(url,{...init,signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',mode:'cors'});
  if(!r.ok||r.redirected)throw fail('Provider unavailable or rate-limited. Try later.');
  if(!r.body?.getReader)throw fail('Invalid provider response.');
  const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let text='',bytes=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16384)throw fail('Provider response too large.');text+=decoder.decode(value,{stream:true})}text+=decoder.decode()}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  return parseExact(text);
 }finally{clearTimeout(timer)}
}
async function rpc(fetcher,net,method,params=[]){
 const id=crypto.randomUUID(),r=await request(fetcher,net.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
 if(r?.jsonrpc!=='2.0'||r.id!==id||r.error||!Object.hasOwn(r,'result'))throw fail('Provider did not verify the balance.');
 return r.result;
}
export async function bitcoinExplorer(raw){const addr=await validateAddress('bitcoin',raw);return networks.bitcoin.explorer+encodeURIComponent(addr)}
export async function readBalance(key,raw,{consent=false,fetcher=globalThis.fetch}={}){
 if(consent!==true)throw fail('Confirm sharing the public address with the selected provider.');
 const addr=await validateAddress(key,raw),net=networks[key];let amount,pending=null;
 if(net.externalOnly)throw fail('Bitcoin balances open in the public explorer. Direct API permission is not verified.');
 if(key==='solana'){
  if(await rpc(fetcher,net,'getGenesisHash')!==net.genesis)throw fail('Incorrect Solana network.');
  const r=await rpc(fetcher,net,'getBalance',[addr,{commitment:'finalized'}]);amount=integer(r?.value);
  if(amount<0n||amount>0xffffffffffffffffn)throw fail('Invalid Solana balance.');
 }else{
  if(await rpc(fetcher,net,'eth_chainId')!==net.chain)throw fail('Incorrect chain.');
  const r=await rpc(fetcher,net,'eth_getBalance',[addr,'latest']);if(typeof r!=='string'||!/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})$/.test(r))throw fail('Invalid Ethereum-compatible balance.');
  amount=BigInt(r);
 }
 return Object.freeze({network:key,address:addr,amount,display:units(amount,net.decimals),pending:pending===null?null:units(pending,net.decimals),symbol:net.symbol,provider:net.provider,explorer:net.explorer+encodeURIComponent(addr),checkedAt:new Date().toISOString()});
}
