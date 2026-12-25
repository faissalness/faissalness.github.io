// Original radial map disclosures with one animated, keyboard-accessible drawer.
const regions=[...document.querySelectorAll('.fj-home-folds details')];
const shade=document.querySelector('.fj-map-shade');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const transitions=new Map();
const summaryOf=region=>region.querySelector('summary');
const panelOf=region=>region.querySelector('.fj-region-content');
for(const region of regions){
 const panel=panelOf(region),summary=summaryOf(region);
 if(panel&&summary){panel.id='fj-panel-'+region.dataset.region;summary.setAttribute('aria-controls',panel.id);summary.setAttribute('aria-haspopup','dialog')}
}
function sync(){
 const open=regions.find(region=>region.open);
 document.body.classList.toggle('fj-region-open',Boolean(open));
 for(const region of regions)summaryOf(region)?.setAttribute('aria-expanded',String(region.open));
 for(const line of document.querySelectorAll('.fj-map-lines line'))line.toggleAttribute('data-active',line.dataset.region===open?.dataset.region);
}
function cancelTransition(region){
 const transition=transitions.get(region);
 if(transition){clearTimeout(transition.timer);panelOf(region)?.removeEventListener('animationend',transition.finish);transitions.delete(region)}
 panelOf(region)?.classList.remove('fj-closing');
}
function finalClose(region,restore=true){
 cancelTransition(region);region.open=false;sync();
 if(restore)summaryOf(region)?.focus({preventScroll:true});
}
function close(region,restore=true){
 if(!region.open||transitions.has(region))return;
 if(reduced.matches||!restore){finalClose(region,restore);return}
 const panel=panelOf(region);
 if(!panel){finalClose(region,restore);return}
 const transition={};
 transition.finish=e=>{if(e&&e.target!==panel)return;if(transitions.get(region)===transition)finalClose(region,restore)};
 transitions.set(region,transition);panel.addEventListener('animationend',transition.finish);
 transition.timer=setTimeout(()=>transition.finish(),300);
 panel.classList.add('fj-closing');
}
for(const region of regions){
 summaryOf(region)?.addEventListener('click',e=>{if(region.open){e.preventDefault();close(region)}});
 region.addEventListener('toggle',()=>{
  if(region.open){
   for(const peer of regions)if(peer!==region&&peer.open)finalClose(peer,false);
   sync();region.querySelector('.fj-region-close')?.focus({preventScroll:true});
  }else{cancelTransition(region);sync()}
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
  const controls=[...panelOf(open).querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(el=>el.getClientRects().length&&!el.closest('[hidden]'));
  if(!controls.length){e.preventDefault();return}
  const index=controls.indexOf(document.activeElement);
  if(e.shiftKey&&index<=0){e.preventDefault();controls.at(-1)?.focus()}
  else if(!e.shiftKey&&(index<0||index===controls.length-1)){e.preventDefault();controls[0]?.focus()}
 }
});
sync();
