import {directory,findGuide,routes,localChoice,canonicalProjectHref} from './guide/guide.mjs';
const icons={
 cup:'M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2',
 bot:'M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 3v-3a2 2 0 0 1-1-2V8a2 2 0 0 1 2-2ZM12 2v4M8 11v3m8-3v3',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h5',
 site:'M2 4h20v16H2zM2 9h20M9 9v11M5 6.5h1',
 circle:'M15 4a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M3 12a9 9 0 0 1 3-6m12 0a9 9 0 0 1 3 6m-7 9h-4',
 art:'M3 3h18v18H3zM3 17l6-6 4 4 4-4 4 4M13 7h.5',
 menu:'M3 6h18M3 12h18M3 18h18',
 close:'M5 5l14 14M19 5 5 19',
 account:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-6 16-6 16 0v2'
};
const $=id=>document.getElementById(id);
const node=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n};
function icon(name){const el=node('span');el.dataset.fjIcon=name;return el;}
function paint(el){const path=icons[el.dataset.fjIcon];if(path)el.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';}
const base=location.pathname.replace(/index\.html$/,'');
const active=directory.find(x=>x[2]===base)?.[2]||'';
const top=node('div',null,'fj-bar');
top.innerHTML='<div class="fj-row"><a class="fj-logo" aria-label="FJ home" href="/">FJ<span>.</span></a><div class="fj-products"><a href="/services/">Services</a><a href="https://fj-studio-commerce.jimyass.workers.dev/studio/">Studio</a><a href="/equb-08/">Equb</a><a href="/museum/">Museum</a></div><button class="fj-menu" data-fj-open="menu" aria-label="Products and services"><span data-fj-icon="menu"></span>Menu</button><button class="fj-bot" data-fj-open="bot"><span data-fj-icon="bot"></span>FJ Bot</button><a class="fj-account" href="/#account-access" aria-label="Account" title="Account"><span data-fj-icon="account"></span></a></div>';
top.setAttribute('role','navigation');top.setAttribute('aria-label','FJ products');
document.body.prepend(top);
for(const a of top.querySelectorAll('a[href]'))a.href=canonicalProjectHref(a.getAttribute('href'),location.origin);
document.body.classList.add('fj-unified');
for(const [path,cls] of Object.entries({'/guide/':'fj-directory','/services/':'fj-service','/toolbox/':'fj-files'}))if(base===path)document.body.classList.add(cls);
for(const a of top.querySelectorAll('a'))if(a.pathname===base&&!a.hash)a.setAttribute('aria-current','page');
const legacy=document.querySelector('body > .topbar');
if(legacy){legacy.classList.add('fj-account-tools');if($('owner-open'))$('owner-open').textContent='Review';}
const modal=node('dialog',null,'fj-modal');
modal.setAttribute('aria-labelledby','fj-panel-title');
modal.innerHTML='<div class="fj-modal-inner"><div class="fj-head"><h2 id="fj-panel-title">FJ Bot</h2><button id="fj-close" aria-label="Close"><span data-fj-icon="close"></span></button></div><p id="fj-intro"></p><form id="fj-ask"><input id="fj-query" autocomplete="off" maxlength="240" placeholder="Find a task" aria-label="Find a task"><button id="fj-go">Ask</button></form><div id="fj-chips"></div><div id="fj-answers" aria-live="polite"></div><div id="fj-foot"><label id="fj-enable" hidden><input id="fj-ai" type="checkbox"> Use on-device AI to match tasks</label><a href="https://fj-studio-commerce.jimyass.workers.dev/bot/">Full FJ Bot</a><a href="/guide/">Help directory</a><button id="fj-clear">Clear chat</button></div></div>';
document.body.append(modal);
for(const a of modal.querySelectorAll('a[href]'))a.href=canonicalProjectHref(a.getAttribute('href'),location.origin);
const supportURL='https://buymeacoffee.com/uniqueid'; // Only a verified public profile may be configured.
if(supportURL&&/^https:\/\/(?:www\.)?buymeacoffee\.com\/[a-z0-9_-]+\/?$/i.test(supportURL)){
 const support=node('a',null,'fj-support');
 support.append(icon('cup'),node('span','Buy Me a Coffee','fj-tip-text'));
 support.title='Buy Me a Coffee · Optional tip only. No purchase or service included.';
 support.setAttribute('aria-label',support.title);
 support.href=supportURL;support.rel='noopener noreferrer';top.querySelector('.fj-row').append(support);
}
document.querySelectorAll('[data-fj-icon]').forEach(paint);
if($('fj-rings')){
 for(let i=0;i<60;i++){
  const ring=document.createElementNS('http://www.w3.org/2000/svg','ellipse');
  const radii=[116+45*Math.sin(i*Math.PI/30),167+30*Math.cos(i*Math.PI/15)];
  for(const [key,v] of Object.entries({cx:250,cy:230,rx:radii[0],ry:radii[1],transform:'rotate('+i*3+' 250 230)'}))ring.setAttribute(key,v);
  $('fj-rings').append(ring);
 }
}
let items=directory,serviceList=[],mode='menu',group='Products',context=active,ticket=0;
const results=$('fj-answers'),q=$('fj-query'),chips=$('fj-chips');
const stored='fj.pins.1';let pins=[];
try{const prior=JSON.parse(localStorage.getItem(stored));if(Array.isArray(prior))pins=prior.filter(x=>typeof x==='string').slice(0,20);}catch{}
const link=item=>{const a=node('a',item[1]);a.href=canonicalProjectHref(item[2],location.origin);return a};
function pinboard(){
 if(!$('fj-pins'))return;
 const box=$('fj-pins').querySelector('div');box.replaceChildren();
 for(const path of pins){const item=items.find(it=>it[2]===path);if(item)box.append(link(item));}
 $('fj-pins').hidden=!box.childElementCount;
}
function row(item,detail=false){
 const box=node('div',null,'fj-hit'),a=link(item),star=node('button');
 function mark(){const on=pins.includes(item[2]);star.textContent=on?'★':'☆';star.setAttribute('aria-label',(on?'Unpin ':'Pin ')+item[1]);star.setAttribute('aria-pressed',String(on));}
 mark();star.onclick=()=>{pins=pins.includes(item[2])?pins.filter(x=>x!==item[2]):[item[2],...pins].slice(0,20);
  try{localStorage.setItem(stored,JSON.stringify(pins))}catch{$('fj-intro').textContent='Pins are available in this tab only.';}
  mark();pinboard();
 };
 if(detail)a.append(node('span',item[4]));
 box.append(a,star);return box;
}
const families={'Create':['Publish website','Custom website quote','Studio','Poster maker','Launch checklist'],'Community':['Equb','PIP + Notes','Notes','VIP','JimYass'],'Play':['Games','DJ 10','Walk 11','ThinkGame 13','Piano 16','TV 17','Bored'],'Learn & discover':['School 14','Help 18','Debate 12','Find playlist 14','Museum MEME','CoinToss','QR-tech','Meet me','To the gods'],'Shop':['Shop']};
function showMenu(){
 results.replaceChildren();chips.replaceChildren();
 const groups=['Products','Pinned',...new Set(serviceList.map(t=>t.category))];
 for(const name of groups){
  const b=node('button',name);b.setAttribute('aria-pressed',String(group===name&&!q.value));
  b.onclick=()=>{group=name;q.value='';showMenu()};chips.append(b);
 }
 if(q.value.trim()){
  const found=findGuide(q.value,items);
  for(const hit of found)results.append(row(hit.item));
 }else if(group==='Products'){
  for(const [title,names] of Object.entries({'Start here':['Services','FJ Bot','Account help'],...families})){
   results.append(node('h3',title));
   for(const name of names){const it=items.find(x=>x[1]===name);if(it)results.append(row(it));}
  }
 }else for(const it of items.filter(x=>group==='Pinned'?pins.includes(x[2]):x[0]===group))results.append(row(it));
 if(!results.childElementCount)results.append(node('p',group==='Pinned'?'Select a star beside a tool to pin it here.':'No match yet. Try “invoice”, “website” or “PDF”.'));
 results.scrollTop=0;
}
function suggest(){
 chips.replaceChildren();
 for(const term of [context?items.find(x=>x[2]===context)?.[1]:'Build a website','Make an invoice','Equb rotation','PDF tools'].filter(Boolean)){
  const b=node('button',term);b.onclick=()=>ask(term);chips.append(b);
 }
}
async function ask(value){
 const text=value.trim().slice(0,240);if(!text)return;
 const id=++ticket;q.value='';q.focus();
 const message=node('div',null,'fj-reply');message.append(node('p',text,'fj-user'));results.append(message);
 while(results.children.length>6)results.firstElementChild.remove();
 const matches=findGuide(text,items,context);
 let chosen=matches[0]?.item;
 if($('fj-ai').checked&&!$('fj-enable').hidden){
  const progress=node('p','Matching on this device…');message.append(progress);
  const ai=await localChoice(window.LanguageModel,text,items);progress.remove();if(id!==ticket)return;
  if(ai&&!/payment|equb|password|publish|private|membership/i.test(text))chosen=ai;
 }
 if(!chosen)message.append(node('p','I can find FJ tools and explain their steps. Try “price a menu”, “resize a photo” or “open a circle”.'));
 else{
  context=chosen[2];
  message.append(row(chosen,true));
  const alternatives=matches.filter(m=>m.item!==chosen).slice(0,2);
  if(alternatives.length){const more=node('div',null,'fj-related');for(const m of alternatives)more.append(link(m.item));message.append(more);}
 }
 results.scrollTop=results.scrollHeight;suggest();
}
function openPanel(next,initial=''){
 ticket++;mode=next;group='Products';context=active;q.value='';results.replaceChildren();
 const bot=mode==='bot';
 $('fj-panel-title').textContent=bot?'FJ Bot':'Products & services';
 $('fj-intro').textContent=bot?'Ask about FJ tools. For general questions, open the full FJ Bot.':'Find a tool. Star a favorite to pin it.';
 $('fj-go').textContent=bot?'Ask':'Open';$('fj-clear').hidden=!bot;$('fj-enable').hidden=true;
 if(!modal.open)modal.showModal();q.focus();
 if(bot){
  suggest();
  if(initial)ask(initial);
  if(window.LanguageModel?.availability){
   window.LanguageModel.availability({expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]}).then(state=>{$('fj-enable').hidden=state!=='available'||mode!=='bot'}).catch(()=>{});
  }
 }else showMenu();
}
$('fj-ask').onsubmit=e=>{e.preventDefault();if(mode==='bot')ask(q.value);else results.querySelector('a')?.click()};
q.oninput=()=>{if(mode==='menu')showMenu()};
$('fj-close').onclick=()=>modal.close();$('fj-clear').onclick=()=>openPanel('bot');
modal.onclose=()=>{ticket++;q.value='';results.replaceChildren();$('fj-ai').checked=false;};
modal.onclick=e=>{if(e.target===modal||e.target.closest('a'))modal.close()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-fj-open],[data-fj-ask]');if(b)openPanel(b.dataset.fjOpen||'bot',b.dataset.fjAsk)});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPanel('menu')}});
if($('fj-start'))$('fj-start').onsubmit=e=>{e.preventDefault();openPanel('bot',e.currentTarget.elements.task.value);e.currentTarget.reset()};
const flows={
 store:[['Cost a serving','food-cost'],['Set a selling price','target-margin'],['Create a menu or shop page','Studio'],['Prepare local business metadata','local-schema'],['Make a QR code for your link','Toolbox']],
 solo:[['Work out an hourly rate','hourly'],['Share a quote','quote'],['Build your service page','Studio'],['Draft an invoice','invoice'],['Review your cash runway','runway']],
 event:[['Schedule the event','date-add'],['Prepare an agenda','agenda'],['Design a poster','Poster maker'],['Publish details on your own site','Studio'],['Split shared costs','rent-split']]
};
function checklist(){
 if(!$('fj-steps'))return;
 const planned=flows[$('fj-project').value],box=$('fj-steps');box.replaceChildren();
 const update=()=>{$('fj-progress').textContent=box.querySelectorAll(':checked').length+' of '+planned.length+' complete'};
 for(const [task,target] of planned){
  const it=items.find(x=>x[1]===target||x[2]==='/services/#'+target);
  if(!it)continue;
  const el=node('div',null,'fj-step'),label=node('label'),check=node('input'),a=link(it);
  check.type='checkbox';check.onchange=update;label.append(check,node('span',task));
  el.append(label,a);box.append(el);
 }
 update();
 $('fj-copy-plan').onclick=()=>{
  const text=[...box.children].map(el=>(el.querySelector('input').checked?'[x] ':'[ ] ')+el.querySelector('label').textContent+' · '+el.querySelector('a').href).join('\n');
  const a=node('a');a.download='FJ-checklist.txt';a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 };
}
if($('fj-project'))$('fj-project').onchange=checklist;
function showChecklistHash(){if(['#fj-project','#fj-checklist','#fj-flow'].includes(location.hash)&&$('fj-checklist'))$('fj-checklist').open=true;}
showChecklistHash();addEventListener('hashchange',showChecklistHash);
pinboard();
Promise.all([import('./services/catalog.mjs'),import('./services/creative.mjs')]).then(([{tools},{creativeTools,toolboxTools}])=>{serviceList=[...tools,...creativeTools,...toolboxTools];items=routes(serviceList);pinboard();checklist();if(modal.open&&mode==='menu')showMenu()}).catch(()=>{if($('fj-steps'))$('fj-steps').textContent='Checklist unavailable. Open Services to try the tools.'});
