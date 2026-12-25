// Private catalog, deliberately independent of all payment or NFT contracts.
import {imageData} from './museum.mjs';
import {showcaseJoin,showcaseView,changeShowcase,cartRoute,cartSnapshot} from './collectible-showcase.mjs';
import {originalRoute,originalView,originalColumns,originalJoin,activeOriginalUpload,uploadReady,commitOriginalStatements} from './collectible-originals.mjs';
const OWNER='hDbzbNTC7pOuU2UFCjFksopbgaG3',MAX=24,PATH='/museum/owner/collectibles';
const err=(status,message)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const text=(s,max,optional=false)=>{if(typeof s!=='string'||s.length>max||(!optional&&!s.trim())||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|https?:\/\/|www\.|javascript:|data:/i.test(s))throw err(400,'Use plain text without links.');return s.trim()};
const view=r=>({id:r.id,title:r.title,description:r.description,proposedMinor:r.proposed_minor,currency:r.currency,archived:!!r.archived,revision:r.revision,updatedAt:r.updated_at,original:originalView(r),previewQuantity:r.preview_quantity,showcase:showcaseView(r),imagePath:PATH+'/image/'+r.id});
const byId=(db,id)=>db.prepare('SELECT d.*,s.public_id,'+originalColumns+' FROM museum_collectible_drafts d '+originalJoin+' '+showcaseJoin+' WHERE d.id=?').bind(id).first();
const list=db=>db.prepare('SELECT d.id,d.title,d.description,d.proposed_minor,d.currency,d.archived,d.revision,d.updated_at,d.original_upload_id,d.preview_quantity,s.public_id,'+originalColumns+' FROM museum_collectible_drafts d '+originalJoin+' '+showcaseJoin+' ORDER BY d.updated_at DESC,d.id LIMIT 24').all();
export async function collectibleDraftRoute(req,e,user,readBody){
 if(!user?.sub||user.email_verified!==true)throw err(401,'Verified sign-in required');
 if(user.sub!==OWNER||e.MUSEUM_OWNER_UID!==OWNER)throw err(403,'Owner only');
 if(!e.COMMERCE_DB)throw err(503,'Draft storage unavailable');
 const db=e.COMMERCE_DB,p=new URL(req.url).pathname;
 if(p.startsWith(PATH+'/upload/')||p.startsWith(PATH+'/original/'))return await originalRoute(req,e,readBody);
 if(p===PATH+'/cart'||p.startsWith(PATH+'/cart/'))return await cartRoute(req,e,readBody);
 const im=p.match(/^\/museum\/owner\/collectibles\/image\/([a-f0-9-]{36})$/);
 if(im&&req.method==='GET'&&uuid(im[1])){const r=await byId(db,im[1]);if(!r)throw err(404,'Draft unavailable');return new Response(imageData(r.mime_type,r.image_base64),{headers:{'Content-Type':r.mime_type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}})}
 if(p!==PATH)throw err(404,'Not found');
 if(req.method==='GET')return json({items:(await list(db)).results.map(view),capacity:MAX,cart:await cartSnapshot(db),pendingUpload:await activeOriginalUpload(db),concept:{title:"Golden FJ Coin",note:"Requested USD 100,000 concept (private note only). Not a token or a sale. Proposed-price drafts are capped at 10,000; leave the price blank for this concept."},salesEnabled:false,mintEnabled:false,providerReady:false});
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw err(403,'Use the same-site owner editor');
 const d=await readBody(req,360000);if(!d||typeof d!=='object'||Array.isArray(d)||!['create','update','price','availability','showcase_publish','showcase_hide','archive','restore'].includes(d.action))throw err(400,'Invalid draft change');
 const t=Math.floor(Date.now()/1000),keys=Object.keys(d);
 if(d.action==='availability'||d.action==='showcase_publish'||d.action==='showcase_hide'){
  if(!uuid(d.id)||!Number.isSafeInteger(d.revision)||d.revision<1)throw err(400,'Invalid draft revision');const r=await byId(db,d.id);if(!r)throw err(404,'Draft unavailable');if(r.revision!==d.revision)throw err(409,'Artwork changed. Refresh first.');
  if(d.action==='availability'){
   if(keys.some(k=>!['action','id','revision','previewQuantity'].includes(k))||!Number.isSafeInteger(d.previewQuantity)||d.previewQuantity<0||d.previewQuantity>99||r.archived)throw err(400,'Choose a private preview quantity from 0 to 99');const w=await db.prepare('UPDATE museum_collectible_drafts SET preview_quantity=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND archived=0').bind(d.previewQuantity,t,d.id,d.revision).run();if(!w.meta.changes)throw err(409,'Artwork changed. Refresh first.');if(d.previewQuantity===0)await db.prepare('DELETE FROM museum_collectible_preview_cart WHERE draft_id=?').bind(d.id).run();else await db.prepare('UPDATE museum_collectible_preview_cart SET quantity=MIN(quantity,?) WHERE draft_id=?').bind(d.previewQuantity,d.id).run();
  }else await changeShowcase(db,d,r,t);
  return json({saved:true,item:view(await byId(db,d.id)),cart:await cartSnapshot(db),salesEnabled:false});
 }
 if(d.action==='price'){
  // Price-only private metadata edit. Never touches artwork, rights, sale status or payment.
  if(keys.some(k=>!['action','id','revision','currency','proposedMinor'].includes(k))||!uuid(d.id)||!Number.isSafeInteger(d.revision)||d.revision<1||!['USD','EUR','SEK'].includes(d.currency)||!(d.proposedMinor===null||Number.isSafeInteger(d.proposedMinor)&&d.proposedMinor>=1&&d.proposedMinor<=1000000))throw err(400,'Enter a private proposed price between 0.01 and 10000, or leave it blank');
  const r=await byId(db,d.id);if(!r)throw err(404,'Draft unavailable');if(r.revision!==d.revision||r.archived)throw err(409,'Draft changed or archived. Refresh first.');
  const w=await db.prepare('UPDATE museum_collectible_drafts SET proposed_minor=?,currency=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND archived=0').bind(d.proposedMinor,d.currency,t,d.id,d.revision).run();if(!w.meta.changes)throw err(409,'Draft changed. Refresh first.');return json({saved:true,item:view(await byId(db,d.id)),cart:await cartSnapshot(db),salesEnabled:false});
 }
 if(['archive','restore'].includes(d.action)){
  if(keys.some(k=>!['action','id','revision','confirm'].includes(k))||!uuid(d.id)||!Number.isSafeInteger(d.revision)||d.revision<1||d.confirm!==true)throw err(400,'Confirm archive or restore');
  const r=await byId(db,d.id);if(!r)throw err(404,'Draft unavailable');if(r.revision!==d.revision)throw err(409,'Draft changed. Refresh first.');
  const archive=d.action==='archive'?1:0;
  if(r.archived===archive)return json({saved:true,item:view(r),salesEnabled:false});
  const x=await db.prepare('UPDATE museum_collectible_drafts SET archived=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(archive,t,d.id,d.revision).run();if(!x.meta.changes)throw err(409,'Draft changed. Refresh first.');if(archive)await db.prepare('DELETE FROM museum_collectible_preview_cart WHERE draft_id=?').bind(d.id).run();return json({saved:true,item:view(await byId(db,d.id)),salesEnabled:false});
 }
 if(keys.some(k=>!['action','id','revision','title','description','proposedMinor','currency','originalRightsConfirmed','imageBase64','mimeType','uploadId'].includes(k))||d.originalRightsConfirmed!==true||!['USD','EUR','SEK'].includes(d.currency)||!(d.proposedMinor===null||Number.isSafeInteger(d.proposedMinor)&&d.proposedMinor>=1&&d.proposedMinor<=1000000))throw err(400,'Use original artwork, valid draft details and private proposed price (not a sale)');
 const title=text(d.title,80),description=text(d.description,500,true);let media;
 if(d.imageBase64!==undefined||d.mimeType!==undefined){imageData(d.mimeType,d.imageBase64);media={image:d.imageBase64,mime:d.mimeType};}
 if(d.action==='create'){
  if(d.id!==undefined||d.revision!==undefined||!media)throw err(400,'Choose an original artwork image');
  const u=d.uploadId===undefined?null:await uploadReady(db,d.uploadId,d.uploadId,0),id=u?.draft_id??crypto.randomUUID();if(u?.committed){const current=await byId(db,id);if(current?.original_upload_id===u.id)return json({saved:true,item:view(current),salesEnabled:false});throw err(409,'Original upload already used');}
  const st=db.prepare('INSERT INTO museum_collectible_drafts(id,title,description,proposed_minor,currency,mime_type,image_base64,created_at,updated_at,original_upload_id) SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM museum_collectible_drafts)<24 AND (? IS NULL OR EXISTS(SELECT 1 FROM museum_collectible_uploads WHERE id=? AND committed=0 AND expires_at>?))').bind(id,title,description,d.proposedMinor,d.currency,media.mime,media.image,t,t,u?.id??null,u?.id??null,u?.id??null,t);const r=u?(await db.batch([st,...commitOriginalStatements(db,u,id)]))[0]:await st.run();if(!r.meta.changes)throw err(409,'Private draft catalog capacity reached');return json({saved:true,item:view(await byId(db,id)),salesEnabled:false},201);
 }
 if(!uuid(d.id)||!Number.isSafeInteger(d.revision)||d.revision<1)throw err(400,'Invalid draft revision');
 const u=d.uploadId===undefined?null:await uploadReady(db,d.uploadId,d.id,d.revision);const r=await byId(db,d.id);if(!r)throw err(404,'Draft unavailable');if(u?.committed){if(r.original_upload_id===u.id)return json({saved:true,item:view(r),salesEnabled:false});throw err(409,'Original upload already used');}if(u&&!media)throw err(400,'Choose artwork for preview');if(!u&&media&&r.original_upload_id)throw err(400,'Use the original-art upload editor to replace this image');if(r.revision!==d.revision||r.archived)throw err(409,'Draft changed or archived. Refresh first.');
 const st=db.prepare('UPDATE museum_collectible_drafts SET title=?,description=?,proposed_minor=?,currency=?,mime_type=?,image_base64=?,revision=revision+1,updated_at=?,original_upload_id=? WHERE id=? AND revision=? AND archived=0 AND (? IS NULL OR EXISTS(SELECT 1 FROM museum_collectible_uploads WHERE id=? AND committed=0 AND expires_at>?))').bind(title,description,d.proposedMinor,d.currency,media?.mime??r.mime_type,media?.image??r.image_base64,t,u?.id??r.original_upload_id,d.id,d.revision,u?.id??null,u?.id??null,t);const x=u?(await db.batch([st,...commitOriginalStatements(db,u,d.id)]))[0]:await st.run();if(!x.meta.changes)throw err(409,'Draft changed. Refresh first.');return json({saved:true,item:view(await byId(db,d.id)),salesEnabled:false});
}
