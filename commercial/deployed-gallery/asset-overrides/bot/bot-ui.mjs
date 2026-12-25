import {catalog} from './public-catalog.mjs';
import {aiRoute,askRemoteDetailed,createRemoteAIControl,questionIssue,deadline,HELP_TOPICS} from './client.mjs';

const COMMERCIAL_ORIGIN='https://fj-studio-commerce.jimyass.workers.dev';
const params=new URLSearchParams(location.search),slug=params.get('site');
const scoped=params.has('site');
let tenant=null;
if(scoped){
 try{
  if(location.origin!==COMMERCIAL_ORIGIN||params.getAll('site').length!==1||!/^(?:[a-z0-9][a-z0-9-]{1,39}|x_[a-f0-9]{32})$/.test(slug))throw Error();
  const response=await fetch('/bot/status?site='+slug,{credentials:'omit',cache:'no-store',signal:deadline(10000)});
  const data=await response.json();
  if(!response.ok||!data.site?.name||!Array.isArray(data.site.facts))throw Error();
  tenant=data.site;
  document.title=tenant.name+' · '+tenant.site;
  document.querySelector('#welcome h1').textContent=tenant.name;
  document.querySelector('#welcome h1').style.overflowWrap='anywhere';
  const examples=document.querySelector('#welcome .examples');examples.replaceChildren();for(const [title] of tenant.facts.slice(0,4)){const b=document.createElement('button');b.textContent=title;b.dataset.question=title;examples.append(b)}const ask=document.createElement('button');ask.textContent='Ask anything';ask.dataset.question='';ask.dataset.exampleMode='chat';examples.append(ask);
  document.querySelector('.orb').textContent=tenant.name.slice(0,2).toUpperCase();
  for(const a of document.querySelectorAll('.brand,.top-brand')){a.textContent=tenant.name;a.href='/bot/?site='+slug;a.title='Back to '+tenant.name;}
  document.querySelector('footer').firstChild.textContent=tenant.name+' can make mistakes. ';
  document.querySelector('#research-control').lastChild.textContent=' Public Wikipedia research (not this website)';
  if(tenant.independent){
   const note=document.createElement('p');
   note.textContent='Creator-shared snapshot · External site not verified or synced.';
   document.querySelector('#welcome h1').after(note);
  }
  document.querySelector('.history-heading').textContent='Chats in this tab';
  document.querySelector('.sidebar-bottom p').textContent='This site chat stays in this tab. Optional AI sends questions, recent context and selected public text to Cloudflare. Deep may use NVIDIA with separate consent. Avoid personal information.';
  const login=document.querySelector('footer a');
  login.href='/sign-in/?next='+encodeURIComponent('/bot/?site='+slug);
 }catch{
  document.body.replaceChildren(Object.assign(document.createElement('p'),{textContent:'This site assistant is unavailable.'}));
 }
}
if(!scoped||tenant){
const localSource=tenant?.independent?'Creator snapshot':tenant?'Public site':'Local FJ catalog';
const STORAGE='fj.bot.chats.v1';
const siteFetch=(url,options)=>fetch(tenant&&url===COMMERCIAL_ORIGIN+'/bot/ask'?url+'?site='+slug:url,options);
const items=tenant?tenant.facts.map(([title,text])=>['Site',title,'',title+' '+text,text]):catalog.map(e=>[e.category,e.title,e.path,e.keywords,e.help]);
const $=id=>document.getElementById(id);
const element=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,action,cls='')=>{const b=element('button',text,cls);b.type='button';b.onclick=action;return b};
const modes=['site','chat','general','help'];
const control=createRemoteAIControl({expectedOrigin:COMMERCIAL_ORIGIN});
if(tenant)control.element.querySelector('span').textContent='Allow Cloudflare AI to process questions, recent chat and public site excerpts. Avoid personal details.';
control.element.hidden=true;$('ai-control').append(control.element);
let user=null,authSeen=false,cloudReady=false,researchReady=false,helpReady=false,deepReady=false,deepModel=null,nemotronConfigured=false,deepUnits=2,userDailyUnits=8,activeRun=null,openMenu=null;
const uuid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const fresh=()=>({id:uuid(),title:'New chat',mode:'site',updated:Date.now(),messages:[]});
function safeURL(value){
 if(typeof value!=='string'||!value.trim())return null;
 try{const u=new URL(value,COMMERCIAL_ORIGIN);if(u.origin==='https://faissalness.github.io')u.host=new URL(COMMERCIAL_ORIGIN).host;return ['https://faissalness.github.io',COMMERCIAL_ORIGIN,'https://en.wikipedia.org'].includes(u.origin)&&!u.username&&!u.password?u.href:null}catch{return null}
}
function normalizeMessage(m){
 if(!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string')return null;
 return {role:m.role,content:m.content.slice(0,20000),mode:modes.includes(m.mode)?m.mode:'site',helpTopic:HELP_TOPICS.has(m.helpTopic)?m.helpTopic:'todo',source:['local','workers-ai','openrouter'].includes(m.source)?m.source:null,error:!!m.error,research:!!m.research,deep:!!m.deep,model:typeof m.model==='string'&&/^[a-zA-Z0-9_/.@:-]{1,120}$/.test(m.model)?m.model:null,links:Array.isArray(m.links)?m.links.filter(x=>typeof x?.title==='string'&&safeURL(x?.url)).slice(0,8).map(x=>({title:x.title.slice(0,180),url:safeURL(x.url)})):[]};
}
function load(){
 if(tenant)return null;
 try{const x=JSON.parse(localStorage.getItem(STORAGE)||'null');
 if(!Array.isArray(x?.chats))return null;
 const chats=x.chats.filter(c=>typeof c?.id==='string'&&typeof c.title==='string'&&Array.isArray(c.messages)).slice(0,24).map(c=>({id:c.id,title:c.title.slice(0,70),mode:modes.includes(c.mode)?c.mode:'site',updated:Number(c.updated)||Date.now(),messages:c.messages.map(normalizeMessage).filter(Boolean).slice(-60)}));
 return chats.length?{chats,current:chats.some(c=>c.id===x.current)?x.current:chats[0].id}:null;
 }catch{return null}
}
let saved=load(),chats=saved?.chats||[fresh()],current=saved?.current||chats[0].id;
const active=()=>chats.find(c=>c.id===current);
function persist(){
 if(tenant)return;
 try{
  const packed={chats:[...chats].sort((a,b)=>b.updated-a.updated).slice(0,24).map(c=>({...c,messages:c.messages.slice(-60)})),current};
  // Keep the active chat. Prune oldest stored conversations if the browser quota is approached.
  while(JSON.stringify(packed).length>1400000&&packed.chats.length>1){let i=packed.chats.findLastIndex(c=>c.id!==current);if(i<0)break;packed.chats.splice(i,1)}
  localStorage.setItem(STORAGE,JSON.stringify(packed));
 }catch{$('status').textContent='Browser storage is unavailable. Export this conversation before closing.'}
}
const status=s=>{$('status').textContent=s};
const words=s=>new Set(s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[]);
const common=new Set(['how','to','the','can','i','my','of','a','an','what','and','with','do','would','for','it','is','want','make']);
const local=question=>{
 const q=[...words(question)].filter(w=>!common.has(w));
 return items.map(x=>({x,score:q.reduce((sum,w)=>sum+(words(x[1]).has(w)?8:words(x[3]).has(w)?3:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.x)
};
function localMessage(matches,source='local'){
 if(tenant)return {role:'assistant',mode:'site',source:'local',content:matches.length?matches.map(m=>m[1]+' · '+m[4]).join('\n\n'):'No matching section. Try a service, hours or contact.'};
 return {role:'assistant',content:matches.length?matches.map(m=>'**'+m[1]+'**\n'+m[4]).join('\n\n'):'No match yet. Try a tool name or a short task description.',mode:'site',source,links:matches.map(m=>({title:'Open '+m[1],url:safeURL(m[2])})).filter(x=>x.url)};
}
// Render only known, harmless formatting. Model-supplied HTML and links stay plain text.
function inline(parent,text){
 const re=/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
 let at=0;
 for(const match of text.matchAll(re)){
  parent.append(document.createTextNode(text.slice(at,match.index)));
  const t=match[0];parent.append(element(t.startsWith('`')?'code':t.startsWith('**')?'strong':'em',t.slice(t.startsWith('**')?2:1,t.endsWith('**')?-2:-1)));at=match.index+t.length
 }
 parent.append(document.createTextNode(text.slice(at)));
}
function format(parent,text){
 let list=null,p=null,code=null;
 for(const line of text.split('\n')){
  if(line.trimStart().startsWith('```')){
   if(code){code=null}else{const pre=element('pre');code=element('code');pre.append(code);parent.append(pre)}list=p=null;continue
  }
  if(code){code.textContent+=(code.textContent?'\n':'')+line;continue}
  const heading=line.match(/^#{1,4}\s+(.+)/),item=line.match(/^\s*([-*]|\d+\.)\s+(.+)/);
  if(!line.trim()){list=p=null;continue}
  if(heading){const h=element(line.startsWith('###')?'h3':'h2');inline(h,heading[1]);parent.append(h);list=p=null;continue}
  if(item){const type=/^\d/.test(item[1])?'OL':'UL';if(list?.tagName!==type){list=element(type.toLowerCase());parent.append(list)}const li=element('li');inline(li,item[2]);list.append(li);p=null;continue}
  list=null;if(!p){p=element('p');parent.append(p)}else p.append(element('br'));inline(p,line)
 }
}
function modelName(id){if(id==='@cf/openai/gpt-oss-120b')return 'GPT-OSS 120B';if(id==='nvidia/nemotron-3-ultra-550b-a55b:free')return 'Nemotron 3 Ultra';if(id==='@cf/google/gemma-4-26b-a4b-it')return 'Gemma 4';return typeof id==='string'&&/^[a-zA-Z0-9_/.@:-]{1,120}$/.test(id)?id:''}
function sourceName(m){const model=modelName(m.model);const provider=m.source==='workers-ai'?'Workers AI':m.source==='openrouter'?'OpenRouter':m.source==='local'?(localSource):m.error?'Not sent':'';return provider+(model?' · '+model:'')+(m.deep&&model?' · Deep':'')}
function bottom(){const el=$('scroll');el.scrollTop=el.scrollHeight}
function renderThread(scroll=true){
 const c=active(),root=$('answer');root.replaceChildren();$('welcome').hidden=!!c.messages.length||!!activeRun;
 $('chat-title').textContent=c.title;$('export').disabled=!c.messages.length;
 c.messages.forEach((m,i)=>{
  const box=element('article','','message '+m.role+(m.error?' error':''));
  const content=element('div','','content');
  if(m.role==='assistant')format(content,m.content);else content.textContent=m.content;
  box.append(content);
  if(m.links?.length){const links=element('div','','result-links');for(const l of m.links){const url=safeURL(l.url);if(!url)continue;const a=element('a',l.title);a.href=url;a.rel='noopener noreferrer';links.append(a)}box.append(links)}
  if(m.role==='assistant'){
   const tools=element('div','','message-tools');
   if(sourceName(m))tools.append(element('span',sourceName(m)));
   tools.append(btn('Copy',async()=>{try{await navigator.clipboard.writeText(m.content);status('Copied.')}catch{status('Clipboard unavailable. Export the chat instead.')}}));
   if(i===c.messages.length-1&&c.messages[i-1]?.role==='user'&&!activeRun)tools.append(btn('Retry',()=>retry()));
   box.append(tools)
  }
  root.append(box)
 });
 if(activeRun?.chatId===current){const pending=element('article','','message assistant');pending.append(element('p','Thinking…','content'));root.append(pending)}
 if(scroll)requestAnimationFrame(bottom)
}
function renderHistory(){
 const list=$('conversations');list.replaceChildren();
 for(const c of [...chats].sort((a,b)=>b.updated-a.updated)){
  const row=element('div','','chat-row'+(c.id===current?' current':'')+(openMenu===c.id?' open':''));
  const title=btn(c.title,()=>switchChat(c.id));title.title=c.title;if(c.id===current)title.setAttribute('aria-current','true');
  const more=btn('⋯',()=>{openMenu=openMenu===c.id?null:c.id;renderHistory()},'more');more.setAttribute('aria-label','Actions for '+c.title);more.setAttribute('aria-expanded',String(openMenu===c.id));row.append(title,more);
  if(openMenu===c.id){
   const actions=element('div','','chat-actions');actions.append(btn('Rename',()=>rename(c,actions)),btn('Export',()=>exportChat(c)),btn('Delete',()=>confirmDelete(c,actions)));row.append(actions)
  }
  list.append(row)
 }
}
function rename(c,actions){
 actions.replaceChildren();const field=element('input');field.value=c.title;field.maxLength=70;field.setAttribute('aria-label','Chat name');
 const finish=()=>{if(!field.value.trim())return;c.title=field.value.trim();openMenu=null;persist();renderHistory();renderThread(false)};
 actions.append(field,btn('Save',finish),btn('Cancel',()=>{openMenu=null;renderHistory()}));field.onkeydown=e=>{if(e.key==='Enter')finish();else if(e.key==='Escape'){openMenu=null;renderHistory()}};field.focus();field.select()
}
function confirmDelete(c,actions){
 actions.replaceChildren(element('p','Delete this chat from this browser?'),btn('Delete chat',()=>{
  if(current===c.id)cancelRun(false);chats=chats.filter(x=>x!==c);if(!chats.length)chats=[fresh()];if(current===c.id){current=chats[0].id;syncMode();$('question').value=''}
  openMenu=null;persist();renderHistory();renderThread();status('Chat deleted.')
 }),btn('Cancel',()=>{openMenu=null;renderHistory()}))
}
function exportChat(c){
 const plain='# '+c.title+'\n\n'+c.messages.map(m=>'## '+(m.role==='user'?'You':tenant?.name||'FJ')+'\n'+m.content+(m.links?.length?'\n\n'+m.links.map(x=>x.title+': '+x.url).join('\n'):'')).join('\n\n');
 const blob=new Blob([plain],{type:'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download='fj-chat-'+c.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,40)+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Chat exported.')
}
function sidebar(show){$('sidebar').classList.toggle('open',show);$('show-history').setAttribute('aria-expanded',String(show));if(show)$('close-history').focus()}
function switchChat(id){if(id===current){sidebar(false);return}cancelRun(false);$('nemotron').checked=false;current=id;openMenu=null;$('question').value='';syncMode();persist();renderHistory();renderThread();sidebar(false);status('Conversation ready.')}
function newChat(){
 cancelRun(false);$('nemotron').checked=false;const c=fresh();chats=[c,...chats].slice(0,24);current=c.id;openMenu=null;$('question').value='';syncMode();persist();renderHistory();renderThread();sidebar(false);$('question').focus();status('New chat ready.')
}
function selectedMode(){return document.querySelector('[name="mode"]:checked').value}
function updateControls(){
 const mode=selectedMode();
 $('help-control').hidden=mode!=='help';
 $('research-control').hidden=!(mode==='chat'&&researchReady&&user?.emailVerified);
 if($('research-control').hidden)$('research').checked=false;
 $('deep-control').hidden=!(mode==='chat'&&deepReady&&user?.emailVerified);
 if($('deep-control').hidden)$('deep').checked=false;
 $('nemotron-control').hidden=!(mode==='chat'&&deepReady&&nemotronConfigured&&user?.emailVerified&&$('deep').checked);
 if($('nemotron-control').hidden)$('nemotron').checked=false;
 $('deep-label').textContent='Deep reasoning'+(modelName(deepModel)?' · '+modelName(deepModel):'')+' · '+deepUnits+' free quota units (of '+userDailyUnits+'/day). 1,200-byte question and shorter context.';
 $('question').placeholder=mode==='site'?'Find an FJ tool…':mode==='chat'?'Message FJ…':mode==='help'?'Describe what you need help with…':'Ask a general question…';
 $('welcome-text').textContent=mode==='site'?'Find the right tool, or switch to Chat and ask anything.':mode==='chat'?'Ask follow-up questions in one conversation.':mode==='help'?'Choose a practical Help task.':'Ask a standalone question with free cloud AI.';
 if(tenant){
  $('question').placeholder=mode==='site'?(tenant.independent?'Search shared details…':'Search this page…'):'Ask '+tenant.name+'…';
  if(mode==='site')$('welcome-text').textContent='Search '+tenant.site+' or choose Chat.';
 }
 $('question').maxLength=mode==='chat'?($('deep').checked?1200:2000):mode==='help'?2000:480
}
function syncMode(){
 const c=active();document.querySelector('[name="mode"][value="'+c.mode+'"]').checked=true;updateControls()
}
function setMode(mode){document.querySelector('[name="mode"][value="'+mode+'"]').checked=true;active().mode=mode;persist();updateControls()}
function setBusy(on){$('ask').querySelector('[type=submit]').disabled=on;$('stop').hidden=!on}
function cancelRun(announce=true){
 const run=activeRun;if(!run)return;activeRun=null;run.abort.abort();setBusy(false);if(announce){status('Response stopped.');renderThread()}
}
function add(c,m){
 c.messages.push(normalizeMessage(m));c.messages=c.messages.slice(-60);c.updated=Date.now();persist();renderHistory();if(c.id===current)renderThread()
}
function retry(){
 if(activeRun)return;
 const c=active(),last=c.messages.at(-1),q=c.messages.at(-2);
 if(last?.role!=='assistant'||q?.role!=='user')return;
 c.messages.pop();$('nemotron').checked=false;setMode(q.mode);if(q.mode==='help')$('help-topic').value=q.helpTopic||'todo';if(q.mode==='chat'&&researchReady&&user?.emailVerified)$('research').checked=q.research;if(q.mode==='chat'&&deepReady&&user?.emailVerified)$('deep').checked=q.deep;updateControls();persist();execute(c,q,true)
}
function send(question){
 if(activeRun||!question.trim())return;
 const c=active(),mode=selectedMode(),q={role:'user',content:question.trim(),mode,helpTopic:$('help-topic').value,research:mode==='chat'&&!$('research-control').hidden&&$('research').checked,deep:mode==='chat'&&!$('deep-control').hidden&&$('deep').checked,nemotronConsent:mode==='chat'&&!$('nemotron-control').hidden&&$('nemotron').checked};
 $('nemotron').checked=false;
 if(!c.messages.length&&c.title==='New chat')c.title=q.content.replace(/\s+/g,' ').slice(0,54);
 const last=c.messages.at(-1),previous=c.messages.at(-2);
 if(last?.error&&previous?.role==='user'&&previous.content===q.content&&previous.mode===mode)c.messages.splice(-2);
 $('question').value='';$('question').style.height='';c.mode=mode;add(c,q);execute(c,q)
}
async function execute(c,q,retried=false){
 const mode=q.mode,question=q.content;
 if(mode==='site'){
  const matching=local(question),localResult=localMessage(matching);add(c,localResult);status(localSource);
  if(tenant)return;
  if(!control.enabled()||questionIssue(question,'site'))return;
  const run={chatId:c.id,abort:new AbortController()};activeRun=run;setBusy(true);status('Checking an AI-assisted match…');
  const chosen=await aiRoute({question,consent:true,user,expectedOrigin:COMMERCIAL_ORIGIN,items,signal:run.abort.signal});
  if(activeRun!==run)return;activeRun=null;setBusy(false);
  if(chosen){c.messages[c.messages.length-1]=normalizeMessage(localMessage([chosen,...matching.filter(x=>x!==chosen).slice(0,2)],'local'));persist();renderThread();status('AI-assisted catalog match.')}
  else{renderThread(false);status('Cloud match unavailable; local result shown.')}
  return
 }
 const issue=mode==='help'&&!helpReady?'Cloud Help unavailable. Try Site help or Chat.':questionIssue(question,mode,q.deep);
 if(issue||!control.enabled()){
  $('question').value=question;
  const msg=issue||'Cloud AI needs verified sign-in and consent. Site help works without either.';
  add(c,{role:'assistant',mode,content:msg,error:true});status(msg);return
 }
 // Context is restricted to successful earlier cloud exchanges, never local searches or errors.
 const history=[];if(mode==='chat'&&!(tenant&&q.research)){
  const prior=c.messages.slice(0,-1);
  for(let i=0;i<prior.length-1;i++){
   const a=prior[i],b=prior[i+1];
   if(a.role==='user'&&['chat','general'].includes(a.mode)&&b.role==='assistant'&&!b.error&&['openrouter','workers-ai'].includes(b.source)){
    history.push({role:'user',content:a.content},{role:'assistant',content:b.content});i++
   }
  }
 }
 const run={chatId:c.id,abort:new AbortController()};activeRun=run;setBusy(true);renderThread();status(q.deep?(q.nemotronConsent?'Deep reasoning · may take longer…':'Deep reasoning…'):q.research?'Researching Wikipedia…':'Checking free AI…');
 const response=await askRemoteDetailed({fetcher:siteFetch,question,mode,topic:mode==='help'?q.helpTopic:'',history,consent:true,research:q.research,deep:q.deep,nemotronConsent:q.nemotronConsent===true,user,expectedOrigin:COMMERCIAL_ORIGIN,signal:run.abort.signal});
 if(activeRun!==run)return;activeRun=null;setBusy(false);
 if(response.ok){const r=response.result,links=Array.isArray(r.sources)?r.sources.map(s=>({title:s.title,url:safeURL(s.url)})).filter(s=>s.url&&typeof s.title==='string'):[];add(c,{role:'assistant',mode,content:r.answer,source:r.source,model:r.model,deep:r.deep===true,links});status('Response ready · '+sourceName(r))}
 else{add(c,{role:'assistant',mode,content:response.error,error:true});status(response.error)}
}
$('ask').addEventListener('submit',e=>{e.preventDefault();send($('question').value)});
$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('ask').requestSubmit()}});
$('question').addEventListener('input',()=>{const t=$('question');t.style.height='auto';t.style.height=Math.min(150,t.scrollHeight)+'px'});
document.querySelectorAll('[name="mode"]').forEach(r=>r.onchange=()=>{active().mode=selectedMode();persist();updateControls()});
$('deep').onchange=()=>{if($('deep').checked)$('research').checked=false;updateControls()};
$('research').onchange=()=>{if($('research').checked)$('deep').checked=false;updateControls()};
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{setMode(b.dataset.exampleMode||'site');$('question').value=b.dataset.question;if(b.dataset.exampleMode)$('question').focus();else send(b.dataset.question)});
$('new-chat').onclick=$('new-mobile').onclick=newChat;$('export').onclick=()=>exportChat(active());
$('show-history').onclick=()=>sidebar(true);$('close-history').onclick=()=>sidebar(false);$('stop').onclick=()=>cancelRun(true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')sidebar(false)});
syncMode();renderHistory();renderThread(false);
if(location.origin===COMMERCIAL_ORIGIN){
 try{
 const info=await fetch('/bot/status',{cache:'no-store',signal:deadline(3500)}).then(r=>r.ok?r.json():null);
 cloudReady=!!info?.ready;helpReady=cloudReady&&info?.help===true;researchReady=cloudReady&&(info?.research===true||info?.features?.research===true);deepReady=cloudReady&&info?.deep===true;deepModel=info?.deepModel;nemotronConfigured=info?.deepOpenRouterConfigured===true;deepUnits=Number.isInteger(info?.deepQuotaUnits)?info.deepQuotaUnits:2;userDailyUnits=Number.isInteger(info?.userDailyLimit)?info.userDailyLimit:8;
 if(cloudReady){
  const [a,b,c]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),import('/firebase-config.js')]);
  const app=a.getApps().length?a.getApp():a.initializeApp(c.firebaseConfig);
  b.onAuthStateChanged(b.getAuth(app),u=>{if(authSeen&&user?.uid!==u?.uid){
   cancelRun(false);
   if(tenant){chats=[fresh()];current=chats[0].id;$('question').value='';syncMode();renderHistory()}
  }authSeen=true;user=u;control.reset();$('nemotron').checked=false;$('deep').checked=false;$('research').checked=false;control.element.hidden=!u?.emailVerified;updateControls();status(u?.emailVerified?'Cloud AI ready. Consent to send questions.':'Sign in and verify your email in FJ Studio for optional AI.');renderThread(false)});
 }else status('Cloud AI unavailable; local site help is available.')
 }catch{status('Cloud AI unavailable; local site help is available.')}
}
}
