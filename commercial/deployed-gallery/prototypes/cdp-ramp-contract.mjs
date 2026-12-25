// Local-only, not imported by FJ Worker. No network, credential, token generation,
// financial account operation, transaction execution, or balance mutation.
const API='https://api.developer.coinbase.com/onramp/v1';
const fail=message=>{throw new Error(message)};
const array=a=>Array.isArray(a)&&a.length<=5000?a:[];
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const addr=s=>typeof s==='string'&&/^0x[0-9a-f]{40}$/i.test(s)&&!/^0x0{40}$/i.test(s);
const decimal=(v,d=18)=>typeof v==='string'&&new RegExp('^\\d{1,8}(?:\\.\\d{1,'+d+'})?$').test(v)&&/[1-9]/.test(v);
const validMode=v=>v==='buy'||v==='sell';
// Initial mock pilot only. Never infer support from a symbol or generic provider coverage.
const safeSymbols=new Set(['ETH','USDC','EURC']);
const safeNetworks=new Set(['base','ethereum','arbitrum','optimism','polygon']);
export const customerRampAvailability=()=>({buy:false,sell:false,reason:'Provider approval and verified configuration required'});
function gate(cfg){if(cfg?.mode!=='fixture'||cfg?.OFFLINE_CDP_CONTRACT!==true||cfg?.COINBASE_LIVE_ENABLED===true)fail('Coinbase integration disabled');}
function countryOK(country){return country==='SE'} // A narrow seed fixture, not a country eligibility assertion.
function methodOK(direction,id){return (direction==='buy'?['CARD','APPLE_PAY','FIAT_WALLET']:['PAYPAL','FIAT_WALLET']).includes(id)}
export function planDiscovery(cfg,direction,country){gate(cfg);if(!validMode(direction)||!countryOK(country))fail('Unsupported pilot region');return {config:{method:'GET',url:API+'/'+direction+'/config'},options:{method:'GET',url:API+'/'+direction+'/options?country='+country}};}
// All values here represent server-read provider config and separately reviewed rails, never client input or fallback guesses.
export function discoverFixture(cfg,direction,country,provider,reviewed,now){gate(cfg);if(!validMode(direction)||!countryOK(country)||provider?.direction!==direction||provider?.country!==country||!Number.isSafeInteger(now)||!Number.isSafeInteger(provider.checkedAt)||provider.checkedAt>now||now-provider.checkedAt>300000)fail('Fresh provider config required');
 const c=array(provider.config?.countries).find(x=>x?.id===country),methods=array(c?.payment_methods).map(x=>x?.id).filter(x=>methodOK(direction,x));
 const assets=array(provider.options?.[direction==='buy'?'purchase_currencies':'sell_currencies']);
 const fiat=array(provider.options?.[direction==='buy'?'payment_currencies':'cashout_currencies']).find(x=>x?.id==='EUR');
 const actualMethods=methods.filter(id=>array(fiat?.limits).some(l=>l.id===id&&decimal(l.min,2)&&decimal(l.max,2)&&Number(l.min)<=Number(l.max)));
 const rails=[];
 for(const a of array(reviewed)){
  if(!uuid(a.assetId)||!safeSymbols.has(a.symbol)||!safeNetworks.has(a.network)||!Number.isSafeInteger(a.chainId)||!(a.contract===null||addr(a.contract)))continue;
  const match=assets.find(x=>x?.id===a.assetId&&x.symbol===a.symbol&&array(x.networks).some(n=>n.name===a.network&&n.chain_id===a.chainId&&(a.contract===null?!n.contract_address:n.contract_address?.toLowerCase()===a.contract.toLowerCase())));
  if(match)rails.push({...a});
 }
 return {country,direction,checkedAt:provider.checkedAt,rails,methods:actualMethods,fiat:fiat?.id==='EUR'?'EUR':null,limits:array(fiat?.limits).filter(l=>actualMethods.includes(l.id))};
}
// This function describes the approved request contract; it does not sign it or perform a network call.
// userWallet is an already-verified same-UID wallet from a trusted server challenge, not arbitrary supplied address.
export function planHostedFixture(cfg,direction,selection,userWallet,provider,reviewed,now){gate(cfg);const f=discoverFixture(cfg,direction,selection.country,provider,reviewed,now);
 if(!userWallet?.verified||!userWallet?.sameUid||!userWallet?.userConsent||userWallet?.signer!=='user-wallet'||!addr(userWallet.address)||userWallet.network!==selection.network||!uuid(userWallet.intentId)||userWallet.intentConsumed!==false||!Number.isSafeInteger(userWallet.intentExpiresAt)||!Number.isSafeInteger(now)||userWallet.intentExpiresAt<=now||userWallet.intentExpiresAt>now+300000)fail('Verified, explicit, single-use wallet intent required');
 const rail=f.rails.find(x=>x.assetId===selection.assetId&&x.network===selection.network&&x.symbol===selection.symbol&&x.chainId===selection.chainId),limit=f.limits.find(x=>x.id===selection.method);
 if(!rail||!limit||!f.fiat||selection.fiat!=='EUR'||!decimal(selection.amount,direction==='buy'?2:18)||direction==='buy'&&(Number(selection.amount)<Number(limit.min)||Number(selection.amount)>Number(limit.max)))fail('Unsupported or invalid asset selection');
 const fixed={method:'POST',requiresServerJWT:true,requiresTrustedClientIp:true,oneTimeIntent:userWallet.intentId,fixtureOnly:true,neverAutoConfirm:true};
 if(direction==='buy')return {...fixed,url:API+'/token',body:{addresses:[{address:userWallet.address,blockchains:[rail.network]}],assets:[rail.symbol]},quote:{url:API+'/buy/quote',body:{country:f.country,paymentCurrency:f.fiat,paymentAmount:selection.amount,paymentMethod:selection.method,purchaseCurrency:rail.assetId,purchaseNetwork:rail.network,destinationAddress:userWallet.address}}};
 // The sell quote establishes the cashout amount/fees and hosted URL. The user must sign in to Coinbase and approve a separate wallet transfer themselves.
 return {...fixed,url:API+'/sell/quote',body:{country:f.country,cashoutCurrency:f.fiat,sellCurrency:rail.assetId,sellNetwork:rail.network,sellAmount:selection.amount,sourceAddress:userWallet.address},requiresCoinbaseAccount:true};
}
