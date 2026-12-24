// The map works through native detail disclosures. JS synchronizes drawers,
// restores keyboard focus, and allows dismissal without navigating away.
const regions=[...document.querySelectorAll('.fj-home-folds details')];
const shade=document.querySelector('.fj-map-shade');
function sync(){
 const open=regions.find(region=>region.open);
 document.body.classList.toggle('fj-region-open',Boolean(open));
}
function close(region,restore=true){
 region.open=false;sync();
 if(restore)region.querySelector('summary')?.focus({preventScroll:true});
}
for(const region of regions){
 region.addEventListener('toggle',()=>{
  if(region.open){
   for(const peer of regions)if(peer!==region)peer.open=false;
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
