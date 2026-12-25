// An in-page focus viewer for rendered, publicly visible images only.
const by=id=>document.getElementById(id);
const open=by('focus-open'),modal=by('museum-focus'),image=by('focus-image'),counter=by('focus-counter'),title=by('focus-title'),caption=by('focus-caption'),credit=by('focus-credit'),previous=by('focus-prev'),next=by('focus-next');
let frames=[],index=0;
function publicImage(raw){
 try{const u=new URL(raw,location.href);return u.origin===location.origin&&!u.username&&!u.password&&!u.search&&!u.hash&&(/^\/museum\/gallery\/[a-z0-9-]+\.jpg$/.test(u.pathname)||/^\/museum\/(?:image|exhibit-image)\/[A-Za-z0-9_-]{1,100}$/.test(u.pathname)||/^\/museum\/exhibit-image\/showcase\/[a-f0-9-]{36}$/.test(u.pathname)||/^\/owner-content\/image\/museum\/[a-f0-9-]{36}$/.test(u.pathname))?u.href:'';}catch{return '';}
}
function currentFrames(){
 return [...document.querySelectorAll('#gallery > .frame, #art-showcase:not([hidden]) #art-showcase-grid > .frame')].flatMap(card=>{
  if(card.hidden||card.closest('[hidden]'))return [];
  const img=card.querySelector(':scope > img'),src=img&&publicImage(img.getAttribute('src')||'');
  if(!src)return [];
  const heading=card.querySelector(':scope > h2')?.textContent?.trim()||img.alt||'Exhibit';
  const desc=card.querySelector(':scope > p')?.textContent?.trim()||'';
  const attribution=card.querySelector(':scope > details:not(.exhibit-editor) > p')?.textContent?.trim()||'';
  return [{src,title:heading,caption:desc===heading?'':desc,credit:attribution}];
 });
}
function refresh(){const shown=currentFrames();open.disabled=shown.length===0;if(modal.open)modal.close();}
function show(i){if(!frames.length)return;index=(i+frames.length)%frames.length;const f=frames[index];title.textContent=f.title;caption.textContent=f.caption;caption.hidden=!f.caption;credit.textContent=f.credit;credit.hidden=!f.credit;image.src=f.src;image.alt=f.title;counter.textContent=(index+1)+' / '+frames.length;previous.disabled=next.disabled=frames.length<2;}
open.addEventListener('click',()=>{frames=currentFrames();if(!frames.length)return;show(0);modal.showModal();by('focus-close').focus();});
previous.addEventListener('click',()=>show(index-1));next.addEventListener('click',()=>show(index+1));by('focus-close').addEventListener('click',()=>modal.close());
modal.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));}});
modal.addEventListener('close',()=>{image.removeAttribute('src');frames=[];if(!open.disabled)open.focus();});
const observer=new MutationObserver(refresh);
for(const node of [by('gallery'),by('art-showcase-grid')])if(node)observer.observe(node,{childList:true});
refresh();
