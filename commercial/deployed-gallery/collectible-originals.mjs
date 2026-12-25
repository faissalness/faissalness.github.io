// Private original file chunks. Never returned through public gallery or payment endpoints.
export const CHUNK=196608,MAX_BYTES=8388608;
const P='/museum/owner/collectibles',uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s),hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),types=['image/png','image/jpeg','image/webp'];
const err=(status,message)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const now=()=>Math.floor(Date.now()/1000);
const getUpload=(db,id)=>db.prepare('SELECT * FROM museum_collectible_uploads WHERE id=?').bind(id).first();
const draftMeta=(db,id)=>db.prepare('SELECT id,revision,archived,original_upload_id FROM museum_collectible_drafts WHERE id=?').bind(id).first();
export const activeOriginalUpload=async db=>{const r=await db.prepare('SELECT id,expires_at FROM museum_collectible_uploads WHERE committed=0 AND expires_at>? LIMIT 1').bind(now()).first();return r?{id:r.id,expiresAt:r.expires_at}:null};
const cleanExpired=db=>db.prepare('DELETE FROM museum_collectible_uploads WHERE committed=0 AND expires_at<=?').bind(now()).run();
const ownFields=(d,allowed)=>d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).every(k=>allowed.includes(k));
function magic(mime,b){if(mime==='image/png')return b.startsWith('\x89PNG\r\n\x1a\n');if(mime==='image/jpeg')return b.charCodeAt(0)===255&&b.charCodeAt(1)===216&&b.charCodeAt(2)===255;if(mime==='image/webp')return b.startsWith('RIFF')&&b.slice(8,12)==='WEBP';return false;}
export function originalView(r){return r?.original_upload_id&&r.original_committed===1?{id:r.original_upload_id,mimeType:r.original_mime_type,size:r.original_size_bytes,sha256:r.original_sha256,chunks:r.original_chunk_count}:null;}
export const originalColumns='u.mime_type AS original_mime_type,u.size_bytes AS original_size_bytes,u.sha256 AS original_sha256,u.chunk_count AS original_chunk_count,u.committed AS original_committed';
export const originalJoin='LEFT JOIN museum_collectible_uploads u ON u.id=d.original_upload_id AND u.draft_id=d.id AND u.committed=1';
export async function uploadReady(db,id,target,revision){if(!uuid(id))throw err(400,'Invalid original upload');const u=await getUpload(db,id);if(!u||u.draft_id!==target||u.expected_revision!==revision)throw err(409,'Original upload does not match this draft');if(u.committed)return u;if(u.expires_at<=now())throw err(409,'Original upload expired. Choose the artwork again.');const q=await db.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(size_bytes),0) AS bytes FROM museum_collectible_chunks WHERE upload_id=?').bind(id).first();if(q.n!==u.chunk_count||q.bytes!==u.size_bytes)throw err(409,'Original upload is incomplete. Retry the upload.');return u;}
// Executed in the same D1 batch as the optimistic draft pointer edit. No download of pending originals.
export function commitOriginalStatements(db,u,draftId){return [db.prepare('UPDATE museum_collectible_uploads SET committed=1 WHERE id=? AND draft_id=? AND committed=0 AND EXISTS(SELECT 1 FROM museum_collectible_drafts WHERE id=? AND original_upload_id=?)').bind(u.id,draftId,draftId,u.id),db.prepare('DELETE FROM museum_collectible_uploads WHERE committed=1 AND draft_id=? AND id<>? AND NOT EXISTS(SELECT 1 FROM museum_collectible_drafts WHERE original_upload_id=museum_collectible_uploads.id)').bind(draftId,u.id)];}
export async function originalRoute(req,e,readBody){const db=e.COMMERCE_DB,p=new URL(req.url).pathname;
 const download=p.match(/^\/museum\/owner\/collectibles\/original\/([a-f0-9-]{36})\/([a-f0-9-]{36})\/(\d{1,2})$/);
 if(download&&req.method==='GET'&&uuid(download[1])&&uuid(download[2])){
  const pos=Number(download[3]),r=await db.prepare('SELECT c.data_base64,c.size_bytes FROM museum_collectible_drafts d JOIN museum_collectible_uploads u ON u.id=d.original_upload_id AND u.draft_id=d.id AND u.committed=1 JOIN museum_collectible_chunks c ON c.upload_id=u.id WHERE d.id=? AND u.id=? AND c.position=?').bind(download[1],download[2],pos).first();if(!r)throw err(404,'Original unavailable');return json({chunk:r.data_base64,size:r.size_bytes});
 }
 if(!['POST'].includes(req.method)||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw err(403,'Use the same-site owner editor');
 const action=p.slice((P+'/upload/').length),d=await readBody(req,action==='chunk'?270000:2048);
 if(action==='start'){
  if(!ownFields(d,['uploadId','draftId','revision','size','mimeType','sha256'])||!uuid(d.uploadId)||!(d.draftId===null||uuid(d.draftId))||!Number.isSafeInteger(d.revision)||d.revision<0||!Number.isSafeInteger(d.size)||d.size<24||d.size>MAX_BYTES||!types.includes(d.mimeType)||!hash(d.sha256))throw err(400,'Choose an original PNG, JPG or WebP up to 8 MiB');
  const target=d.draftId??d.uploadId,revision=d.revision,t=now();await cleanExpired(db);
  const prior=await getUpload(db,d.uploadId);if(prior){if(prior.draft_id!==target||prior.expected_revision!==revision||prior.size_bytes!==d.size||prior.mime_type!==d.mimeType||prior.sha256!==d.sha256)throw err(409,'Upload details changed');return json({uploadId:prior.id,chunks:prior.chunk_count,committed:!!prior.committed});}
  if(d.draftId){const r=await draftMeta(db,target);if(!r||r.revision!==revision||r.archived)throw err(409,'Draft changed. Refresh first.');}else if(revision!==0||await draftMeta(db,target))throw err(409,'Invalid new draft');
  const count=Math.ceil(d.size/CHUNK),w=await db.prepare('INSERT OR IGNORE INTO museum_collectible_uploads(id,draft_id,expected_revision,mime_type,size_bytes,chunk_count,sha256,expires_at) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM museum_collectible_uploads WHERE committed=0)=0 AND (?<>0 OR (SELECT COUNT(*) FROM museum_collectible_drafts)<24)').bind(d.uploadId,target,revision,d.mimeType,d.size,count,d.sha256,t+1800,revision).run();if(!w.meta.changes)throw err(409,'Another upload is in progress or the catalog is full. Retry after it completes.');return json({uploadId:d.uploadId,chunks:count,committed:false},201);
 }
 if(action==='cancel'){
  if(!ownFields(d,['uploadId'])||!uuid(d.uploadId))throw err(400,'Invalid upload');await db.prepare('DELETE FROM museum_collectible_uploads WHERE id=? AND committed=0').bind(d.uploadId).run();return json({canceled:true});
 }
 if(action==='chunk'){
  if(!ownFields(d,['uploadId','position','data'])||!uuid(d.uploadId)||!Number.isSafeInteger(d.position)||d.position<0||typeof d.data!=='string'||d.data.length>262144||d.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.data))throw err(400,'Invalid original chunk');const u=await getUpload(db,d.uploadId);if(!u||u.committed||u.expires_at<=now()||d.position>=u.chunk_count)throw err(409,'Original upload is no longer active');
  const size=d.data.length/4*3-(d.data.endsWith('==')?2:d.data.endsWith('=')?1:0),expected=Math.min(CHUNK,u.size_bytes-d.position*CHUNK);if(size!==expected)throw err(400,'Original chunk size mismatch');if(d.position===0&&!magic(u.mime_type,atob(d.data.slice(0,32))))throw err(400,'Original file format does not match');
  const w=await db.prepare('INSERT OR IGNORE INTO museum_collectible_chunks(upload_id,position,size_bytes,data_base64) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM museum_collectible_uploads WHERE id=? AND committed=0 AND expires_at>?)').bind(u.id,d.position,size,d.data,u.id,now()).run();if(!w.meta.changes){const old=await db.prepare('SELECT data_base64 FROM museum_collectible_chunks WHERE upload_id=? AND position=?').bind(u.id,d.position).first();if(old?.data_base64!==d.data)throw err(409,'Original chunk changed. Restart upload.');}return json({received:true,position:d.position});
 }
 throw err(404,'Not found');
}
