import {studioReady,validate,publicFacts} from './studio.mjs';
import {validEmail,internationalNumber} from './asset-overrides/studio/hosted-view.mjs';

const fail=(status,message)=>Object.assign(new Error(message),{status});
const maxSlots=100;
function info(row){
 const saved=row?.snapshot?JSON.parse(row.snapshot):null;
 return {revision:row?.revision||0,id:row?.public_id||null,name:saved?.name||'',site:saved?.site||''};
}
const conflict=()=>fail(409,'Assistant changed. Reload Studio before saving.');
export async function exportedBot(e,id){
 if(!studioReady(e)||!/^x_[a-f0-9]{32}$/.test(id))return null;
 const r=await e.COMMERCE_DB.prepare('SELECT snapshot FROM studio_export_bots WHERE public_id=?').bind(id).first();
 if(!r?.snapshot)return null;
 return {...JSON.parse(r.snapshot),independent:true};
}
function publicSnapshot(project){
 const p=validate({pageCount:1,slug:'export',project});
 if(!p.botName)throw fail(400,'Choose an assistant name.');
 // Store only visible public information. Exclude unpublished contact fields and styling.
 if(!validEmail(project.contact))p.contact='';
 p.phone=internationalNumber(p.phone)?'+'+internationalNumber(p.phone):'';
 p.whatsapp=internationalNumber(p.whatsapp)?'+'+internationalNumber(p.whatsapp):'';
 for(const b of p.blocks)if(!b.title)b.title='Info';
 const snapshot=JSON.stringify(publicFacts(p));
 if(new TextEncoder().encode(snapshot).length>24576)throw fail(413,'Shorten the public text for this assistant.');
 return snapshot;
}
export async function manageExportBot(req,e,user,readBody){
 if(!studioReady(e))throw fail(503,'Studio unavailable.');
 if(!user?.sub||user.email_verified!==true)throw fail(401,'Sign in with a verified email.');
 if(req.method!=='GET'&&req.method!=='POST')throw fail(405,'Unsupported method.');
 if(req.method==='POST'&&(req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||'')))throw fail(403,'Use Studio to manage your assistant.');
 const db=e.COMMERCE_DB,uid=user.sub;
 const row=await db.prepare('SELECT * FROM studio_export_bots WHERE uid=?').bind(uid).first();
 if(req.method==='GET')return info(row);
 const b=await readBody(req);
 if(!b||b.confirm!==true||!['save','disable'].includes(b.operation)||
  Object.keys(b).some(k=>!['confirm','operation','revision','project'].includes(k)))throw fail(400,'Review and confirm this change.');
 if(b.revision!==(row?.revision||0))throw conflict();
 if(b.operation==='disable'){
  if(b.project!==undefined||!row?.public_id)throw fail(404,'No active assistant.');
  // Revocation is always available, even during cooldown. Preserve the write counter.
  const r=await db.prepare('UPDATE studio_export_bots SET public_id=NULL,snapshot=NULL,revision=revision+1 WHERE uid=? AND revision=?').bind(uid,row.revision).run();
  if(r.meta.changes!==1)throw conflict();
  return info({revision:row.revision+1});
 }
 const snapshot=publicSnapshot(b.project);
 if(row?.snapshot===snapshot)return info(row);
 const now=Math.floor(Date.now()/1000),day=Math.floor(now/86400),saves=row?.day===day?row.saves+1:1;
 if(row&&now-row.changed<60)throw fail(429,'Wait one minute between saves.');
 if(saves>12)throw fail(429,'Daily save limit reached. Try tomorrow.');
 const id=row?.public_id||'x_'+crypto.randomUUID().replaceAll('-','');
 const revision=b.revision+1;
 // The cap and the insert share one statement. Compare revisions on every replacement.
 const r=row?await db.prepare('UPDATE studio_export_bots SET public_id=?,snapshot=?,revision=?,changed=?,day=?,saves=? WHERE uid=? AND revision=?')
  .bind(id,snapshot,revision,now,day,saves,uid,row.revision).run():
  await db.prepare('INSERT INTO studio_export_bots(uid,public_id,snapshot,revision,changed,day,saves) SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM studio_export_bots)<? ON CONFLICT(uid) DO NOTHING')
   .bind(uid,id,snapshot,revision,now,day,saves,maxSlots).run();
 if(r.meta.changes!==1)throw row?conflict():fail(409,'No slot available. Reload or export without a site assistant.');
 return info({revision,public_id:id,snapshot});
}
