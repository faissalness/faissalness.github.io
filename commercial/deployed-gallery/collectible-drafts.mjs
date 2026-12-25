// Private catalog, deliberately independent of all payment or NFT contracts.
import {imageData} from './museum.mjs';
const OWNER='hDbzbNTC7pOuU2UFCjFksopbgaG3',MAX=24,PATH='/museum/owner/collectibles';
const err=(status,message)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const text=(s,max,optional=false)=>{if(typeof s!=='string'||s.length>max||(!optional&&!s.trim())||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|https?:\/\/|www\.|javascript:|data:/i.test(s))throw err(400,'Use plain text without links.');return s.trim()};
const view=r=>({id:r.id,title:r.title,description:r.description,proposedMinor:r.proposed_minor,currency:r.currency,archived:!!r.archived,revision:r.revision,updatedAt:r.updated_at,imagePath:PATH+'/image/'+r.id});
const byId=(db,id)=>db.prepare('SELECT * FROM museum_collectible_drafts WHERE id=?').bind(id).first();
const list=db=>db.prepare('SELECT id,title,description,proposed_minor,currency,archived,revision,updated_at FROM museum_collectible_drafts ORDER BY updated_at DESC,id LIMIT 24').all();
export async function collectibleDraftRoute(req,e,user,readBody){
 if(!user?.sub||user.email_verified!==true)throw err(401,'Verified sign-in required');
 if(user.sub!==OWNER||e.MUSEUM_OWNER_UID!==OWNER)throw err(403,'Owner only');
 if(!e.COMMERCE_DB)throw err(503,'Draft storage unavailable');
 const db=e.COMMERCE_DB,p=new URL(req.url).pathname;
 const im=p.match(/^\/museum\/owner\/collectibles\/image\/([a-f0-9-]{36})$/);
 if(im&&req.method==='GET'&&uuid(im[1])){const r=await byId(db,im[1]);if(!r)throw err(404,'Draft unavailable');return new Response(imageData(r.mime_type,r.image_base64),{headers:{'Content-Type':r.mime_type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}})}
 if(p!==PATH)throw err(404,'Not found');
 if(req.method==='GET')return json({items:(await list(db)).results.map(view),capacity:MAX,concept:{title:"Golden FJ Coin",note:"Requested USD 100,000 concept (private note only). Not a token or a sale. Proposed-price drafts are capped at 10,000; leave the price blank for this concept."},salesEnabled:false,mintEnabled:false,providerReady:false});
 if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw err(403,'Use the same-site owner editor');
 const d=await readBody(req,360000);if(!d||typeof d!=='object'||Array.isArray(d)||!['create','update','archive','restore'].includes(d.action))throw err(400,'Invalid draft change');
 const t=Math.floor(Date.now()/1000),keys=Object.keys(d);
 if(['archive','restore'].includes(d.action)){
  if(keys.some(k=>!['action','id','revision','confirm'].includes(k))||!uuid(d.id)||!Number.isSafeInteger(d.revision)||d.revision<1||d.confirm!==true)throw err(400,'Confirm archive or restore');
  const r=await byId(db,d.id);if(!r)throw err(404,'Draft unavailable');if(r.revision!==d.revision)throw err(409,'Draft changed. Refresh first.');
  const archive=d.action==='archive'?1:0;
  if(r.archived===archive)return json({saved:true,item:view(r),salesEnabled:false});
  const x=await db.prepare('UPDATE museum_collectible_drafts SET archived=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(archive,t,d.id,d.revision).run();if(!x.meta.changes)throw err(409,'Draft changed. Refresh first.');return json({saved:true,item:view(await byId(db,d.id)),salesEnabled:false});
 }
 if(keys.some(k=>!['action','id','revision','title','description','proposedMinor','currency','originalRightsConfirmed','imageBase64','mimeType'].includes(k))||d.originalRightsConfirmed!==true||!['USD','EUR','SEK'].includes(d.currency)||!(d.proposedMinor===null||Number.isSafeInteger(d.proposedMinor)&&d.proposedMinor>=1&&d.proposedMinor<=1000000))throw err(400,'Use original artwork, valid draft details and private proposed price (not a sale)');
 const title=text(d.title,80),description=text(d.description,500,true);let media;
 if(d.imageBase64!==undefined||d.mimeType!==undefined){imageData(d.mimeType,d.imageBase64);media={image:d.imageBase64,mime:d.mimeType};}
 if(d.action==='create'){
  if(d.id!==undefined||d.revision!==undefined||!media)throw err(400,'Choose an original artwork image');
  const id=crypto.randomUUID(),r=await db.prepare('INSERT INTO museum_collectible_drafts(id,title,description,proposed_minor,currency,mime_type,image_base64,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM museum_collectible_drafts)<24').bind(id,title,description,d.proposedMinor,d.currency,media.mime,media.image,t,t).run();if(!r.meta.changes)throw err(409,'Private draft catalog capacity reached');return json({saved:true,item:view(await byId(db,id)),salesEnabled:false},201);
 }
 if(!uuid(d.id)||!Number.isSafeInteger(d.revision)||d.revision<1)throw err(400,'Invalid draft revision');
 const r=await byId(db,d.id);if(!r)throw err(404,'Draft unavailable');if(r.revision!==d.revision||r.archived)throw err(409,'Draft changed or archived. Refresh first.');
 const x=await db.prepare('UPDATE museum_collectible_drafts SET title=?,description=?,proposed_minor=?,currency=?,mime_type=?,image_base64=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND archived=0').bind(title,description,d.proposedMinor,d.currency,media?.mime??r.mime_type,media?.image??r.image_base64,t,d.id,d.revision).run();if(!x.meta.changes)throw err(409,'Draft changed. Refresh first.');return json({saved:true,item:view(await byId(db,d.id)),salesEnabled:false});
}
