import {generateQrMatrix} from '../../qr-client.js';
import {hostedShare} from './studio.mjs';
import {publicLocation,utilitySiteId} from './asset-overrides/studio/site-utilities.mjs';
import {readExternalPublication,verifyExternalPublication} from './site-message-links.mjs';

const HOST='https://fj-studio-commerce.jimyass.workers.dev',encoder=new TextEncoder();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const external=id=>/^x_[a-f0-9]{32}$/.test(id);
const headers={'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Frame-Options':'DENY'};
function safePageURL(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.href===value&&value.length<=512?u.href:''}catch{return ''}
}
// QR byte-mode version 6/M supports 106 UTF-8 bytes. Never silently truncate.
export function shareQr(text){
 if(typeof text!=='string'||!text||encoder.encode(text).length>106)return null;
 const m=generateQrMatrix(text,6,'M'),size=m.length+8;
 let d='';for(let r=0;r<m.length;r++)for(let c=0;c<m.length;c++)if(m[r][c])d+='M'+(c+4)+' '+(r+4)+'h1v1h-1z';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="490" height="490" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>';
 return {matrix:m,svg,data:'data:image/svg+xml;base64,'+btoa(svg)};
}
function page(content,title,status=200){
 return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>'+esc(title)+'</title><style>:root{color-scheme:dark;font:16px/1.5 system-ui,sans-serif;background:#090909;color:#f5f5f5}*{box-sizing:border-box}body{margin:0;padding:24px 12px}main{max-width:460px;margin:6vh auto;background:#111;border:1px solid #303030;border-radius:20px;padding:24px;min-width:0}h1{font-size:clamp(1.35rem,5vw,2rem);line-height:1.15;letter-spacing:-.03em;margin:0 0 12px;overflow-wrap:anywhere}p{color:#bbb;overflow-wrap:anywhere;margin:10px 0}.qr{display:block;width:min(245px,100%);height:auto;margin:18px auto;image-rendering:pixelated;background:#fff;outline:2px solid #fff}label{display:grid;gap:6px;color:#ccc;font-size:.86rem}input{font:inherit;width:100%;min-width:0;color:#ddd;background:#080808;border:1px solid #444;border-radius:8px;padding:11px;direction:ltr}a{color:#eee}a:focus-visible,input:focus-visible{outline:2px solid #fff;outline-offset:3px}.actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.button{display:inline-flex;align-items:center;min-height:44px;background:#eee;color:#080808;padding:8px 14px;border-radius:8px;text-decoration:none;font-weight:650}.sub{background:#1b1b1b;color:#eee;border:1px solid #444}.directions{border-top:1px solid #333;margin-top:18px;padding-top:14px}.directions h2{font-size:1.1rem;margin:0}small{color:#aaa}@media(max-width:400px){main{margin:0 auto;padding:18px}.actions a{flex:1;justify-content:center;text-align:center}}@media print{body,main{background:white!important;color:#111!important;border:0;margin:0}p,label,small{color:#222!important}.actions{display:none!important}.qr{width:55mm}}</style></head><body><main>'+content+'</main></body></html>',{status,headers});
}
function unavailable(){return page('<h1>Link unavailable</h1><p>This website has not enabled sharing, is not publicly verified, or is no longer available.</p>','Link unavailable',404)}
async function externalShare(e,id,fetcher){
 const proof=await readExternalPublication(e.COMMERCE_DB,id);
 if(!proof||(proof.share_enabled!==1&&proof.directions_enabled!==1))return null;
 if(!await verifyExternalPublication(fetcher,proof))return null;
 const latest=await readExternalPublication(e.COMMERCE_DB,id);
 if(!latest||latest.url!==proof.url||latest.marker!==proof.marker||latest.share_enabled!==1&&latest.directions_enabled!==1)return null;
 return {url:latest.url,name:latest.public_title||latest.slug,share:latest.share_enabled===1,location:latest.directions_enabled===1?publicLocation(latest.public_location):''};
}
export async function siteShareRoute(req,e,fetcher=fetch){
 const url=new URL(req.url);
 // No URL input, open redirect, query passthrough, arbitrary host or client-provided marker.
 if(req.method!=='GET'||url.origin!==HOST||e.COMMERCE_ORIGIN!==HOST||!['/site-share','/site-share/'].includes(url.pathname)||url.searchParams.getAll('site').length!==1||[...url.searchParams.keys()].join()!=='site')return unavailable();
 const id=utilitySiteId(url.searchParams.get('site'));if(!id)return unavailable();
 let info;try{info=external(id)?await externalShare(e,id,fetcher):await hostedShare(e,id)}catch{return unavailable()}
 const publicUrl=safePageURL(info?.url);if(!publicUrl||(!info.share&&!publicLocation(info.location)))return unavailable();
 const name=typeof info.name==='string'?info.name.slice(0,80):'Website';
 const canonical=HOST+'/site-share/?site='+encodeURIComponent(id);
 let content='<h1>'+esc(name)+'</h1>';
 if(info.share){
  let qr=shareQr(publicUrl),direct=true;
  if(!qr){direct=false;qr=shareQr(canonical);}
  if(qr){content+='<img class="qr" src="'+qr.data+'" width="245" height="245" alt="'+(direct?'QR code opens the public website':'QR code opens this verified share page')+'">';}
  content+='<label>Public address<input readonly value="'+esc(publicUrl)+'" aria-label="Public website address"></label><p><small>Select the address to copy it. '+(direct?'Scan the code to open the website.':'Scan the code to open this verified share page.')+'</small></p><div class="actions"><a class="button" target="_blank" rel="noopener noreferrer" href="'+esc(publicUrl)+'">Open website</a>'+(qr?'<a class="button sub" download="website-qr.svg" href="'+qr.data+'">Save QR</a>':'')+'</div>';
 }else content+='<div class="actions"><a class="button" target="_blank" rel="noopener noreferrer" href="'+esc(publicUrl)+'">Open website</a></div>';
 const location=publicLocation(info.location);
 if(location){const map='https://www.openstreetmap.org/search?query='+encodeURIComponent(location);content+='<section id="directions" class="directions"><h2>Directions</h2><p>'+esc(location)+'</p><div class="actions"><a class="button sub" target="_blank" rel="noopener noreferrer" href="'+esc(map)+'">Open map</a></div><small>Opens OpenStreetMap in a new tab.</small></section>';}
 return page(content,name+' · Website');
}
