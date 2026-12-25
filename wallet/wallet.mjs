import {WalletError,MAINNET,SEPOLIA,address,ether,chainName,explorer,connect,snapshot,prepareTransfer,sendTransfer,transferStatus,errorText,savingsProgress,referenceRate,manualRate,conversionEstimate,readTokenBalance} from './wallet-core.mjs';
const $=id=>document.getElementById(id);
let provider=null,view=null,preview=null,pending=null,pendingResolved=false,submissionUnclear=false,generation=0,busy=false,removeEvents=()=>{},mode=null;
let rate=null,rateBusy=false,rateGeneration=0,tokenGeneration=0;
const status=(id,t)=>{$(id).textContent=t};
function wallet(){const p=window.ethereum;if(!p||typeof p.request!=='function')throw new WalletError('Open a trusted Ethereum browser wallet first.');if(Array.isArray(p.providers)&&p.providers.length>1)throw new WalletError('Open a trusted Ethereum browser wallet first. Select one default wallet in your browser.');return p}
function clearPreview(){preview=null;$('review-panel').hidden=true;$('confirm').checked=false;$('send').disabled=true}
function draw(){
 const connected=!!view?.address,canTransfer=connected&&!view.watch&&view.chain===SEPOLIA,canReview=canTransfer&&!submissionUnclear&&(!pending||pendingResolved);
 $('network').textContent=view?chainName(view.chain):'Not connected';
 $('balance').textContent=view?.balance===null||view?.balance===undefined?'—':ether(view.balance);
 $('unit').textContent=view?.balance!==null&&view?.balance!==undefined?(view.chain===SEPOLIA?'Test ETH · provider balance':'ETH · read-only'):'Connect or watch an address';
 $('address-panel').hidden=!connected;$('address').textContent=view?.address||'';
 const link=connected?explorer(view.chain,'address',view.address):null;$('address-explorer').hidden=!link;if(link)$('address-explorer').href=link;else $('address-explorer').removeAttribute('href');
 $('refresh').disabled=busy||!provider||!mode;$('connect').disabled=busy;$('watch-button').disabled=busy;$('disconnect').hidden=!provider&&!pending&&!submissionUnclear;$('disconnect').disabled=busy;
 $('review').disabled=busy||!canReview;$('recipient').disabled=busy||!canReview;$('amount').disabled=busy||!canReview;
 $('send').disabled=busy||!preview||!$('confirm').checked;$('cancel').disabled=busy;
 $('pending').hidden=!pending;$('check-status').disabled=busy||!pending||!canTransfer||pending.from!==view?.address;
 if(!pending){$('tx-explorer').hidden=true;$('tx-explorer').removeAttribute('href')}
 drawPlanning();
}
function invalidate(message){generation++;tokenGeneration++;status('token-status','View an address first.');view=null;clearPreview();draw();status('account-status',message)}
function bind(p){
 removeEvents();provider=p;const changed=()=>invalidate('Wallet account or network changed. Refresh to continue.');
 const disconnected=()=>{invalidate('Wallet disconnected. Reconnect or watch an address.');provider=null;mode=null;removeEvents();draw()};
 if(typeof p.on==='function'){p.on('chainChanged',changed);p.on('accountsChanged',changed);p.on('disconnect',disconnected);removeEvents=()=>{if(typeof p.removeListener==='function'){p.removeListener('chainChanged',changed);p.removeListener('accountsChanged',changed);p.removeListener('disconnect',disconnected)}}}
}
async function work(fn,target='account-status'){
 if(busy)return;busy=true;draw();
 try{await fn()}catch(error){status(target,errorText(error))}finally{busy=false;draw()}
}
async function load(p,watch=null,ask=false){
 clearPreview();view=null;tokenGeneration++;status('token-status','View an address first.');draw();++generation;
 if(ask)await connect(p);
 // Account access approval may emit accountsChanged; take a fresh snapshot after it.
 if(provider!==p)return;
 const epoch=++generation;const next=await snapshot(p,watch);
 if(epoch!==generation||provider!==p)return;
 view=next;status('account-status',next.address?next.watch?'Watch-only mode.':'Wallet connected.':'No accessible wallet account.');
 status('transfer-status',next.watch?'Watch-only mode cannot send.':next.chain===SEPOLIA?'Test ETH only. Review before continuing.':'Mainnet and unknown networks are read-only.');
}
$('connect').addEventListener('click',()=>work(async()=>{const p=wallet();mode={watch:null};bind(p);await load(p,null,true)}));
$('watch-button').addEventListener('click',()=>work(async()=>{const watch=address($('watch').value.trim()),p=wallet();mode={watch};bind(p);await load(p,watch,false)}));
$('refresh').addEventListener('click',()=>work(async()=>{if(provider&&mode)await load(provider,mode.watch,false)}));
$('disconnect').addEventListener('click',()=>{if(busy)return;removeEvents();provider=null;mode=null;pending=null;pendingResolved=false;submissionUnclear=false;invalidate('Cleared from FJ. Check wallet activity before repeating a transaction. Revoke site access in wallet settings.');$('watch').value='';$('recipient').value='';$('amount').value='';$('goal').value='';$('estimate-amount').value='';$('manual-rate').value='';$('token-contract').value='';rate=null;rateGeneration++;rateBusy=false;status('transfer-status','Mainnet transfers are not available in FJ.');draw()});
$('copy-address').addEventListener('click',()=>work(async()=>{if(view?.address){await navigator.clipboard.writeText(view.address);status('account-status','Address copied.')}}));
for(const id of ['recipient','amount'])$(id).addEventListener('input',()=>{clearPreview();draw()});
$('review').addEventListener('click',()=>work(async()=>{
 if(!view||view.watch||view.chain!==SEPOLIA||submissionUnclear||pending&&!pendingResolved)return;
 clearPreview();const p=provider,g=generation;
 const t=await prepareTransfer(p,view.address,$('recipient').value.trim(),$('amount').value.trim());
 if(g!==generation||p!==provider)return;
 preview=t;$('from').textContent=t.from;$('to').textContent=t.to;$('value').textContent=ether(t.value);$('fee').textContent=ether(t.estimatedFee)+' test ETH';$('review-panel').hidden=false;status('transfer-status','Review all fields. Your wallet makes the final confirmation.');
},'transfer-status'));
$('confirm').addEventListener('change',draw);
$('cancel').addEventListener('click',()=>{clearPreview();draw();status('transfer-status','Transfer cancelled before wallet confirmation.')});
$('send').addEventListener('click',()=>work(async()=>{
 if(!preview||!$('confirm').checked||view?.chain!==SEPOLIA||view.watch)return;
 const t=preview,p=provider;clearPreview();status('transfer-status','Confirm only Sepolia and the reviewed address in your wallet.');
 submissionUnclear=true;pendingResolved=false;
 let receipt;try{receipt=await sendTransfer(p,t,{confirmed:true});}catch(err){if(err?.code===4001)submissionUnclear=false;else status('transfer-status','Wallet result unclear. Check activity before clearing this session.');throw err;}
 if(p!==provider)return;
 pending=receipt;submissionUnclear=false;$('tx-explorer').hidden=true;status('transfer-status','Wallet accepted the request. Inclusion is not yet verified.');
},'transfer-status'));
$('check-status').addEventListener('click',()=>work(async()=>{
 if(!pending||!provider)return;const saved=pending,p=provider;
 const result=await transferStatus(p,saved);if(saved!==pending||p!==provider)return;
 const labels={pending:'Wallet reports pending. Check later.',included:'Wallet reports included on Sepolia. This is not a finality guarantee.',failed:'Wallet reports failure. Check wallet activity; gas may have been used.',unverified:'Status not verified. Check your wallet.'};
 status('transfer-status',labels[result.status]);pendingResolved=['included','failed'].includes(result.status);
 const link=result.hash&&explorer(SEPOLIA,'tx',result.hash);$('tx-explorer').hidden=!link;if(link)$('tx-explorer').href=link;
},'transfer-status'));

