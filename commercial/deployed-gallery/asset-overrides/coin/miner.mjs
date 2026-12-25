import {mineOnce} from './ledger.mjs';
let used=false;
self.addEventListener('message',async event=>{
 if(used)return;
 used=true;
 try{
  const {candidate,startNonce}=event.data||{};
  const result=await mineOnce(candidate,startNonce,{progress:p=>self.postMessage({type:'progress',...p})});
  self.postMessage({type:'result',...result});
 }catch{self.postMessage({type:'error'});}
 finally{self.close();}
});
