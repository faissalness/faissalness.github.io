import {trustedOrigin,VAULT_KEY,PENDING_KEY,LabError,passphrase,readVault,makeVault,unlockVault,info,ether,makeRPC,readBalance,prepare,signAndBroadcast,transactionStatus,pendingRecord,canClearPending,message} from './core.mjs';
const $=id=>document.getElementById(id);
const permitted=trustedOrigin(location.origin)&&window.top===window.self&&window.isSecureContext===true&&typeof navigator.locks?.request==='function'&&!!globalThis.crypto?.subtle;
if(!permitted){$('blocked').hidden=false}
else start();
function start(){
 $('app').hidden=false;
 const rpc=makeRPC();
 let encrypted=null,wallet=null,preview=null,epoch=0,busy=false,idle=null,pending=null;
 const status=t=>{$('status').textContent=t};
 const locked=()=>wallet===null;
 function resetPreview(){preview=null;$('confirm-send').checked=false;$('review-panel').hidden=true;$('send').disabled=true}
 function refreshPending(){pending=pendingRecord(localStorage.getItem(PENDING_KEY));if(pending&&encrypted&&pending.address!==readVault(encrypted).address)throw new LabError('Tracking record does not match this vault. Do not send.');}
 function draw(){
  $('setup').hidden=!!encrypted;$('locked').hidden=!encrypted||!locked();$('opened').hidden=locked();
  if(encrypted)$('locked-address').textContent=readVault(encrypted).address;
  for(const id of ['create','restore','unlock','backup','backup-locked','refresh','copy','lock','check'])$(id).disabled=busy;
  $('review').disabled=busy||locked()||!!pending||!$('backup-confirm').checked;$('send').disabled=busy||!preview||!$('confirm-send').checked||!$('backup-confirm').checked||!!pending;
  $('cancel').disabled=busy;$('to').disabled=busy||!!pending;$('amount').disabled=busy||!!pending;
  $('pending').hidden=!pending;
  if(pending){$('hash').textContent=pending.hash;$('explorer').href='https://sepolia.etherscan.io/tx/'+pending.hash}
  else{$('hash').textContent='';$('explorer').removeAttribute('href');$('clear-pending-panel').hidden=true;$('confirm-clear').checked=false}
  $('clear-pending').disabled=busy||!$('confirm-clear').checked||!pending;
 }
 function lock(reason='Wallet locked.'){
  epoch++;wallet=null;resetPreview();clearTimeout(idle);
  $('address').textContent='';$('public-key').textContent='';$('balance').textContent='—';$('backup-confirm').checked=false;
  $('to').value='';$('amount').value='';$('unlock-password').value='';$('new-password').value='';$('confirm-password').value='';$('restore-password').value='';
  status(reason);draw();
 }
 function touch(){if(!locked()){clearTimeout(idle);idle=setTimeout(()=>lock('Wallet locked after inactivity.'),180000)}}
 function reload(){
  const raw=localStorage.getItem(VAULT_KEY);encrypted=raw===null?null:readVault(raw).raw;refreshPending();draw();
 }
 function guarded(token,key){return epoch===token&&wallet===key&&!document.hidden&&localStorage.getItem(VAULT_KEY)===encrypted}
 const exclusive=fn=>navigator.locks.request('fj-wallet-lab-exclusive',{mode:'exclusive'},fn);
 async function work(fn){
  if(busy)return;busy=true;draw();
  try{await fn()}catch(err){status(message(err))}finally{busy=false;try{refreshPending();draw()}catch(err){lock(message(err));$('app').hidden=true;$('blocked').hidden=false;$('blocked').textContent=message(err)}}
 }
 function download(){
  if(!encrypted)return;
  // Standard encrypted keystore inside Lab envelope. User owns downloaded bytes, never uploaded.
  const blob=new Blob([encrypted],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='fj-sepolia-lab-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  status('Encrypted backup download requested. Keep the passphrase separately.');
 }
 try{reload()}catch(err){$('app').hidden=true;$('blocked').hidden=false;$('blocked').textContent=message(err);return}
 // Never read/writes cross-origin parent, query params or account identity. User interactions only.
 $('create').addEventListener('click',()=>work(async()=>{
  const password=$('new-password').value,confirm=$('confirm-password').value; $('new-password').value='';$('confirm-password').value='';
  passphrase(password);if(password!==confirm)throw new LabError('Passphrases do not match.');
  const token=epoch;status('Creating encrypted test wallet…');
  await exclusive(async()=>{if(localStorage.getItem(VAULT_KEY)!==null||localStorage.getItem(PENDING_KEY)!==null)throw new LabError('A Lab wallet already exists. Unlock it.');
   const raw=await makeVault(password);if(token!==epoch||document.hidden)throw new LabError('Creation stopped while page was hidden. Nothing saved.');
   localStorage.setItem(VAULT_KEY,raw);encrypted=raw;
  });status('Wallet created and locked. Download an encrypted backup, then unlock.');
 }));
 $('restore').addEventListener('click',()=>work(async()=>{
  const file=$('backup-file').files?.[0],password=$('restore-password').value; $('restore-password').value='';$('backup-file').value='';
  if(!file||file.size>8192)throw new LabError('Choose a small encrypted Lab backup.');
  const token=epoch,raw=readVault(await file.text()).raw;passphrase(password);
  await exclusive(async()=>{if(localStorage.getItem(VAULT_KEY)!==null||localStorage.getItem(PENDING_KEY)!==null)throw new LabError('A Lab wallet already exists; restore on a fresh isolated device.');
   await unlockVault(raw,password);if(token!==epoch||document.hidden)throw new LabError('Restore stopped while page was hidden. Nothing saved.');
   localStorage.setItem(VAULT_KEY,raw);encrypted=raw;
  });status('Encrypted Lab backup restored. Unlock when ready.');
 }));
 $('unlock').addEventListener('click',()=>work(async()=>{
  const password=$('unlock-password').value;$('unlock-password').value='';const raw=encrypted,token=epoch;
  if(!raw)throw new LabError('Create or restore a wallet.');
  status('Decrypting locally…');const key=await unlockVault(raw,password);
  if(token!==epoch||document.hidden||raw!==localStorage.getItem(VAULT_KEY))throw new LabError('Unlock stopped. Try again.');
  wallet=key;const publicInfo=info(key);$('address').textContent=publicInfo.address;$('public-key').textContent=publicInfo.publicKey;
  $('balance').textContent='—';touch();status('Unlocked. Keep a backup. Refresh for the Sepolia balance.');
 }));
 for(const id of ['backup','backup-locked'])$(id).addEventListener('click',download);
 $('lock').addEventListener('click',()=>lock());
 $('copy').addEventListener('click',()=>work(async()=>{if(locked())return;await navigator.clipboard.writeText(info(wallet).address);status('Test-only address copied. Never send real funds.')}));
 $('refresh').addEventListener('click',()=>work(async()=>{if(locked())return;const key=wallet,token=epoch;const n=await readBalance(rpc,key.address);if(guarded(token,key)){$('balance').textContent=ether(n);status('Live Sepolia balance from PublicNode.')}}));
 for(const id of ['to','amount'])$(id).addEventListener('input',()=>{resetPreview();draw()});
 for(const id of ['backup-confirm','confirm-send','confirm-clear'])$(id).addEventListener('change',draw);
 $('review').addEventListener('click',()=>work(async()=>{
  if(locked()||pending||!$('backup-confirm').checked)return;
  const key=wallet,token=epoch;resetPreview();
  const t=await prepare(rpc,key,$('to').value.trim(),$('amount').value.trim());
  if(!guarded(token,key))return;
  preview=t;$('from-review').textContent=t.from;$('to-review').textContent=t.to;$('amount-review').textContent=ether(t.value);$('fee-review').textContent=ether(t.maxFee);$('nonce-review').textContent=String(t.nonce);$('review-panel').hidden=false;status('Review expires in one minute. No transaction signed yet.');
 }));
 $('cancel').addEventListener('click',()=>{resetPreview();draw();status('Cancelled before signing.')});
 $('send').addEventListener('click',()=>work(async()=>{
  if(locked()||!preview||!$('confirm-send').checked||!$('backup-confirm').checked)return;
  const key=wallet,token=epoch,t=preview;resetPreview();
  await exclusive(async()=>{
   refreshPending();if(pending||!guarded(token,key))throw new LabError('Wallet changed or a transaction is already tracked.');
   const id=await signAndBroadcast(rpc,key,t,{confirmed:true,backupConfirmed:true,guard:()=>guarded(token,key)&&localStorage.getItem(PENDING_KEY)===null,onSigned:p=>{
    if(!guarded(token,key)||localStorage.getItem(PENDING_KEY)!==null)throw new LabError('Wallet changed. Nothing broadcast.');
    const record={...p,createdAt:Date.now()};localStorage.setItem(PENDING_KEY,JSON.stringify(record));pending=record;
   }});
   status('Sepolia RPC accepted transaction '+id+'. Inclusion not verified yet.');
  });
 }));
 $('check').addEventListener('click',()=>work(async()=>{
  if(!pending)return;const id=pending.hash;
  await exclusive(async()=>{
   refreshPending();if(pending?.hash!==id)throw new LabError('Tracking record changed.');
   const r=await transactionStatus(rpc,id);
   if(r.state==='unknown'){status('Not included according to this RPC. Keep checking; do not repeat.');$('clear-pending-panel').hidden=!(await canClearPending(rpc,pending));return}
   // Preserve the public transaction hash in the status text after clearing tracking.
   localStorage.removeItem(PENDING_KEY);pending=null;status((r.state==='included'?'Included on Sepolia; not a finality guarantee. ':'Failed on Sepolia; gas may have been used. ')+id);
  });
 }));
 $('clear-pending').addEventListener('click',()=>work(async()=>{
  if(!pending||!$('confirm-clear').checked)return;const id=pending.hash;
  await exclusive(async()=>{refreshPending();if(pending?.hash!==id||!(await canClearPending(rpc,pending)))throw new LabError('Unknown transaction not eligible for release. Keep checking the explorer.');
   localStorage.removeItem(PENDING_KEY);pending=null;status('Tracking record released. This does not cancel a transaction. Review any new send manually.');
  });
 }));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)lock('Wallet locked when page was hidden.')});
 window.addEventListener('pagehide',()=>lock('Wallet locked.'));
 window.addEventListener('storage',e=>{if(e.key===VAULT_KEY||e.key===PENDING_KEY){lock('Wallet changed in another tab. Unlock again.');try{reload()}catch(err){$('app').hidden=true;$('blocked').hidden=false;$('blocked').textContent=message(err)}}});
 for(const event of ['pointerdown','keydown'])window.addEventListener(event,touch,{passive:true});
 draw();
}
