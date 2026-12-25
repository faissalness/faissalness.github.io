import {categoryKeys,categoryLabels,languages,copy,rtlLangs,safeExternalUrl,prepareEntries,findEntries} from './directory-core.mjs';
const $=id=>document.getElementById(id);
const localTab=$('fj-tools-tab'),worldTab=$('world-tools-tab'),localPanel=$('fj-tools-panel'),worldPanel=$('world-tools-panel');
const search=$('dir-search'),category=$('dir-category'),kind=$('dir-kind'),lang=$('dir-language');
const results=$('dir-results'),counter=$('dir-count'),total=$('dir-total');
let entries=[],page=0,loaded=false,loading=null,lastLocalHash=location.hash==='#discover'?'#margin':(location.hash||'#margin'),resultCount=0;
const mobile=matchMedia('(max-width:720px)'),pageSize=()=>mobile.matches?6:12;
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function link(url,label,cls=''){
 const href=safeExternalUrl(url);if(!href)return null;
 const a=el('a',label,cls);a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;
}
function setOptions(select,options){const old=select.value;select.replaceChildren(...options.map(([value,label])=>{const option=el('option',label);option.value=value;return option}));if(options.some(o=>o[0]===old))select.value=old}
function interfaceLanguage(){return copy[lang.value]||copy.en}
function updateLabels(){
 const code=lang.value||'en',c=interfaceLanguage(),labels=categoryLabels[code]||categoryLabels.en;
 worldPanel.dir=rtlLangs.has(code)?'rtl':'ltr';
 // Most project text is the original metadata, not translated. Mark the UI language only on translated controls.
 const uiLang=copy[code]?code:'en';$('directory-filters').lang=uiLang;$('dir-heading').lang=uiLang;$('dir-sub').lang=uiLang;
 for(const [id,key] of [['dir-heading','heading'],['dir-sub','sub'],['dir-search-label','search'],['dir-category-label','category'],['dir-kind-label','type'],['dir-language-label','language'],['dir-prev','previous'],['dir-next','next']])$(id).textContent=c[key];
 setOptions(category,[['',c.all],...categoryKeys.map(k=>[k,labels[k]])]);
 setOptions(kind,[['',c.all],['web',c.web],['resource',c.resource],['directory',c.directory],['software',c.software]]);
}
function countText(n){try{return n.toLocaleString(lang.value||'en')}catch{return String(n)}}
function render(){
 if(!loaded)return;
 const c=interfaceLanguage(),labels=categoryLabels[lang.value]||categoryLabels.en;
 const matches=findEntries(entries,{query:search.value,category:category.value,kind:kind.value});resultCount=matches.length;
 const max=Math.max(0,Math.ceil(matches.length/pageSize())-1);page=Math.min(Math.max(0,page),max);
 counter.textContent=countText(matches.length)+' '+c.results;
 $('dir-page').textContent=countText(page+1)+' / '+countText(max+1);$('dir-prev').disabled=page===0;$('dir-next').disabled=page>=max;
 results.replaceChildren();
 if(!matches.length){results.append(el('p',c.empty,'dir-empty'));return}
 const batch=document.createDocumentFragment();
 for(const entry of matches.slice(page*pageSize(),(page+1)*pageSize())){
  const card=el('article','','dir-card');card.dataset.kind=entry.kind;card.dataset.id=entry.id;
  const meta=el('p',c[entry.kind]+' · '+labels[entry.categories[0]],'dir-card-type');meta.dir='auto';card.append(meta);
  const title=el('h3',entry.title);title.dir='auto';card.append(title);
  const description=el('p',entry.description||'', 'dir-description');description.dir='auto';card.append(description);
  const metaRow=el('div','','dir-links');
  const main=link(entry.url,c.open,'dir-open');if(main){main.setAttribute('aria-label',c.open+' '+entry.title+' (new tab)');metaRow.append(main)}
  const source=link(entry.source,entry.id.startsWith('self-')?c.source:c.provider);
  if(source&&safeExternalUrl(entry.source)!==safeExternalUrl(entry.url)){source.setAttribute('aria-label',(entry.id.startsWith('self-')?c.source:c.provider)+' '+entry.title+' (new tab)');metaRow.append(source)}
  if(Array.isArray(entry.licenses)&&entry.licenses.length){
   const text=el('span',entry.licenses.join(' · '),'dir-license');text.title=c.license;text.dir='auto';metaRow.append(text);
  }
  card.append(metaRow);batch.append(card);
 }
 results.append(batch);
}
async function localData(name){const r=await fetch(new URL(name,import.meta.url),{credentials:'same-origin',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Directory unavailable');const d=await r.json();if(d?.version!==1||!Array.isArray(d.entries))throw Error('Invalid directory');return d}
async function load(){
 if(loaded)return;
 if(loading)return loading;
 loading=(async()=>{
  total.textContent='Loading directory…';
  // Only FJ's same-origin static metadata is fetched, and only on opening this tab.
  const [web,self]=await Promise.allSettled([localData('./web-index.json'),localData('./selfhosted-index.json')]);
  const webEntries=web.status==='fulfilled'?web.value.entries:[],selfEntries=self.status==='fulfilled'?self.value.entries:[];
  entries=prepareEntries(webEntries,selfEntries);loaded=true;
  const selectedCount=entries.filter(x=>x.id.startsWith('web-')).length,sourceCount=entries.filter(x=>x.id.startsWith('self-')).length;
  total.textContent=countText(entries.length)+' indexed · '+countText(selectedCount)+' selected + '+countText(sourceCount)+' software';
  if(web.status!=='fulfilled'||self.status!=='fulfilled')total.textContent+=' · partial catalog';
  if(self.status==='fulfilled'){
   const d=self.value,notice=$('dir-attribution');notice.replaceChildren(document.createTextNode('Self-hosted metadata adapted from '));
   const a=link(d.source,'Awesome Selfhosted'),authors=link(d.authors,'contributors'),license=link(d.licenseUrl,'CC BY-SA 3.0');
   if(a)notice.append(a);notice.append(document.createTextNode(' ('),authors||document.createTextNode('contributors'),document.createTextNode('), '),license||document.createTextNode('CC BY-SA 3.0'),document.createTextNode(' · Snapshot '+d.snapshotDate+' · '+String(d.snapshot).slice(0,8)+'. '));
   for(const [href,label] of [['selfhosted-LICENSE.txt','Full license'],['selfhosted-index.json','Download metadata']]){const x=el('a',label);x.href=href;notice.append(x,document.createTextNode(' '))}
  }
  updateLabels();render();
 })().catch(()=>{total.textContent='Directory temporarily unavailable';loaded=true;render()});
 return loading;
}
function activate(world,{updateHash=false,focus=false}={}){
 if(world&&location.hash!=='#discover')lastLocalHash=location.hash||lastLocalHash;
 localTab.setAttribute('aria-selected',String(!world));worldTab.setAttribute('aria-selected',String(world));
 localTab.tabIndex=world?-1:0;worldTab.tabIndex=world?0:-1;localPanel.hidden=world;worldPanel.hidden=!world;
 if(updateHash)history.replaceState(null,'',world?'#discover':(lastLocalHash||'#margin'));
 if(world)load();
 if(focus)(world?worldTab:localTab).focus();
}
localTab.addEventListener('click',()=>activate(false,{updateHash:true}));
worldTab.addEventListener('click',()=>activate(true,{updateHash:true}));
for(const tab of [localTab,worldTab])tab.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();activate(e.key==='Home'?false:e.key==='End'?true:tab===localTab,{updateHash:true,focus:true})}});
window.addEventListener('hashchange',event=>{
 if(location.hash==='#discover'){try{const oldHash=new URL(event.oldURL).hash;if(oldHash&&oldHash!=='#discover')lastLocalHash=oldHash}catch{}}
 activate(location.hash==='#discover');
});
setOptions(lang,Object.entries(languages));
const requested=(navigator.language||'en').split('-')[0];
lang.value=Object.hasOwn(languages,requested)?requested:'en';updateLabels();
$('directory-filters').addEventListener('submit',e=>{e.preventDefault();page=0;render()});
search.addEventListener('input',()=>{page=0;render()});
category.addEventListener('change',()=>{page=0;render()});kind.addEventListener('change',()=>{page=0;render()});
lang.addEventListener('change',()=>{page=0;updateLabels();render()});
$('dir-clear').addEventListener('click',()=>{search.value='';category.value='';kind.value='';page=0;render();search.focus()});
function move(delta){const next=page+delta;if(next>=0&&next<Math.max(1,Math.ceil(resultCount/pageSize()))){page=next;render();counter.focus({preventScroll:true});counter.scrollIntoView({block:'start',behavior:'auto'})}}
$('dir-prev').addEventListener('click',()=>move(-1));$('dir-next').addEventListener('click',()=>move(1));
mobile.addEventListener?.('change',()=>{page=0;render()});
activate(location.hash==='#discover');
