const ORIGIN='https://fj-studio-commerce.jimyass.workers.dev';
const $=id=>document.getElementById(id);
let identity=null,terms=null,scope='mine',busy=false;
const status=s=>$('status').textContent=s;
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
function estimate(){const n=Number($('pages').value);$('estimate').textContent=Number.isInteger(n)&&n>=1&&n<=100?new Intl.NumberFormat('sv-SE').format(n*750)+' SEK design estimate':'Select 1–100 pages.'}
$('pages').addEventListener('input',estimate);
function updateContact(){const allowed=$('allow-contact').checked;$('contact').disabled=!allowed;$('contact').required=allowed;$('contact').hidden=!allowed;$('contact-label').hidden=!allowed;if(!allowed)$('contact').value=''}$('allow-contact').addEventListener('change',updateContact);
function update(){const valid=!!identity?.emailVerified&&!!terms?.ready;$('fields').disabled=!valid||busy;$('refresh').disabled=!valid;$('sign-in').hidden=valid||!terms?.ready}
async function request(path,options={}){
 if(!identity?.emailVerified)throw Error('Verified account required.');
 const current=identity,token=await current.getIdToken();if(identity!==current)throw Error("Sign-in changed.");
 const response=await fetch(ORIGIN+path,{...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
 const body=await response.json().catch(()=>({}));
 if(identity!==current)throw Error("Sign-in changed.");
 if(!response.ok)throw Error(body.error||'Private service unavailable.');
 return body;
}
async function load(){
 if(!identity?.emailVerified||!terms?.ready)return;
 try{
  const result=await request('/custom-sites/requests'+(scope==='owner'?'?scope=owner':''));
  $('owner-dashboard').hidden=!result.owner;$('owner-dashboard').textContent=scope==='owner'?'My requests':'Owner dashboard';
  $('request-list-title').textContent=scope==='owner'?'Owner dashboard — private requests':'My requests';
  const list=$('requests');list.replaceChildren();
  if(!result.requests.length)list.append(el('p','No requests yet.'));
  for(const item of result.requests){
   const article=document.createElement('article');
   article.append(el('h3',item.businessName),el('p',item.status+' · '+item.pages+' pages · '+item.estimateSEK+' SEK estimate'),el('p','Domain: '+item.domainPreference+' '+item.desiredDomain+' · Hosting: '+item.hostingPreference),el('p',item.brief));
   if(item.contactConsent)article.append(el('p','Contact consent: '+item.contactEmail));else article.append(el('p','No permission to contact by email.'));
   if(result.owner&&scope==='owner'){
    const label=el('label','Update status'),select=document.createElement('select');
    for(const s of ['new','reviewed','quoted','closed']){const opt=el('option',s);opt.value=s;select.append(opt)}select.value=item.status;label.append(select);
    const btn=el('button','Save status');btn.addEventListener('click',async()=>{btn.disabled=true;try{await request('/custom-sites/requests/'+encodeURIComponent(item.id),{method:'PATCH',body:JSON.stringify({status:select.value})});await load()}catch(e){status(e.message)}finally{btn.disabled=false}});
    article.append(label,btn);
   }
   list.append(article);
  }
 }catch(e){status(e.message)}
}
$('refresh').onclick=load;
$('owner-dashboard').onclick=()=>{scope=scope==='owner'?'mine':'owner';load()};
$('form').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!identity?.emailVerified||!terms?.ready)return;
 busy=true;update();status('Submitting private quote request…');
 try{
  const data={businessName:$('business').value,pages:Number($('pages').value),domainPreference:$('domain').value,desiredDomain:$('desired').value,hostingPreference:$('hosting').value,brief:$('brief').value,contactEmail:$('contact').value,contactConsent:$('allow-contact').checked,acceptedTermsVersion:$('accept').checked?terms.termsVersion:''};
  const result=await request('/custom-sites/request',{method:'POST',body:JSON.stringify(data)});
  $('form').reset();updateContact();estimate();status(result.message);scope='mine';$('request-history').open=true;await load();
 }catch(e){status(e.message)}finally{busy=false;update()}
});
if(location.origin===ORIGIN){
 try{
  const response=await fetch('/custom-sites/status',{cache:'no-store',signal:AbortSignal.timeout(5000)});terms=response.ok?await response.json():null;
  if(terms?.ready){
   $('terms').textContent=terms.termsText;
   const [a,b,c]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),import('/firebase-config.js')]);
   const app=a.getApps().length?a.getApp():a.initializeApp(c.firebaseConfig);
   b.onAuthStateChanged(b.getAuth(app),u=>{identity=u;scope='mine';$('requests').replaceChildren();$('owner-dashboard').hidden=true;update();status(u?.emailVerified?'Ready.':'Sign in with a verified email.');load()});
  }else status('Private quote requests are not available yet. No details have been sent.');
 }catch{status('Private quote service unavailable. No details have been sent.')}
}else status('Private quote requests require the verified FJ Studio host.');
estimate();update();
