// Explicit, non-sale public presentation and private simulated cart. No payment or token path.
const PATH='/museum/exhibit-image/showcase',PRIVATE='/museum/owner/collectibles/cart';
const err=(status,message)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const allowedKeys=(d,keys)=>d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).every(k=>keys.includes(k));
const current='FROM museum_collectible_showcase s JOIN museum_collectible_drafts d ON d.id=s.draft_id AND d.revision=s.approved_revision AND d.archived=0 JOIN museum_collectible_uploads u ON u.id=d.original_upload_id AND u.draft_id=d.id AND u.committed=1';
export const showcaseJoin='LEFT JOIN museum_collectible_showcase s ON s.draft_id=d.id AND s.approved_revision=d.revision AND d.archived=0';
export function showcaseView(r){return r.public_id?{publicId:r.public_id,published:true}:null;}
export async function publicShowcaseRoute(req,e,imageData){
 if(req.method!=='GET')throw err(404,'Not found');const path=new URL(req.url).pathname,db=e.COMMERCE_DB;if(!db)throw err(503,'Showcase unavailable');
 if(path===PATH){const rows=await db.prepare('SELECT s.public_id,d.title,d.description '+current+' ORDER BY s.approved_at DESC,s.public_id LIMIT 24').all();return json({items:(rows.results||[]).map(r=>({id:r.public_id,title:r.title,description:r.description,imageUrl:PATH+'/'+r.public_id,forSale:false})),salesEnabled:false});}
 const id=path.slice(PATH.length+1);if(!path.startsWith(PATH+'/')||!uuid(id))throw err(404,'Not found');const r=await db.prepare('SELECT d.mime_type,d.image_base64 '+current+' WHERE s.public_id=?').bind(id).first();if(!r)throw err(404,'Showcase image unavailable');return new Response(imageData(r.mime_type,r.image_base64),{headers:{'Content-Type':r.mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}});
}
function displayText(r){return !/[\$€£]|(?:\b(?:USD|SEK|EUR)\s*\d|\d\s*(?:USD|SEK|EUR)\b)|\b(?:buy now|for sale|pay me|send money|donat(?:ion|e)|gift payment|investment|guaranteed profit|token sale|ICO|checkout|wallet address)\b/i.test(r.title+' '+r.description)}
export async function changeShowcase(db,d,r,t){
 if(d.action==='showcase_hide'){
  if(!allowedKeys(d,['action','id','revision','confirm'])||d.confirm!==true)throw err(400,'Confirm hiding the public artwork preview');await db.prepare('DELETE FROM museum_collectible_showcase WHERE draft_id=? AND approved_revision=?').bind(r.id,r.revision).run();return;
 }
 if(!allowedKeys(d,['action','id','revision','publicDisplayConfirmed','originalRightsConfirmed','noSaleConfirmed'])||d.publicDisplayConfirmed!==true||d.originalRightsConfirmed!==true||d.noSaleConfirmed!==true||r.archived||r.original_committed!==1||!r.original_upload_id||!displayText(r))throw err(400,'Confirm original-art rights and non-sale public display; remove sales or payment text first');
 const id=crypto.randomUUID(),w=await db.prepare('INSERT INTO museum_collectible_showcase(public_id,draft_id,approved_revision,approved_at) SELECT ?,d.id,d.revision,? FROM museum_collectible_drafts d JOIN museum_collectible_uploads u ON u.id=d.original_upload_id AND u.draft_id=d.id AND u.committed=1 WHERE d.id=? AND d.revision=? AND d.archived=0 ON CONFLICT(draft_id) DO UPDATE SET public_id=excluded.public_id,approved_revision=excluded.approved_revision,approved_at=excluded.approved_at').bind(id,t,r.id,r.revision).run();if(!w.meta.changes)throw err(409,'Artwork changed. Review and publish again.');
}
export async function cartSnapshot(db){
 const rows=await db.prepare('SELECT d.id,d.title,d.proposed_minor,d.currency,d.preview_quantity,MIN(c.quantity,d.preview_quantity) AS quantity FROM museum_collectible_preview_cart c JOIN museum_collectible_drafts d ON d.id=c.draft_id AND d.archived=0 AND d.preview_quantity>0 ORDER BY c.updated_at DESC,d.id LIMIT 24').all();const totals={},items=(rows.results||[]).map(r=>({id:r.id,title:r.title,quantity:r.quantity,maxQuantity:r.preview_quantity,currency:r.currency,proposedMinor:r.proposed_minor,subtotalMinor:r.proposed_minor===null?null:r.proposed_minor*r.quantity}));for(const i of items)if(i.subtotalMinor!==null)totals[i.currency]=(totals[i.currency]||0)+i.subtotalMinor;return {items,totals,quantity:items.reduce((n,i)=>n+i.quantity,0),unpriced:items.some(i=>i.proposedMinor===null),salesEnabled:false,paymentAvailable:false,previewOnly:true};
}
export async function cartRoute(req,e,readBody){const db=e.COMMERCE_DB,p=new URL(req.url).pathname;if(p===PRIVATE&&req.method==='GET')return json(await cartSnapshot(db));if(req.method!=='POST'||req.headers.get('Origin')!==e.COMMERCE_ORIGIN||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw err(403,'Use the same-site owner cart preview');const d=await readBody(req,2048);
 if(p===PRIVATE+'/preview'){if(!allowedKeys(d,[])||Object.keys(d).length)throw err(400,'Preview does not accept payment details');return json(await cartSnapshot(db));}
 if(p!==PRIVATE)throw err(404,'Not found');
 if(d?.action==='clear'&&allowedKeys(d,['action'])){await db.prepare('DELETE FROM museum_collectible_preview_cart').run();return json(await cartSnapshot(db));}
 if(!allowedKeys(d,['action','id','quantity'])||d.action!=='quantity'||!uuid(d.id)||!Number.isSafeInteger(d.quantity)||d.quantity<0||d.quantity>99)throw err(400,'Choose an artwork quantity between 0 and 99');
 if(d.quantity===0){await db.prepare('DELETE FROM museum_collectible_preview_cart WHERE draft_id=?').bind(d.id).run();return json(await cartSnapshot(db));}
 const w=await db.prepare('INSERT INTO museum_collectible_preview_cart(draft_id,quantity,updated_at) SELECT id,?,? FROM museum_collectible_drafts WHERE id=? AND archived=0 AND preview_quantity>=? ON CONFLICT(draft_id) DO UPDATE SET quantity=excluded.quantity,updated_at=excluded.updated_at').bind(d.quantity,Math.floor(Date.now()/1000),d.id,d.quantity).run();if(!w.meta.changes)throw err(409,'Artwork preview quantity unavailable. Refresh first.');return json(await cartSnapshot(db));
}
