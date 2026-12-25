import {studioReady,validate,publicFacts} from './studio.mjs';
import {validEmail,internationalNumber,assistantName} from './asset-overrides/studio/hosted-view.mjs';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const maxSlots=100,maxPerOwner=20;
const keyOK=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,63}$/.test(s)&&!s.endsWith('-');
const idOK=id=>typeof id==='string'&&/^x_[a-f0-9]{32}$/.test(id);
function info(row){const saved=row?.snapshot?JSON.parse(row.snapshot):null;return {revision:row?.revision||0,id:row?.public_id||null,name:saved?.name||'',site:saved?.site||''};}
const conflict=()=>fail(409,'Assistant changed. Reload Studio before saving.');
async function lookup(db,id,uid){if(!idOK(id))return null;const where=uid?'public_id=? AND uid=?':'public_id=?',bind=uid?[id,uid]:[id];return await db.prepare('SELECT public_id,snapshot,site_key FROM studio_export_bot_sites WHERE '+where).bind(...bind).first()||await db.prepare('SELECT public_id,snapshot,NULL AS site_key FROM studio_export_bots WHERE '+where).bind(...bind).first();}
export async function findOwnedExportBot(db,uid,id){return typeof uid==='string'&&uid?lookup(db,id,uid):null;}
export async function exportedBot(e,id){if(!studioReady(e)||!idOK(id))return null;const r=await lookup(e.COMMERCE_DB,id);if(!r?.snapshot)return null;return {...JSON.parse(r.snapshot),independent:true};}
function publicSnapshot(project,keyed){
 const p=validate({pageCount:1,slug:'export',project});
 if(!keyed&&!p.botName)throw fail(400,'Choose an assistant name.');
 p.botName=assistantName(p)||'Site Assistant';
 // Only visible public fields from the explicit publish confirmation. Do not copy private notes or credentials.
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
 const params=new URL(req.url).searchParams,key=params.get('siteKey'),keyed=params.has('siteKey');
 if(keyed&&(params.getAll('siteKey').length!==1||!keyOK(key)))throw fail(400,'Choose a valid site key.');
 const db=e.COMMERCE_DB,uid=user.sub,table=keyed?'studio_export_bot_sites':'studio_export_bots',where=keyed?'uid=? AND site_key=?':'uid=?',binding=keyed?[uid,key]:[uid];
 const row=await db.prepare('SELECT * FROM '+table+' WHERE '+where).bind(...binding).first();
 if(req.method==='GET')return info(row);
 const b=await readBody(req);
 if(!b||b.confirm!==true||!['save','disable'].includes(b.operation)||Object.keys(b).some(k=>!['confirm','operation','revision','project'].includes(k)))throw fail(400,'Review and confirm this public snapshot.');
 if(b.revision!==(row?.revision||0))throw conflict();
 if(b.operation==='disable'){
  if(b.project!==undefined||!row?.public_id)throw fail(404,'No active assistant.');
  const r=await db.prepare('UPDATE '+table+' SET public_id=NULL,snapshot=NULL,revision=revision+1 WHERE '+where+' AND revision=?').bind(...binding,row.revision).run();
  if(r.meta.changes!==1)throw conflict();return info({revision:row.revision+1});
 }
 const snapshot=publicSnapshot(b.project,keyed);
 if(row?.snapshot===snapshot)return info(row);
 const now=Math.floor(Date.now()/1000),day=Math.floor(now/86400),saves=row?.day===day?row.saves+1:1;
 if(row&&now-row.changed<60)throw fail(429,'Wait one minute between saves.');
 if(saves>12)throw fail(429,'Daily save limit reached. Try tomorrow.');
 const id=row?.public_id||'x_'+crypto.randomUUID().replaceAll('-',''),revision=b.revision+1;
 // Shared old+new storage budget, one owner's keyed slots bounded, atomic compare-and-swap updates.
 const cap='(SELECT count(*) FROM studio_export_bots)+(SELECT count(*) FROM studio_export_bot_sites)<?';
 const ownerCap='(SELECT count(*) FROM studio_export_bots WHERE uid=?)+(SELECT count(*) FROM studio_export_bot_sites WHERE uid=?)<?';
 const noCollision='NOT EXISTS(SELECT 1 FROM '+(keyed?'studio_export_bots':'studio_export_bot_sites')+' WHERE public_id=?)';
 // Old rows remain backwards-compatible. New profiles share a per-owner daily write cap across all site keys.
 const dayCap='(SELECT COALESCE(SUM(saves),0) FROM studio_export_bots WHERE uid=? AND day=?)+(SELECT COALESCE(SUM(saves),0) FROM studio_export_bot_sites WHERE uid=? AND day=?)<12';
 const budget=' AND '+dayCap,budgetArgs=[uid,day,uid,day];
 let r;if(row)r=await db.prepare('UPDATE '+table+' SET public_id=?,snapshot=?,revision=?,changed=?,day=?,saves=? WHERE '+where+' AND revision=? AND '+noCollision+budget).bind(id,snapshot,revision,now,day,saves,...binding,row.revision,id,...budgetArgs).run();
 else if(keyed)r=await db.prepare('INSERT INTO studio_export_bot_sites(uid,site_key,public_id,snapshot,revision,changed,day,saves) SELECT ?,?,?,?,?,?,?,? WHERE '+cap+' AND '+ownerCap+' AND '+noCollision+budget+' ON CONFLICT(uid,site_key) DO NOTHING').bind(uid,key,id,snapshot,revision,now,day,saves,maxSlots,uid,uid,maxPerOwner,id,...budgetArgs).run();
 else r=await db.prepare('INSERT INTO studio_export_bots(uid,public_id,snapshot,revision,changed,day,saves) SELECT ?,?,?,?,?,?,? WHERE '+cap+' AND '+ownerCap+' AND '+noCollision+budget+' ON CONFLICT(uid) DO NOTHING').bind(uid,id,snapshot,revision,now,day,saves,maxSlots,uid,uid,maxPerOwner,id,...budgetArgs).run();
 if(r.meta.changes!==1)throw fail(409,'Assistant capacity or revision changed. Refresh or try tomorrow.');
 return info({revision,public_id:id,snapshot});
}
