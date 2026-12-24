import {catalog} from './public-catalog.mjs';
import {aiRoute,askRemote,createRemoteAIControl} from './client.mjs';
const COMMERCIAL_ORIGIN='https://fj-studio-commerce.jimyass.workers.dev';
const $=id=>document.getElementById(id);
const control=createRemoteAIControl({expectedOrigin:COMMERCIAL_ORIGIN});
control.element.hidden=true;$('ai-control').append(control.element);
let user=null,serial=0;
const items=catalog.map(e=>[e.category,e.title,e.path,e.keywords,e.help]);
const words=s=>new Set(s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[]);
const common=new Set(['how','to','the','can','i','my','of','a','an','what','and','with','do','would','for','it','is','want','make']);
const local=question=>{
 const q=[...words(question)].filter(w=>!common.has(w));
 return items.map(x=>({x,score:q.reduce((sum,w)=>sum+(words(x[1]).has(w)?8:words(x[3]).has(w)?3:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.x);
};
const element=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
function display(items,cloud){
 $('answer').replaceChildren();if(!items.length){$('answer').append(element('p','No match yet. Try a tool name or a short task description.'));return;}
 $('answer').append(element('p',cloud?'AI-assisted match · instructions from public FJ catalog':'Local catalog match'));
 for(const item of items){const article=document.createElement('article'),a=element('a','Open '+item[1]);a.href=new URL(item[2],'https://faissalness.github.io').href;article.append(element('h2',item[1]),element('p',item[4]),a);$('answer').append(article)}
}
async function ask(question){
 const run=++serial;
 if(!question.trim())return;
 const mode=document.querySelector('[name="mode"]:checked').value;
 if(mode==='general'){
   $('answer').replaceChildren();
   if(!control.enabled()){ $('answer').append(element('p','General AI needs verified sign-in and cloud AI consent. Site help works without either.'));return; }
   $('status').textContent='Checking free AI…';
   const result=await askRemote({question,mode:'general',consent:true,user,expectedOrigin:COMMERCIAL_ORIGIN});
   if(run!==serial)return;
   $('status').textContent=result?'General AI · '+(result.source==='openrouter'?'Nemotron':'Workers AI'):'AI unavailable or daily limit reached.';
   if(result?.answer){const article=document.createElement('article');article.append(element('p',result.answer));article.style.whiteSpace='pre-wrap';$('answer').append(article)}
   return;
 }
 const matching=local(question);display(matching,false);
 // Avoid sending questions about credentials, protected accounts, payments, or personal matters.
 if(!control.enabled()||/password|pin\b|credentials|private key|recovery phrase|credit card|bank account|medical history/i.test(question))return;
 $('status').textContent='Checking an AI-assisted match…';
 const choice=await aiRoute({question,consent:true,user,expectedOrigin:COMMERCIAL_ORIGIN,items});
 if(run!==serial)return;
 $('status').textContent=choice?'AI-assisted match complete.':'Cloud match unavailable; showing the local result.';
 if(choice)display([choice,...matching.filter(x=>x!==choice).slice(0,2)],true);
}
$('ask').addEventListener('submit',e=>{e.preventDefault();ask($('question').value)});
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{document.querySelector('[name=mode][value=site]').checked=true;$('question').value=b.dataset.question;ask(b.dataset.question)});
if(location.origin===COMMERCIAL_ORIGIN){
 try{
 const status=await fetch('/bot/status',{cache:'no-store',signal:AbortSignal.timeout(3500)}).then(r=>r.ok?r.json():null);
 if(status?.ready){
  const [a,b,c]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),import('/firebase-config.js')]);
  const app=a.getApps().length?a.getApp():a.initializeApp(c.firebaseConfig);
  b.onAuthStateChanged(b.getAuth(app),u=>{user=u;control.reset();control.element.hidden=!u?.emailVerified;$('status').textContent=u?.emailVerified?'Optional cloud AI is ready. Tick the checkbox to use it.':'Sign in and verify your email in FJ Studio to use optional AI; local search remains available.'});
 }else $('status').textContent='Cloud AI unavailable; local catalog search is available.';
 }catch{$('status').textContent='Cloud AI unavailable; local catalog search is available.'}
}
