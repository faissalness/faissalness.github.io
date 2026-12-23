'use strict';
(() => {
  const cards=[...document.querySelectorAll('.exhibit')], byId=id=>document.getElementById(id);
  const tabs=[byId('gallery-tab'),byId('archive-tab')],panels=[byId('licensed'),byId('exhibition')];
  function view(index,focus=false){tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=index===i?0:-1;panels[i].hidden=index!==i});if(focus)tabs[index].focus({preventScroll:true});}
  function fromHash(scroll=false){const id=location.hash.slice(1),target=id&&byId(id);if(!target)return;const index=panels[1].contains(target)?1:panels[0].contains(target)?0:null;if(index!==null){view(index);if(scroll)requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}}
  tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>{view(index);history.replaceState(null,'',index?'#exhibition':'#licensed');});tab.addEventListener('keydown',e=>{let next=index;if(e.key==='ArrowRight'||e.key==='ArrowLeft')next=1-index;else if(e.key==='Home')next=0;else if(e.key==='End')next=1;else return;e.preventDefault();view(next,true);history.replaceState(null,'',next?'#exhibition':'#licensed');});});
  addEventListener('hashchange',()=>fromHash(true));fromHash(true);
  const query=byId('query'), decade=byId('decade'), theme=byId('theme'), savedOnly=byId('savedOnly'), count=byId('count');
  const key='fj.museum.saved.v1', known=new Set(cards.map(card=>card.id));let saved=new Set();
  try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))saved=new Set(data.filter(id=>known.has(id)));}catch{}
  const searchable=cards.map(card=>({card, text:card.textContent.toLocaleLowerCase()}));
  function refresh(){let n=0;const words=query.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);for(const {card,text} of searchable){const match=words.every(word=>text.includes(word))&&(!decade.value||card.dataset.decade===decade.value)&&(!theme.value||card.dataset.theme===theme.value)&&(!savedOnly.checked||saved.has(card.id));card.hidden=!match;if(match)n++;}count.textContent=n+' of '+cards.length+' · '+saved.size+' saved';byId('empty').hidden=n!==0;}
  function paint(card){const b=card.querySelector('.save'),has=saved.has(card.id),title=card.querySelector('h3').textContent;b.setAttribute('aria-pressed',String(has));b.setAttribute('aria-label',(has?'Remove saved exhibit: ':'Save exhibit: ')+title);b.textContent=has?'★':'☆';}
  for(const card of cards){const b=card.querySelector('.save');paint(card);b.hidden=false;b.addEventListener('click',()=>{if(saved.has(card.id))saved.delete(card.id);else saved.add(card.id);try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}paint(card);refresh();});}
  byId('filters').hidden=false;byId('surprise').hidden=false;query.addEventListener('input',refresh);for(const el of [decade,theme,savedOnly])el.addEventListener('change',refresh);
  function reset(){query.value='';decade.value='';theme.value='';savedOnly.checked=false;refresh();}
  byId('reset').addEventListener('click',reset);
  byId('surprise').addEventListener('click',()=>{let visible=cards.filter(c=>!c.hidden);if(!visible.length){reset();visible=cards;}const card=visible[Math.floor(Math.random()*visible.length)];card.querySelector('details').open=true;card.setAttribute('tabindex','-1');card.focus({preventScroll:true});card.scrollIntoView({block:'start'});history.replaceState(null,'','#'+card.id);});
  refresh();
})();

// Randomize three distinct rental slots among non-adjacent internal gallery gaps, keeping exhibit order stable.
(()=>{const grid=document.getElementById('mixed-gallery');if(!grid)return;const art=[...grid.querySelectorAll('.licensed-card,.original-card')],rent=[...grid.querySelectorAll('.rent-frame')];if(art.length<4||rent.length!==3)return;const gaps=Array.from({length:art.length-1},(_,i)=>i+1);for(let i=gaps.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[gaps[i],gaps[j]]=[gaps[j],gaps[i]]}const selected=new Map(gaps.slice(0,3).sort((a,b)=>a-b).map((gap,i)=>[gap,rent[i]]));const nodes=[];for(let i=0;i<art.length;i++){if(selected.has(i))nodes.push(selected.get(i));nodes.push(art[i]);}grid.replaceChildren(...nodes)})();
