// Offline policy contract only: no SDK import, network, key storage, signing or RPC.
// A future audited connector must pass these checks before exposing any address.
export const REOWN_ORIGINS=Object.freeze(['https://faissalness.github.io','https://fj-studio-commerce.jimyass.workers.dev']);
const CHAINS=Object.freeze({
 'eip155:1':'Ethereum','eip155:8453':'Base','eip155:10':'Optimism','eip155:42161':'Arbitrum','eip155:137':'Polygon','eip155:56':'BNB Smart Chain','eip155:43114':'Avalanche C-Chain',
 'bip122:000000000019d6689c085ae165831e93':'Bitcoin','solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp':'Solana','ton:-239':'TON','tron:0x2b6653dc':'TRON'
});
export const proposedChains=Object.freeze(Object.keys(CHAINS));
export const projectConfigurationOK=(id,origin)=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)&&id!=='b56e18d47c72ab683b10814fe9495694'&&REOWN_ORIGINS.includes(origin);
const own=(o,k)=>Object.hasOwn(o,k);
export function readOnlyProposal(chain){
 if(!own(CHAINS,chain))throw Error('Unsupported chain.');
 // WalletConnect Sign specification explicitly permits empty methods/events.
 // Request ONE selected chain; no optional scope or authentication signatures.
 return {requiredNamespaces:{[chain.split(':')[0]]:{chains:[chain],methods:[],events:[]}},optionalNamespaces:{}};
}
const empty=v=>Array.isArray(v)&&v.length===0;
function addressOK(chain,a){
 // Syntax/length only, not checksum or ownership verification. Display as text.
 if(chain.startsWith('eip155:'))return /^0x[0-9a-fA-F]{40}$/.test(a);
 if(chain.startsWith('bip122:'))return /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[ac-hj-np-z02-9]{11,87})$/.test(a);
 if(chain.startsWith('solana:'))return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
 if(chain.startsWith('ton:'))return /^[A-Za-z0-9_-]{48}$/.test(a)||/^(?:0|-1)%3A[a-fA-F0-9]{64}$/.test(a);
 if(chain.startsWith('tron:'))return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a);
 return false;
}
export function inspectReadOnlySession(session,chain,now=Math.floor(Date.now()/1000)){
 if(!own(CHAINS,chain)||!session||session.acknowledged!==true||!Number.isSafeInteger(session.expiry)||session.expiry<=now||session.expiry>now+86400*7)return null;
 const ns=session.namespaces,namespace=chain.split(':')[0];if(!ns||typeof ns!=='object'||Array.isArray(ns))return null;
 const keys=Object.keys(ns);if(keys.length!==1||![namespace,chain].includes(keys[0]))return null;
 const n=ns[keys[0]];if(!n||!empty(n.methods)||!empty(n.events)||session.specialNamespaces&&Object.keys(session.specialNamespaces).length)return null;
 if(n.chains!==undefined&&(!Array.isArray(n.chains)||n.chains.length!==1||n.chains[0]!==chain))return null;
 if(!Array.isArray(n.accounts)||n.accounts.length<1||n.accounts.length>8)return null;
 const addresses=[];
 for(const a of n.accounts){if(typeof a!=='string'||a.length>256||!a.startsWith(chain+':'))return null;const addr=a.slice(chain.length+1);if(!addressOK(chain,addr))return null;if(!addresses.includes(addr))addresses.push(addr);}
 // Return only sanitized display data, never the relay topic/session or peer metadata.
 return Object.freeze({chain,name:CHAINS[chain],addresses:Object.freeze(addresses)});
}
