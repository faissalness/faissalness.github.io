// Public editorial text only, on explicitly reviewed static page headers. No auth or private data.
export const CMS_HOST='https://fj-studio-commerce.jimyass.workers.dev';
export const EDITORIAL_PAGES=Object.freeze({
 home:{route:'/',selector:'#hub-title',title:'Make. Play. Connect.',description:'Free everyday tools, websites, games, media and community. All in FJ.',intro:'.fj-home-intro > p'},
 services:{route:'/services/',selector:'.hero > h1',title:'Services'},
 games:{route:'/games/',selector:'.arc-head h1',title:'Games'},
 walk:{route:'/walk-11/',selector:'.arc-head h1',title:'Evening Walk'},
 debate:{route:'/debate-12/',selector:'.arc-head h1',title:'Settle a debate'},
 dj:{route:'/dj-10/',selector:'.titlepack h1',title:'DJ'},
 playlist:{route:'/playlist/',selector:'.titlepack h1',title:'Find playlist'},
 school:{route:'/school/',selector:'main h1',title:'School'},
 thinkgame:{route:'/thinkgame-13/',selector:'main h1',title:'ThinkGame'},
 bored:{route:'/bored/',selector:'.titlepack h1',title:'Bored'},
 piano:{route:'/piano-16/',selector:'.titlepack h1',title:'Piano'},
 tv:{route:'/tv-17/',selector:'.titlepack h1',title:'TV'},
 'shop-intro':{route:'/shop/',selector:'.shop-heading h1',title:'Shop.',description:'Websites, design and digital spaces.',intro:'#shop-intro',hosted:true},
 'museum-intro':{route:'/museum/',selector:'main > h1',title:'Museum MEME.',description:'Classic memes. Three spaces for yours.',intro:'.lead-row .lead',hosted:true}
});
function pathKey(path){return path.replace(/index\.html$/,'').replace(/\/?$/,'/')}
export function editorialPage(origin,path){const hosted=origin===CMS_HOST;if(!hosted&&origin!=='https://faissalness.github.io')return null;return Object.entries(EDITORIAL_PAGES).find(([,x])=>(hosted||!x.hosted)&&x.route===pathKey(path))||null}
export function editorialMedia(id,raw){return raw===`/owner-content/image/site/${id}`?CMS_HOST+raw:null}
function legacyTitle(id,title){const labels={dj:'DJ 10',playlist:'Find playlist 14',piano:'Piano 16',tv:'TV 17'};return labels[id]===title?EDITORIAL_PAGES[id].title:title}
export async function renderEditorial(){if(typeof document==='undefined')return;const page=editorialPage(location.origin,location.pathname);if(!page)return;const [id,cfg]=page,heading=document.querySelector(cfg.selector);if(!heading||heading.closest('[hidden]'))return;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);try{const r=await fetch(CMS_HOST+'/owner-content/public/site/'+id,{credentials:'omit',cache:'no-store',signal:controller.signal});if(!r.ok)return;const {item}=await r.json();if(!item||item.id!==id)return;if(typeof item.title==='string'&&item.title.length>0&&item.title.length<=100)heading.textContent=legacyTitle(id,item.title);if(typeof item.description==='string'&&item.description.length<=180){let p=cfg.intro?document.querySelector(cfg.intro):null;if(!p&&item.description){p=document.createElement('p');p.className='fj-editorial-copy';heading.after(p)}if(p)p.textContent=item.description||cfg.description||''}const url=editorialMedia(id,item.imageUrl);if(url){const img=document.createElement('img');img.className='fj-editorial-image';img.src=url;img.alt=typeof item.title==='string'?legacyTitle(id,item.title):cfg.title;img.loading='lazy';img.style.cssText='display:block;width:min(100%,220px);height:auto;max-height:144px;object-fit:contain;object-position:left center;border-radius:10px;margin:.65rem 0';img.onerror=()=>img.remove();const intro=cfg.intro?document.querySelector(cfg.intro):heading.nextElementSibling?.classList.contains('fj-editorial-copy')?heading.nextElementSibling:null;(intro||heading).after(img)}}catch{ /* static page remains functional */ }finally{clearTimeout(timer)}}
