const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const browsers=require('playwright');
const engine=process.env.FJ_BROWSER||'chromium';
const browserType=browsers[engine];
if(!browserType)throw Error('Unsupported browser engine');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'asset-overrides'),repo=path.resolve(__dirname,'../..');
const csp=fs.readFileSync(path.join(root,'_headers'),'utf8').match(/Content-Security-Policy: ([^\r\n]+)/)[1];
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
(async()=>{
 const {host,pub,fixture,owner}=await import('./studio-fixture.mjs');
 const browser=await browserType.launch(process.env.FJ_CHROME_PATH?{executablePath:process.env.FJ_CHROME_PATH}:{});
 try{
 for(const width of [320,390,1280]){
  const c=await browser.newContext({viewport:{width,height:844},...(engine==='firefox'?{}:{isMobile:width<600}),hasTouch:width<600});
  const p=await c.newPage(),{w,e,sql,view}=fixture(1),errors=[];
  p.setDefaultTimeout(6000);p.on('pageerror',x=>errors.push(x.message));
  let exportedHTML='',user=width===320?owner:'visitor',remoteCalls=0,externalRequests=0,oauthRequests=0;
  Object.assign(e,{BOT_AI_ENABLED:'true',BOT_FREE_PLAN_REVIEWED:'true',AI:{run:async(_,opt)=>{
   remoteCalls++;
   const context=JSON.stringify(opt.messages);
   if(!context.includes('Bageri Åland')||context.includes('private-draft')||context.includes('public FJ catalog'))errors.push('wrong AI scope');
   return {choices:[{message:{content:'Local fixture reply'},finish_reason:'stop'}]};
  }}});
  await c.route('**/*',async r=>{
   const q=r.request(),url=new URL(q.url()),s=url.pathname;
   const js=body=>r.fulfill({body,contentType:'text/javascript'});
   const reply=async res=>r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
   if(url.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return js('export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];');
   if(url.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js')&&!user)
    return js('export const getAuth=()=>({});let cb;const current=()=>sessionStorage.signed?{emailVerified:sessionStorage.signed==="yes",getIdToken:async()=>"visitor"}:null;export const onAuthStateChanged=(_,fn)=>{cb=fn;fn(current())};export async function signInWithEmailAndPassword(_,email){sessionStorage.signed=email.startsWith("pending")?"no":"yes";cb(current());return {user:current()}}export async function signOut(){delete sessionStorage.signed;cb(null)}');
   if(url.origin==='https://faissalness.github.io'&&s==='/')return r.fulfill({body:'<main>FJ Home</main>',contentType:'text/html'});
   if(url.origin==='https://sample.pages.dev'&&s==='/'&&exportedHTML)return r.fulfill({body:exportedHTML,contentType:'text/html;charset=utf-8'});
   if(url.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return js('export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb('+ (user?"{emailVerified:true,uid:'fixture',getIdToken:async()=>'"+user+"'}":"null")+');');
   if(url.origin===pub)return reply(await view(s.split('/').at(-1)));
   if((url.origin==='https://dash.cloudflare.com'&&s==='/oauth2/auth')||(url.origin==='https://app.netlify.com'&&s==='/authorize')||(url.origin==='https://github.com'&&s==='/login/oauth/authorize')){const provider=url.origin.includes('cloudflare')?'pages':url.origin==='https://github.com'?'github':'netlify';return r.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(host+'/studio/external/callback/'+provider+'?state='+url.searchParams.get('state')+'&code=mock-code')+')</script>'});}
   if(url.origin==='https://github.com'&&s==='/apps/fj-test-app/installations/new')return r.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(host+'/studio/external/callback/github-install?installation_id=mock')+')</script>'});
   if(url.origin!==host){errors.push('unexpected origin');return r.abort()}
   if(s==='/'&&!url.searchParams.has('next'))return r.fulfill({body:'<main id=account-access>FJ Home</main>',contentType:'text/html'});
   if(s==='/'&&url.searchParams.has('next'))return r.fulfill({status:302,headers:{Location:host+'/sign-in/?'+url.searchParams.toString()}});
   if(s==='/firebase-config.js')return js('export const firebaseConfig={};');
   if(s==='/studio/external/status')return r.fulfill({json:{boomurl:true,pages:true,verified:!!user,connections:{pages:true,netlify:true,github:true}}});
   if(s.startsWith('/studio/external/callback/'))return reply(await w.fetch(new Request(url.href),e));
   if(s.startsWith('/studio/external/oauth/')){oauthRequests++;const d=q.postDataJSON(),provider=s.split('/')[4],state='a'.repeat(64),verifier='b'.repeat(64),ticket='mock-encrypted-ticket';
    if(s.endsWith('/start')){assert.equal(d.consent,true);return r.fulfill({json:{authorizationUrl:(provider==='pages'?'https://dash.cloudflare.com/oauth2/auth':provider==='github'?'https://github.com/login/oauth/authorize':'https://app.netlify.com/authorize')+'?state='+state,state,verifier,expires:9999999999}})}
    if(s.endsWith('/finish')){assert.equal(d.state,state);assert.equal(d.verifier,verifier);assert.equal(d.code,'mock-code');return r.fulfill({json:{accounts:[{id:'selected-account',name:'My free account'}],ticket,expires:9999999999}})}
    if(provider==='github'&&s.endsWith('/resume')){assert.equal(d.ticket,'mock-pending-ticket');assert.equal(d.personalUse,true);return r.fulfill({json:{status:'published',url:'https://selected-account.github.io/'+d.slug+'/'}})}
    if(s.endsWith('/publish')){assert.equal(d.ticket,ticket);if(provider==='github'){assert.equal(d.personalUse,true);return r.fulfill({json:{status:'installation_required',repository:'selected-account/'+d.slug,installationUrl:'https://github.com/apps/fj-test-app/installations/new',ticket:'mock-pending-ticket',expires:9999999999}})}assert.equal(d.accountId,'selected-account');assert.doesNotMatch(JSON.stringify(d),/private-draft|synthetic-token/);assert.equal(d.accepted,true);return r.fulfill({json:{status:'published',url:'https://'+d.slug+(provider==='pages'?'.pages.dev/':'.netlify.app/'),connectionRevoked:true}})}
    throw Error('unexpected OAuth operation');}

   if(s.startsWith('/studio/external/')){
    const data=q.postDataJSON();externalRequests++;
    assert.equal(q.method(),'POST');assert.equal(data.pageCount,1);assert.equal(data.accepted,true);
    assert.doesNotMatch(JSON.stringify(data),/private-draft/);assert.match(data.project.name,/Bageri Åland/);
    if(s.endsWith('/boomurl/request'))return r.fulfill({json:{status:'code_sent',challenge:'00000000-0000-4000-8000-000000000001',expires:9999999999}});
    if(s.endsWith('/boomurl/publish')){assert.equal(data.code,'123456');assert.equal(data.challenge,'00000000-0000-4000-8000-000000000001');return r.fulfill({json:{status:'published',url:`https://${data.slug}.boomurl.me/`,temporaryKeyRevoked:true}})}
    if(s.endsWith('/pages/publish')){assert.match(data.accountId,/^[a-f0-9]{32}$/);assert.equal(data.token,'synthetic-token-for-browser-test');return r.fulfill({json:{status:'provider_accepted',url:`https://${data.slug}.pages.dev/`,revokeToken:true}})}
    return r.fulfill({status:404,json:{error:'Unexpected test path'}});
   }
   if(['/studio/reviews','/studio/export-bot','/studio/status','/studio/publish','/bot/status','/bot/ask'].includes(s)){
    return reply(await w.fetch(new Request(url,{headers:q.headers(),method:q.method(),body:q.postData()||undefined}),e));
   }
   const n=s==='/sign-in/'?'index.html':(s.endsWith('/')?s+'index.html':s).slice(1);
   if(q.method()!=='GET'||!/^(index\.html|login\.(css|mjs)|sign-in-next\.mjs|(studio|bot)\/[\w.-]+|inline-dialog\.(mjs|css)|fj-shell\.mjs|fj-editorial\.mjs|fj\.css|favicon\.svg|guide\/guide\.mjs|services\/(catalog|extra|creative)\.mjs)$/.test(n)){errors.push(s);return r.abort()}
   const a=path.join(root,n),f=fs.existsSync(a)?a:path.join(repo,n);
   return r.fulfill({headers:{'Content-Security-Policy':csp},contentType:mime[path.extname(f)],body:fs.readFileSync(f)});
  });
  await p.goto(host+'/studio/');
  assert.equal(await p.locator('#generate').count(),0);
  await p.selectOption('#industry','food');assert.equal(await p.inputValue('#name'),'Your restaurant');
  await p.click('#undo-template');assert.equal(await p.inputValue('#name'),'Your brand');
  await p.click('.steps [data-step="details"]');await p.fill('#name','Bageri Åland');
  await p.locator('details').filter({has:p.locator('#contact')}).locator('summary').click();
  await p.fill('#phone','+46 (70) 1234567');await p.fill('#whatsapp','+46701234567');await p.fill('#contact','owner+public@example.org');
  await p.click('.steps [data-step="content"]');await p.locator('details').filter({has:p.locator('#notes')}).locator('summary').click();
  await p.fill('#notes','private-draft');await p.fill('#block-0-body','Our own words');
  await p.click('.steps [data-step="style"]');await p.selectOption('#industry','retail');
  assert.equal(await p.inputValue('#name'),'Bageri Åland');assert.equal(await p.inputValue('#block-0-body'),'Our own words');
  assert.equal(await p.inputValue('#contact'),'owner+public@example.org');assert.equal(await p.inputValue('#notes'),'private-draft');
  assert.equal(await p.locator('dialog[open]').count(),0);
  await p.click('#publish-top');await p.waitForFunction(()=>document.querySelector('#publish-slug').value.length>1);
  await p.click('#assistant-options summary');await p.fill('#bot-name','Mira');
  await p.click('#review-hosted');
  const preview=()=>p.locator('#preview').evaluate(node=>node.srcdoc);
  assert.equal(await p.getAttribute('#preview','sandbox'),'');
  const pageHTML=await preview();
  assert.match(pageHTML,/Ask Mira/);assert.doesNotMatch(pageHTML,/private-draft|wa\.me/);
  await p.click('#export-view');assert.match(await preview(),/wa\.me\/46701234567/);
  await p.click('#hosted-view');assert.equal(await preview(),pageHTML);
  const frame=p.frameLocator('#preview');
  await frame.locator('a[href*="bot/?site"]').waitFor();
  const metrics=el=>{const d=el.ownerDocument;return ['h1','article','.cta'].map(k=>{const {x,y,width,height}=d.querySelector(k).getBoundingClientRect();return [x,y,width,height]})};
  const bounds=await frame.locator('body').evaluate(metrics);
  const size=await frame.locator('html').evaluate(node=>({width:node.clientWidth,height:node.clientHeight,fits:node.scrollWidth<=node.clientWidth}));
  assert(size.fits);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.click('#publish-top');
  assert(await p.isHidden('#paid-consent'));assert(await p.isDisabled('#publish'));
  await p.check('#accept-terms');await p.click('#publish');
  await p.locator('dialog.fj-choice button').first().click();
  if(user!==owner){
   await p.waitForSelector('#withdraw-review:visible');
   assert(await p.isHidden('#published-link'));assert(await p.isHidden('#owner-reviews'));
   assert.equal(sql.prepare('SELECT count(*) n FROM studio_sites').get().n,0);
   const prior=user;user=owner;
   const admin=await c.newPage();admin.setDefaultTimeout(7000);
   await admin.goto(host+'/studio/?step=publish');
   await admin.click('#owner-reviews summary');await admin.click('#review-list button');
   await admin.waitForSelector('#review-list pre');
   assert.doesNotMatch(await admin.innerText('#review-list'),/private-draft/);
   assert.match(await admin.innerText('#review-list'),/Bageri Åland/);
   assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await admin.click('[data-decision=approve]');await admin.locator('dialog.fj-choice button').first().click();
   await admin.waitForFunction(()=>document.getElementById('decision').textContent.includes('verified'));
   await admin.close();user=prior;
   await p.click('#publish-refresh');
  }
  await p.waitForSelector('#published-link:visible');
  const link=await p.getAttribute('#published-link','href');assert(link.startsWith(pub+'/s/'));
  const [site]=await Promise.all([c.waitForEvent('page'),p.click('#published-link')]);
  await site.waitForSelector('h1');assert.equal(await site.innerText('h1'),'Bageri Åland');
  assert.equal(await (await view(link.split('/').at(-1))).text(),pageHTML);
  assert(await site.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await site.getAttribute('a[href^="tel:"]','href'),'tel:+46701234567');
  assert.equal(await site.getAttribute('a[href^="mailto:"]','href'),'mailto:owner+public@example.org');
  await site.setViewportSize({width:size.width,height:size.height});
  assert.deepEqual(await site.locator('body').evaluate(metrics),bounds);
  assert(!(await site.content()).includes('private-draft'));
  assert.equal(sql.prepare('SELECT count(*) AS n FROM merchant_orders').get().n,0);
  const [chat]=await Promise.all([c.waitForEvent('page'),site.click('a[href*="/bot/?site="]')]);
  chat.on('pageerror',x=>errors.push(x.message));
  await chat.waitForSelector('#ai-control input');
  await chat.waitForFunction(()=>document.querySelector('#welcome h1')?.textContent==='Mira');
  await chat.fill('#question','About');await chat.locator('#ask [type=submit]').click();
  await chat.waitForFunction(()=>document.querySelector('#answer').innerText.includes('Bageri Åland'));
  assert(!(await chat.innerText('#answer')).includes('private-draft'));
  assert.equal(await chat.evaluate(()=>localStorage.getItem('fj.bot.chats.v1')),null);
  assert.equal(remoteCalls,0);
  await chat.check('[value="chat"]');await chat.check('#ai-control input');
  await chat.fill('#question','What does this business do?');
  await chat.locator('#ask [type=submit]').click();
  await chat.waitForFunction(()=>document.querySelector('#answer').innerText.includes('Local fixture reply'));
  assert.equal(remoteCalls,1);
  assert.equal(await chat.evaluate(()=>localStorage.getItem('fj.bot.chats.v1')),null);
  await p.click('#publish-refresh');await p.waitForFunction(()=>document.querySelector('#publish-status').textContent.includes('full'));
  assert(await p.isDisabled('#publish'));assert(await p.isVisible('#published-link'));
  const download=async selector=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);return d.path()};
  await p.click('#host-pages');assert.match(await p.getAttribute('#open-provider','href'),/^https:\/\/dash\.cloudflare\.com\//);
  await p.click('#host-drop');assert.equal(await p.getAttribute('#open-provider','href'),'https://www.cloudflare.com/drop/');
  assert(await p.isHidden('#fj-plan'));assert(await p.isHidden('#site-package'));await p.click('#advanced-host summary');assert(await p.isVisible('#site-package'));
  await p.check('#export-link');
  const zip=await download('#site-package'),html=await (async()=>{await p.click('#files summary');return download('#export2')})();
  execFileSync('python3',['-c',"import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.namelist()==['index.html']; h=z.read('index.html');assert h==open(sys.argv[2],'rb').read() and b'private-draft' not in h and 'Åland' in h.decode() and b'/bot/' in h and b'/bot/?site' not in h",zip,html]);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.click('#external-assistant summary');await p.fill('#profile-name','Selam');
  const confirm=async selector=>{await p.click(selector);await p.locator('dialog.fj-choice button').first().click()};
  await confirm('#profile-save');await p.waitForSelector('#profile-use:checked');
  assert(!await p.isChecked('#export-link'));
  const standalone=await download('#site-package');
  exportedHTML=execFileSync('python3',['-c',"import zipfile,sys;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read('index.html'))",standalone],{encoding:'utf8'});
  assert.equal(exportedHTML,fs.readFileSync(await download('#export2'),'utf8'));
  assert.doesNotMatch(exportedHTML,/private-draft|<script|firebase|Authorization/);
  await p.click('#host-more');assert.equal(await p.getAttribute('#open-provider','href'),'https://github.com/new');
  await p.selectOption('#other-host','netlify');assert.equal(await p.getAttribute('#open-provider','href'),'https://app.netlify.com/drop');
  await p.click('#host-boom');await p.waitForSelector('#boom-controls:visible');await p.fill('#boom-slug','fjord-demo');await p.check('#boom-consent');await p.click('#boom-code-request');await p.waitForSelector('#boom-verify:visible');await p.fill('#boom-code','123456');await p.click('#boom-send');await p.waitForSelector('#boom-result:visible');assert.equal(await p.getAttribute('#boom-result','href'),'https://fjord-demo.boomurl.me/');assert.equal(await p.inputValue('#boom-code'),'');
  await p.click('#host-pages');await p.click('#cf-publish summary');await p.waitForSelector('#cf-controls:visible');await p.fill('#cf-slug','fjord-demo-pages');await p.fill('#cf-account','a'.repeat(32));await p.fill('#cf-token','synthetic-token-for-browser-test');await p.check('#cf-consent');await p.click('#cf-send');await p.waitForSelector('#cf-result:visible');assert.equal(await p.inputValue('#cf-token'),'');assert.equal(await p.getAttribute('#cf-result','href'),'https://fjord-demo-pages.pages.dev/');assert.match(await p.innerText('#cf-state'),/Cloudflare accepted/);assert.equal(externalRequests,3);
  for(const [which,provider] of [['host-pages','pages'],['host-more','netlify']]){await p.click('#'+which);if(provider==='netlify')await p.selectOption('#other-host','netlify');await p.waitForSelector('#oauth-connect:visible');assert(await p.isHidden('#cf-account'));assert(await p.isHidden('#site-package'));await p.click('#oauth-connect');await p.waitForSelector('#oauth-ready:visible',{timeout:10000});assert.equal(await p.inputValue('#oauth-account'),'selected-account');await p.fill('#oauth-slug','fjord-oauth-'+provider);await p.check('#oauth-consent');await p.click('#oauth-publish');await p.waitForSelector('#oauth-result:visible');assert.equal(await p.getAttribute('#oauth-result','href'),'https://fjord-oauth-'+provider+(provider==='pages'?'.pages.dev/':'.netlify.app/'));}assert.equal(oauthRequests,6);await p.click('#host-more');await p.selectOption('#other-host','github');await p.waitForSelector('#oauth-connect:visible');await p.click('#oauth-connect');await p.waitForSelector('#oauth-ready:visible');await p.fill('#oauth-slug','fjord-oauth-github');await p.check('#oauth-consent');await p.check('#oauth-personal');await p.click('#oauth-publish');await p.waitForSelector('#github-install:visible');assert.equal(await p.textContent('#github-repository'),'selected-account/fjord-oauth-github');await p.click('#github-approve');await p.waitForSelector('#oauth-result:visible');assert.equal(await p.getAttribute('#oauth-result','href'),'https://selected-account.github.io/fjord-oauth-github/');assert.equal(oauthRequests,10);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.click('#host-fj');await p.click('#review-hosted');await p.click('#export-view');assert.equal(await preview(),exportedHTML);
  await p.click('#publish-top');await p.click('#host-drop');await p.click('#advanced-host summary');
  const outside=await c.newPage();await outside.goto('https://sample.pages.dev/');
  const address=await outside.getAttribute('a[target="_blank"]','href');
  assert(address.startsWith(host+'/bot/?site=x_'));assert(await outside.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const accountBefore=user;user=null; // The visitor is signed out, even on the FJ origin.
  const [assistant]=await Promise.all([c.waitForEvent('page'),outside.click('a[target="_blank"]')]);
  await assistant.waitForFunction(()=>document.querySelector('#welcome h1')?.textContent==='Selam');
  assert.match(await assistant.innerText('#welcome'),/not verified or synced/);
  await assistant.fill('#question','About');await assistant.click('#ask [type=submit]');
  await assistant.waitForFunction(()=>document.querySelector('#answer').innerText.includes('Bageri Åland'));
  assert.doesNotMatch(await assistant.innerText('body'),/private-draft/);
  assert.match(await assistant.innerText('#answer'),/Creator snapshot/);
  const signin=await assistant.getAttribute('footer a','href');
  assert.equal(decodeURIComponent(signin),'/sign-in/?next='+address.slice(host.length));
  const login=await c.newPage();await login.goto(host+signin);await login.waitForSelector('#login');
  await login.fill('#email','verified@example.invalid');await login.fill('#password','synthetic');await login.click('#login button');
  await login.waitForURL(address);await login.close();
  user=accountBefore;
  assert.equal(remoteCalls,1);
  assert.equal(await assistant.evaluate(()=>localStorage.getItem('fj.bot.chats.v1')),null);
  await p.fill('#profile-name','New name');assert(await p.isHidden('#profile-use'));
  assert.doesNotMatch(fs.readFileSync(await download('#export2'),'utf8'),/bot\/\?site=/);
  sql.exec("UPDATE studio_export_bots SET changed=1");
  await confirm('#profile-save');await p.waitForSelector('#profile-use:checked');await assistant.reload();
  await assistant.waitForFunction(()=>document.querySelector('#welcome h1')?.textContent==='New name');
  await confirm('#profile-disable');await p.waitForSelector('#profile-disable',{state:'hidden'});
  await assistant.reload();await assistant.waitForFunction(()=>document.body.innerText.includes('assistant is unavailable'));
  assert.equal(sql.prepare('select count(*) n from merchant_orders').get().n,0);
  user=null;await p.reload();await p.click('#publish-top');await p.waitForSelector('#signin:visible');
  assert(await p.isDisabled('#publish'));assert(await p.isHidden('#published-link'));
  await p.click('#signin');await p.waitForSelector('#buyer:visible');
  assert.equal(await p.evaluate(()=>window.isSecureContext),true);
  assert.equal(await p.getAttribute('#pack-link','href'),'/studio/?step=publish');
  assert.equal(await p.innerText('#buyer h1'),'FJ Studio');
  await p.click('#buyer-help summary');assert.match(await p.innerText('#buyer-return'),/reopen Studio/);
  assert.doesNotMatch(await p.innerText('body'),/Starter Pack|\$7/);
  await p.click('#buyer-language');assert.match(await p.innerText('#buyer-return'),/samma webbläsare/);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const [home]=await Promise.all([c.waitForEvent('page'),p.click('#buyer-register')]);
  await home.waitForURL(host+'/#account-access');
  assert.equal(await home.evaluate(()=>window.opener),null);await home.close();
  await p.click('#pack-link');await p.waitForSelector('#signin:visible');await p.click('#signin');
  const sign=async email=>{await p.fill('#email',email+'@example.invalid');await p.fill('#password','synthetic');await p.click('#login button')};
  await sign('pending');await p.waitForSelector('#logout:visible');assert.match(await p.innerText('#status'),/Verify your email/);
  await p.click('#logout');await sign('verified');await p.waitForURL(host+'/studio/?step=publish');
  await p.waitForSelector('#step-publish:visible');assert.equal(await p.inputValue('#name'),'Bageri Åland');
  await p.waitForFunction(()=>document.querySelector('#publish-status').textContent.includes('full'));
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'Studio UI → real local Worker and DB → renderer → exact preview geometry and bytes, tenant ZIP, update/disable, mock AI, OAuth connect/publish, sign-in and return');
  await c.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
