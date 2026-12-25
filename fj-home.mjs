// The radial map keeps its native disclosures, with an animated viewport drawer.
// Explicit close buttons/keyboard/backdrop share one state machine.
const regions=[...document.querySelectorAll('.fj-home-folds details')];
const shade=document.querySelector('.fj-map-shade');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let closing=null;
function sync(){
 const open=regions.find(region=>region.open);
 document.body.classList.toggle('fj-region-open',Boolean(open));
 for(const line of document.querySelectorAll('.fj-map-lines line'))line.toggleAttribute('data-active',line.dataset.region===open?.dataset.region);
}
function finalClose(region,restore=true){
 region.querySelector('.fj-region-content')?.classList.remove('fj-closing');
 region.open=false;closing=null;sync();
 if(restore)region.querySelector('summary')?.focus({preventScroll:true});
}
function close(region,restore=true){
 if(!region.open||closing===region)return;
 if(reduced.matches||!restore){finalClose(region,restore);return}
 closing=region;
 const panel=region.querySelector('.fj-region-content');
 panel.classList.add('fj-closing');
 let done=false;
 const finish=()=>{if(done)return;done=true;finalClose(region,restore)};
 panel.addEventListener('animationend',finish,{once:true});
 setTimeout(finish,260);
}
for(const region of regions){
 const summary=region.querySelector('summary');
 summary?.addEventListener('click',e=>{if(region.open){e.preventDefault();close(region)}});
 region.addEventListener('toggle',()=>{
  if(region.open){
   for(const peer of regions)if(peer!==region&&peer.open)finalClose(peer,false);
   sync();
   region.querySelector('.fj-region-close')?.focus({preventScroll:true});
  }else sync();
 });
 region.querySelector('.fj-region-close')?.addEventListener('click',()=>close(region));
 region.querySelector('a[href="#account-access"]')?.addEventListener('click',()=>close(region,false));
}
shade?.addEventListener('click',()=>{const open=regions.find(r=>r.open);if(open)close(open)});
document.addEventListener('keydown',e=>{
 const open=regions.find(r=>r.open);
 if(!open||document.querySelector('.fj-modal[open]'))return;
 if(e.key==='Escape'){e.preventDefault();close(open);return}
 if(e.key==='Tab'){
  const controls=[...open.querySelectorAll('.fj-region-content button,.fj-region-content a[href]')];
  const index=controls.indexOf(document.activeElement);
  if(e.shiftKey&&index<=0){e.preventDefault();controls.at(-1)?.focus()}
  else if(!e.shiftKey&&(index<0||index===controls.length-1)){e.preventDefault();controls[0]?.focus()}
 }
});
