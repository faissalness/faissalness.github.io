import {emptyLedger,decodeLedger,verifyLedger,nextCandidate,appendVerified,REWARD,MAX_BLOCKS,STORE_KEY} from './ledger.mjs';
const $=id=>document.getElementById(id);
let ledger=null,raw=null,active=null,epoch=0,cursor=0,ready=false,busy=false;
const status=s=>{$('status').textContent=s};
function controls(){
 $('start').disabled=!ready||busy||!!active||!ledger||ledger.blocks.length>=MAX_BLOCKS||document.hidden;
 $('stop').disabled=!active;
 $('verify').disabled=!ready||busy||!!active;
 $('reset').disabled=busy||!!active;
}
function render(){
 const count=ledger?.blocks.length||0,credits=count*REWARD;
 $('balance').textContent=String(credits);$('blocks').textContent=String(count);
 $('meter').value=credits;
 $('history').replaceChildren();
 if(!count){const li=document.createElement('li');li.textContent='No blocks yet.';$('history').append(li);}
 else for(const block of [...ledger.blocks].reverse()){
  const li=document.createElement('li'),label=document.createElement('strong'),code=document.createElement('code');
  label.textContent='Block '+block.height+' · +'+block.reward+' test credits · nonce '+block.nonce;code.textContent=block.hash;li.append(label,code);$('history').append(li);
 }
 controls();
}
function stop(message='Stopped. No credits added.'){
 epoch++;
 if(active){clearTimeout(active.timeout);active.worker.terminate();active=null;}
 busy=false;controls();if(message)status(message);
}
async function load(message='Ready for one local attempt.'){
 stop('');busy=true;ready=false;controls();
 const run=epoch;
 try{
  const stored=localStorage.getItem(STORE_KEY);
  const loaded=stored===null?emptyLedger():await decodeLedger(stored);
  if(run!==epoch)return;
  ledger=loaded;raw=stored;cursor=0;ready=true;status(ledger.blocks.length===MAX_BLOCKS?'Local test supply reached.':message);
 }catch{if(run===epoch){ledger=null;raw=null;ready=false;status('Local ledger unavailable or invalid. Reset the lab to continue.');}}
 finally{if(run===epoch){busy=false;render();}}
}
async function start(){
 if(!ready||busy||active||document.hidden||!ledger||ledger.blocks.length>=MAX_BLOCKS)return;
 const run=++epoch;
 busy=true;controls();
 try{
  if(localStorage.getItem(STORE_KEY)!==raw||!await verifyLedger(ledger)){if(run===epoch)await load('Ledger refreshed. Start again.');return;}
  if(run!==epoch||document.hidden){if(run===epoch)stop('Stopped because the page is hidden.');return}
  const candidate=nextCandidate(ledger),worker=new Worker(new URL('./miner.mjs',import.meta.url),{type:'module'});
  const timeout=setTimeout(()=>{if(active?.run===run)stop('Attempt ended. Start again to try another range.');},2500);
  active={worker,timeout,run};busy=false;$('attempts').textContent='0';$('hash').textContent='—';status('Searching one bounded nonce range…');controls();
  worker.addEventListener('message',async e=>{
   if(active?.run!==run||run!==epoch)return;
   const d=e.data;
   if(d.type==='progress'){$('attempts').textContent=String(d.attempts);$('hash').textContent=d.hash;cursor=d.nextNonce;return;}
   if(d.type==='error'){stop('Attempt failed. No credits added.');return;}
   if(d.type!=='result')return;
   clearTimeout(timeout);worker.terminate();active=null;busy=true;controls();
   $('attempts').textContent=String(d.attempts);cursor=d.nextNonce;
   if(d.status!=='found'){busy=false;controls();status('No proof in this range. Start again if you want.');return;}
   try{
    const next=await appendVerified(ledger,d.block);
    if(run!==epoch||document.hidden)return;
    if(localStorage.getItem(STORE_KEY)!==raw){await load('Ledger changed in another tab. Start again.');return;}
    const stored=JSON.stringify(next);localStorage.setItem(STORE_KEY,stored);raw=stored;ledger=next;cursor=0;$('hash').textContent=d.block.hash;
    status('Proof verified. +5 test credits.');
   }catch{if(run===epoch)status('Proof could not be saved or verified. No credits added.');}
   finally{if(run===epoch){busy=false;render();}}
  });
  worker.addEventListener('error',()=>{if(active?.run===run)stop('Local miner unavailable. No credits added.');});
  worker.postMessage({candidate,startNonce:cursor});
 }catch{if(run===epoch)stop('Local mining unavailable. No credits added.');}
}
$('start').addEventListener('click',start);
$('stop').addEventListener('click',()=>stop());
$('verify').addEventListener('click',async()=>{
 if(!ready||busy||active||!ledger)return;
 const run=++epoch;busy=true;controls();
 try{const valid=await verifyLedger(ledger)&&localStorage.getItem(STORE_KEY)===raw;if(run===epoch)status(valid?'Every recorded hash and reward verified.':'Verification failed. Refresh or reset the lab.');}
 catch{if(run===epoch)status('Verification unavailable.');}
 finally{if(run===epoch){busy=false;controls();}}
});
$('reset').addEventListener('click',()=>$('reset-confirm').hidden=false);
$('reset-no').addEventListener('click',()=>$('reset-confirm').hidden=true);
$('reset-yes').addEventListener('click',async()=>{stop('');$('reset-confirm').hidden=true;try{localStorage.removeItem(STORE_KEY);$('attempts').textContent='0';$('hash').textContent='—';await load('New local test ledger.');}catch{status('Could not clear local ledger.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||busy)){stop('Stopped because the page is hidden.');}else if(!document.hidden&&!ready&&!ledger&&!busy)load();else controls();});
window.addEventListener('pagehide',()=>stop(''));
window.addEventListener('storage',e=>{if(e.key===STORE_KEY||e.key===null)load('Ledger updated in another tab.');});
load();
