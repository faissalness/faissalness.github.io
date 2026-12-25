import {NETWORKS,readBalance,bitcoinExplorer} from './portfolio.mjs';
const $=id=>document.getElementById('portfolio-'+id);
let epoch=0,busy=false,result=null,lastRead=0;
function reset(message=''){
 ++epoch;busy=false;result=null;$('result').hidden=true;$('balance').textContent='';$('detail').textContent='';$('explorer').removeAttribute('href');$('consent').checked=false;$('status').textContent=message;
 const n=NETWORKS[$('network').value];$('provider').textContent=n.provider+' · '+n.name+' mainnet'+(n.externalOnly?' · external explorer only':'');draw();
}
function draw(){$('read').disabled=busy||!$('consent').checked||!$('address').value.trim();$('read').textContent=busy?'Reading…':NETWORKS[$('network').value].externalOnly?'Prepare explorer link':'View balance'}
$('network').addEventListener('change',()=>{$('address').value='';reset()});
$('address').addEventListener('input',()=>reset());
$('consent').addEventListener('change',()=>{if(!$('consent').checked)reset();draw()});
$('clear').addEventListener('click',()=>{$('address').value='';reset()});
$('read').addEventListener('click',async()=>{
 if(busy||!$('consent').checked)return;
 if(Date.now()-lastRead<3000){$('status').textContent='Wait a few seconds before another check.';return}
 const current=++epoch;busy=true;lastRead=Date.now();result=null;$('result').hidden=true;$('explorer').removeAttribute('href');$('status').textContent='Reading public balance…';draw();
 try{
  if(NETWORKS[$('network').value].externalOnly){const url=await bitcoinExplorer($('address').value.trim());if(current!==epoch)return;$('balance').textContent='Bitcoin explorer';$('detail').textContent='Open Blockstream to read the public balance. FJ has not queried this address.';$('explorer').href=url;$('result').hidden=false;$('copy').hidden=true;$('status').textContent='Link prepared. Clicking it shares the address with Blockstream.';return}
  $('copy').hidden=false;
  const r=await readBalance($('network').value,$('address').value.trim(),{consent:true});if(current!==epoch)return;
  result=r;$('balance').textContent=r.display+' '+r.symbol;$('detail').textContent=(r.pending!==null?'Confirmed balance · Unconfirmed change '+r.pending+' '+r.symbol+' · ':'Observed network balance · ')+r.provider+' · '+r.checkedAt;
  $('explorer').href=r.explorer;$('result').hidden=false;$('status').textContent='Read-only result. Not a complete wallet balance.';
 }catch(error){if(current===epoch)$('status').textContent=error instanceof TypeError||error?.name==='AbortError'?'Provider unavailable. No balance verified.':error.message||'Balance not verified.'}
 finally{if(current===epoch){busy=false;$('consent').checked=false;draw()}}
});
$('copy').addEventListener('click',async()=>{if(!result)return;try{await navigator.clipboard.writeText(result.address);$('status').textContent='Public address copied.'}catch{$('status').textContent='Copy unavailable.'}});
draw();
