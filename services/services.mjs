import {tools as originals,categories as originalCategories,runTool} from './catalog.mjs';
import {creativeTools,toolboxTools,creativeCategories,mountCreative} from './creative.mjs';
const directoryHash=location.hash==='#discover';
const tools=[...originals,...toolboxTools,...creativeTools],categories=[...new Set([...creativeCategories,...originalCategories,...toolboxTools.map(t=>t.category)])];
const $=id=>document.getElementById(id);
let category='',active=tools[0],last='',fieldControls=[],dispose=null;
function button(text){const b=document.createElement('button');b.type='button';b.textContent=text;return b}
function status(s,error=false){$('status').textContent=s;$('status').classList.toggle('error',error)}
function focusTool(t){select(t);if(window.innerWidth<=720){if($('browse'))$('browse').open=false;$('workspace').scrollIntoView({block:'start'});$('title').setAttribute('tabindex','-1');$('title').focus({preventScroll:true})}}
function filter(){let words=$('search').value.toLowerCase().trim().split(/\s+/).filter(Boolean);let filtered=tools.filter(t=>(!category||t.category===category)&&words.every(w=>(t.title+' '+t.desc+' '+t.category).toLowerCase().includes(w)));$('count').textContent=filtered.length+' of '+tools.length+' tools';$('tools').replaceChildren();for(const t of filtered){let b=button(t.title);const strong=document.createElement('strong');strong.textContent=t.title;const s=document.createElement('small');s.textContent=t.category;b.replaceChildren(strong,s);b.className='tool';b.dataset.id=t.id;b.setAttribute('aria-pressed',String(t.id===active.id));b.addEventListener('click',()=>focusTool(t));$('tools').append(b)}if(!filtered.length){const p=document.createElement('p');p.textContent='Try a different search or category.';$('tools').append(p)}}
function choices(){for(const c of ['',...categories]){const b=button(c||'All tools');b.setAttribute('aria-pressed',String(category===c));b.addEventListener('click',()=>{category=c;for(const x of $('categories').children)x.setAttribute('aria-pressed',String(x.textContent===(c||'All tools')));filter()});$('categories').append(b)}}
function select(t){if(dispose){dispose();dispose=null}active=t;last='';status('');$('result').hidden=true;$('category').textContent=t.category.toUpperCase();$('title').textContent=t.title;$('desc').textContent=t.desc;$('fields').replaceChildren();fieldControls=[];
const workspace=$('creative-workspace');
$('form').hidden=!!(t.creative||t.toolbox);if(workspace){workspace.hidden=!(t.creative||t.toolbox);workspace.replaceChildren();}
if(t.creative&&workspace){dispose=mountCreative(t,workspace,status);history.replaceState(null,'','#'+t.id);filter();return}
if(t.toolbox&&workspace){const frame=document.createElement('iframe');frame.title=t.title;frame.className='toolbox-frame';frame.src='/toolbox/?embed=1#'+t.mode;frame.setAttribute('loading','eager');workspace.append(frame);const receive=e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='fj-toolbox-height'){frame.style.height=Math.max(300,Math.min(1600,Number(e.data.height)||420))+'px'}};window.addEventListener('message',receive);dispose=()=>{window.removeEventListener('message',receive);workspace.replaceChildren()};history.replaceState(null,'','#'+t.id);filter();return}
for(const spec of t.fields){const l=document.createElement('label');l.textContent=spec.label;const el=document.createElement(spec.type==='textarea'?'textarea':'input');if(spec.type==='textarea'){l.className='wide';el.rows=4;el.maxLength=1e6}else{el.type=spec.type;if(spec.type==='number'){el.step='any';el.min=-1e12;el.max=1e12;el.required=true}else el.maxLength=1e6}el.value=spec.value;l.append(el);$('fields').append(l);fieldControls.push(el)}history.replaceState(null,'','#'+t.id);filter()}
$('form').addEventListener('submit',e=>{e.preventDefault();try{last=runTool(active.id,fieldControls.map(el=>el.value));$('output').textContent=last;$('result').hidden=false;status('Result ready.')}catch(err){last='';$('result').hidden=true;status(err.message||'Unable to process input.',true)}});
$('example').addEventListener('click',()=>select(active));
$('search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const first=$('tools').querySelector('.tool');const t=tools.find(x=>x.id===first?.dataset.id);if(t){focusTool(t);if(window.innerWidth>720){$('title').setAttribute('tabindex','-1');$('title').focus({preventScroll:true})}}}});
$('search').addEventListener('input',()=>{if($('browse'))$('browse').open=true;filter()});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(last);status('Copied.')}catch{status('Select and copy the result manually.',true)}});
$('download').addEventListener('click',()=>{const mime={json:'application/json',csv:'text/csv',md:'text/markdown',txt:'text/plain'}[active.ext]||'text/plain';const u=URL.createObjectURL(new Blob([last],{type:mime+';charset=utf-8'}));let a=document.createElement('a');a.href=u;a.download='fj-'+active.id+'.'+active.ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});
$('print').addEventListener('click',()=>window.print());$('tool-count').textContent=tools.length+' tools';choices();select(tools.find(t=>t.id===location.hash.slice(1))||tools[0]);if(directoryHash)history.replaceState(null,'','#discover');

// Follow direct service links, including same-page selections from the shared menu.
window.addEventListener?.("hashchange",()=>{
 const next=tools.find(t=>t.id===location.hash.slice(1));
 if(!next)return;
 $("search").value="";
 category="";
 for(const b of $("categories").children)b.setAttribute("aria-pressed",String(b.textContent==="All tools"));
 select(next);
 $("workspace").scrollIntoView({block:"start"});
});
if($('browse')&&window.innerWidth<=720)$('browse').open=false;
export {tools as allTools,categories as allCategories};