function drawPlanning(){
 const main=!!view&&view.chain===MAINNET&&typeof view.balance==='bigint';
 $('estimate-balance').disabled=!main||busy;$('token-read').disabled=busy||!view?.address||![MAINNET,SEPOLIA].includes(view.chain);
 $('goal-progress').hidden=true;
 if(!main)status('goal-result','View a Mainnet balance to track progress.');
 else if(!$('goal').value.trim())status('goal-result','Enter an ETH target for the viewed balance.');
 else try{
  const g=savingsProgress(view.balance,$('goal').value.trim());$('goal-progress').value=g.percent;$('goal-progress').hidden=false;
  status('goal-result',g.reached?'Target reached by the viewed balance.':g.percent+'% · '+ether(g.remaining)+' ETH remaining');
 }catch(e){status('goal-result',errorText(e))}
 $('get-rate').disabled=rateBusy;$('use-rate').disabled=rateBusy;
 $('estimate-total').textContent='—';
 if(!rate){status('rate-source','No rate selected.');return}
 if(rate.source==='Frankfurter reference rate')status('rate-source',rate.source+' · '+rate.display+' '+rate.quote+'/ETH · Date '+rate.date+' · Retrieved '+new Date(rate.fetchedAt).toISOString());
 else status('rate-source','Manual rate · '+rate.display+' '+rate.quote+'/ETH');
 if(!$('estimate-amount').value.trim())return;
 try{const x=conversionEstimate($('estimate-amount').value.trim(),rate);$('estimate-total').textContent=x.display+' '+x.quote}catch(e){status('rate-status',errorText(e))}
}
$('goal').addEventListener('input',drawPlanning);
$('estimate-amount').addEventListener('input',()=>{status('rate-status','');drawPlanning()});
$('estimate-currency').addEventListener('change',()=>{rateGeneration++;rate=null;rateBusy=false;status('rate-status','');drawPlanning()});
$('estimate-balance').addEventListener('click',()=>{if(view?.chain===MAINNET&&typeof view.balance==='bigint'){$('estimate-amount').value=ether(view.balance);status('rate-status','');drawPlanning()}});
$('use-rate').addEventListener('click',()=>{if(rateBusy)return;try{rate=manualRate($('manual-rate').value.trim(),$('estimate-currency').value);status('rate-status','Manual estimate selected.')}catch(e){rate=null;status('rate-status',errorText(e))}drawPlanning()});
$('get-rate').addEventListener('click',async()=>{if(rateBusy)return;const g=++rateGeneration,q=$('estimate-currency').value;rate=null;rateBusy=true;status('rate-status','Getting public reference rate…');drawPlanning();try{const next=await referenceRate(q);if(g!==rateGeneration)return;rate=next;status('rate-status','Reference rate selected.')}catch(e){if(g===rateGeneration)status('rate-status',errorText(e))}finally{if(g===rateGeneration){rateBusy=false;drawPlanning()}}});
$('token-contract').addEventListener('input',()=>{tokenGeneration++;status('token-status','Read this contract to view its reported balance.')});
$('token-read').addEventListener('click',()=>work(async()=>{if(!view?.address||!provider)return;const g=++tokenGeneration,p=provider,account=view.address,c=view.chain;status('token-status','Reading contract…');const result=await readTokenBalance(p,c,account,$('token-contract').value.trim());if(g!==tokenGeneration||p!==provider||view?.address!==account||view.chain!==c)return;status('token-status',result.display+' units · '+result.decimals+' decimals · Unverified '+chainName(c)+' contract '+result.contract)},'token-status'));

// Only one secondary action is visible; switching never initiates a wallet RPC.
for(const button of document.querySelectorAll('[data-wallet-action]'))button.addEventListener('click',()=>{
 const action=button.dataset.walletAction;
 if(action!=='send'){clearPreview();draw()}
 for(const other of document.querySelectorAll('[data-wallet-action]'))other.setAttribute('aria-pressed',String(other===button));
 for(const name of ['send','savings','exchange'])$(name+'-panel').hidden=action!==name;
 if(action==='receive')$('receive-panel').querySelector('h2').textContent='Receive / overview';else $('receive-panel').querySelector('h2').textContent='Overview';
});
draw();
