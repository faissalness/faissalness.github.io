const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'asset-overrides'),repo=path.resolve(__dirname,'../..'),host='https://fj-studio-commerce.jimyass.workers.dev';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[],dialogs=[],publishes=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
  let retries=width===320?4:1,dropEnabled=false,otherEnabled=false,paid=false;let expectedMedia=null;const mediaCalls=[];const keys=[]; const owner=width===1280; const profileId="x_"+"a".repeat(32); let profiles=0,dropCalls=0,messageReads=0,messageWrites=0,messageReady=true;
  const verification=new Map(),verifyCalls=[];
  const verifiedResult=(provider,body)=>provider==='drop'?{status:'preview',url:'https://free-preview.fixture.workers.dev/',claimUrl:'https://dash.cloudflare.com/claim-preview?claimToken=synthetic',expires:Date.now()/1000+3600}:provider==='boomurl'?{status:'published',url:'https://fixture-boom.boomurl.me/'}:{status:'published',url:provider==='github'?'https://selected-account.github.io/'+body.slug+'/':'https://'+body.slug+(provider==='pages'?'.pages.dev/':'.netlify.app/')};
  function ticketFor(provider,body){const ticket='fixture-proof-'+provider;assert(!verification.has(ticket),'Provider mutation repeated');const pending=width===320&&provider==='drop'?8:1;verification.set(ticket,{result:verifiedResult(provider,body),pending,provider});return {status:'provider_accepted',verificationTicket:ticket,verificationExpiresAt:Date.now()/1000+120,retryAfter:1}}

  function checkMedia(project,route){assert(expectedMedia,route+' transferred before explicit publishing');assert.equal(project.photo,expectedMedia.photo,route+' photo');assert.equal(project.logo,expectedMedia.logo,route+' logo');assert(!Object.hasOwn(project,'notes'));mediaCalls.push(route)}

  await context.route('**/*',async r=>{const u=new URL(r.request().url()),s=u.pathname,q=r.request();
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return r.fulfill({contentType:'text/javascript',body:'export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];'});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return r.fulfill({contentType:'text/javascript',body:'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb({emailVerified:true,uid:"fixture",getIdToken:async()=>"test"});'});
   if((u.origin==='https://dash.cloudflare.com'&&s==='/oauth2/auth')||(u.origin==='https://app.netlify.com'&&s==='/authorize')||(u.origin==='https://github.com'&&s==='/login/oauth/authorize')){const provider=u.origin.includes('cloudflare')?'pages':u.origin==='https://github.com'?'github':'netlify';return r.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(host+'/studio/external/callback/'+provider+'?state='+u.searchParams.get('state')+'&code=mock-code')+')</script>'});}
   if(u.origin!==host)return r.abort();
   if(s.startsWith('/studio/external/callback/')){const provider=s.split('/').at(-1),state=u.searchParams.get('state');return r.fulfill({contentType:'text/html',body:'<script>new BroadcastChannel('+JSON.stringify('fj-host-'+state)+').postMessage('+JSON.stringify({provider,state,code:'mock-code'})+')</script>'});}

   if(s==='/firebase-config.js')return r.fulfill({contentType:'text/javascript',body:'export const firebaseConfig={};'});
   if(s==='/studio/status')return r.fulfill({json:{publicationReady:true,firstPageFree:!paid,ownerPublishing:owner&&!paid,checkoutReady:paid,additionalPagePrice:{amount:1000,currency:"USD"},requiresReview:false,review:null,termsVersion:'v1',termsText:'Make this page public. Capacity limits apply.',publicationOrigin:'https://example.pages.dev',assistantPages:[]}});
   if(s==='/studio/publish'){const payload=q.postDataJSON();checkMedia(payload.project,"FJ");publishes.push(payload);keys.push(q.headers()['idempotency-key']);if(paid){assert.equal(payload.territoryConfirmed,true);assert.equal(payload.recurringConfirmed,true);return r.fulfill({json:{status:'checkout_required',checkoutUrl:'https://checkout.stripe.com/mock'}})}if(retries>0){retries--;return r.fulfill({status:202,json:{status:'publication_pending'}})}return r.fulfill({json:{status:'published',siteId:'id',url:'https://example.pages.dev/s/'+payload.slug}})}
   if(s==='/studio/external/status')return r.fulfill({json:{verified:true,boomurl:otherEnabled,connections:{pages:otherEnabled,drop:dropEnabled,netlify:otherEnabled,github:otherEnabled}}});
   if(s==='/studio/export-bot'){assert.match(u.searchParams.get('siteKey'),/^(?:drop-free-preview|boomurl-fixture-boom|pages-fixture-pages|github-fixture-github|netlify-fixture-netlify)$/);if(q.method()==='POST'){profiles++;const body=q.postDataJSON();assert.equal(body.project.botName,'Site Assistant');assert(!JSON.stringify(body).includes('private-draft'));assert(!Object.hasOwn(body.project,'photo'));assert(!Object.hasOwn(body.project,'logo'));return r.fulfill({json:{id:profileId,name:'Site Assistant',revision:1,site:'Test café'}})}return r.fulfill({json:{revision:0}})}
   if(s==='/studio/messages'){messageReads++;assert.equal(q.headers().authorization,'Bearer test');return r.fulfill({json:{ready:messageReady,sites:[{scope:profileId,enabled:false,revision:0,canEnable:true}]}})}
   if(s==='/studio/messages/settings'){messageWrites++;assert.equal(u.searchParams.get('site'),profileId);assert.equal(q.method(),'POST');assert.equal(q.headers().authorization,'Bearer test');assert.deepEqual(q.postDataJSON(),{enabled:true,confirm:true,revision:0});return r.fulfill({json:{enabled:true,revision:1}})}
   if(s==='/studio/drop-pow-worker.js')return r.fulfill({contentType:'text/javascript',body:'onmessage=()=>{postMessage({type:"progress",completed:1,total:2});postMessage({type:"done",checkpoints:"Y2hlY2twb2ludA=="})}'});
   if(s==='/studio/external/oauth/drop/start'){dropCalls++;assert.equal(messageWrites,1);checkMedia(q.postDataJSON().project,'Drop start');assert.equal(q.postDataJSON().bot,profileId);return r.fulfill({json:{status:'challenge',ticket:'test-ticket',seed:'a'.repeat(43),k:3,g:2,expires:Date.now()/1000+300}})}
   if(s==='/studio/external/oauth/drop/publish'){dropCalls++;const body=q.postDataJSON();checkMedia(body.project,'Drop publish');assert.equal(body.bot,profileId);assert.equal(body.checkpoints,'Y2hlY2twb2ludA==');return r.fulfill({json:ticketFor('drop',body)})}
   if(s==='/studio/external/verify'){
    const body=q.postDataJSON();assert.deepEqual(Object.keys(body),['ticket']);const record=verification.get(body.ticket);assert(record);verifyCalls.push(record.provider);
    if(width===390&&record.provider==='netlify')return r.fulfill({status:409,json:{error:'expired'}});
    if(record.pending>0){record.pending--;return r.fulfill({json:{status:'provider_accepted',verificationTicket:body.ticket,verificationExpiresAt:Date.now()/1000+120,retryAfter:1}})}
    return r.fulfill({json:record.result});
   }
   if(s.startsWith('/studio/external/boomurl/')){const body=q.postDataJSON();checkMedia(body.project,'BoomURL '+s.split('/').at(-1));assert.equal(body.bot,profileId);if(s.endsWith('/request'))return r.fulfill({json:{status:'code_sent',challenge:'synthetic-challenge',expires:Date.now()/1000+300}});assert.equal(body.code,'123456');return r.fulfill({json:ticketFor('boomurl',body)})}
   if(s.startsWith('/studio/external/oauth/')){const [, , , ,provider,action]=s.split('/'),body=q.postDataJSON(),state='a'.repeat(64),verifier='b'.repeat(64);if(action==='start')return r.fulfill({json:{authorizationUrl:(provider==='pages'?'https://dash.cloudflare.com/oauth2/auth':provider==='github'?'https://github.com/login/oauth/authorize':'https://app.netlify.com/authorize')+'?state='+state,state,verifier,expires:9999999999}});if(action==='finish')return r.fulfill({json:{accounts:[{id:'selected-account',name:'My free account'}],ticket:'mock-ticket',expires:9999999999}});if(action==='publish'){checkMedia(body.project,provider+' publish');assert.equal(body.bot,profileId);return r.fulfill({json:ticketFor(provider,body)})}throw Error('Unexpected mocked provider operation');}
   if(s.startsWith('/owner-content/'))return r.fulfill({status:404,body:'Not found'});
   let file=s.replace(/^\//,'')||'index.html';if(file.endsWith('/'))file+='index.html';try{let buf;try{buf=await fs.readFile(path.join(root,file))}catch{buf=await fs.readFile(path.join(repo,file))}return r.fulfill({body:buf,contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}
  });
  await page.goto(host+'/studio/');await page.locator('#theme-gallery button').first().waitFor();
  const raster=async(width,height,color,mime='image/png')=>Buffer.from(await page.evaluate(({width,height,color,mime})=>{const c=document.createElement('canvas');c.width=width;c.height=height;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,width,height);for(let i=0;i<100;i++){x.fillStyle='rgba('+((i*97)%255)+','+((i*53)%255)+','+((i*19)%255)+',0.8)';x.fillRect(i*width/100,0,width/100,height)}return c.toDataURL(mime).split(',')[1]},{width,height,color,mime}),'base64');
  const upload=(kind,buf,name='image.png',mimeType='image/png')=>page.locator('#'+kind+'-file').setInputFiles({name,mimeType,buffer:buf});
  const photoBox=await page.locator('#photo-select').boundingBox();
  await upload('photo',await raster(1800,1200,'#2fd49a'));await page.waitForSelector('#photo-thumb:visible');
  await upload('logo',await raster(700,600,'#13a7f0'));await page.waitForSelector('#logo-thumb:visible');
  assert.equal((await page.locator('#photo-select').boundingBox()).height,photoBox.height);
  const old=await page.getAttribute('#photo-thumb','src');
  await upload('photo',Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),'bad.png');
  await page.waitForFunction(()=>document.querySelector('#photo-status').textContent.includes('Use a JPG'));assert.equal(await page.getAttribute('#photo-thumb','src'),old);
  await upload('photo',Buffer.alloc(10*1024*1024+1),'too-large.png');await page.waitForFunction(()=>document.querySelector('#photo-status').textContent.includes('under 10 MB'));assert.equal(await page.getAttribute('#photo-thumb','src'),old);
  await page.click('#logo-remove');assert(await page.isHidden('#logo-thumb'));assert(await page.isHidden('#logo-remove'));
  await upload('logo',await raster(500,500,'#8117bb','image/jpeg'),'logo.jpg','image/jpeg');await page.waitForSelector('#logo-thumb:visible');
  await upload('photo',await raster(1800,1100,'#8212ab','image/jpeg'),'photo.jpg','image/jpeg');
  await page.waitForFunction(old=>document.querySelector('#photo-thumb').getAttribute('src')!==old,old);
  expectedMedia={photo:await page.getAttribute('#photo-thumb','src'),logo:await page.getAttribute('#logo-thumb','src')};
  assert(Buffer.from(expectedMedia.photo.split(',')[1],'base64').length<=32768);assert(Buffer.from(expectedMedia.logo.split(',')[1],'base64').length<=8192);
  assert.equal(mediaCalls.length,0);assert.equal(profiles,0);
  await page.reload();await page.waitForSelector('#photo-thumb:visible');assert.equal(await page.getAttribute('#photo-thumb','src'),expectedMedia.photo);assert.equal(await page.getAttribute('#logo-thumb','src'),expectedMedia.logo);
  await page.click('#publish-top');await page.click('#files summary');
  const [backup]=await Promise.all([page.waitForEvent('download'),page.click('#download-project')]);
  const saved=JSON.parse(await fs.readFile(await backup.path(),'utf8'));assert.equal(saved.photo,expectedMedia.photo);assert.equal(saved.logo,expectedMedia.logo);
  await page.click('.steps [data-step="style"]');await page.click('#logo-remove');assert(await page.isHidden('#logo-thumb'));
  await page.click('#publish-top');await page.locator('#import-project').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});
  await page.locator('dialog.fj-choice button').first().click();await page.click('#files summary');await page.click('.steps [data-step="style"]');await page.waitForSelector('#logo-thumb:visible');
  assert.equal(await page.getAttribute('#logo-thumb','src'),expectedMedia.logo);

  await page.selectOption('#industry','food');
  await page.click('#step-next');await page.fill('#name','Test café');await page.fill('#tagline','Fresh for you');
  await page.click('#step-next');await page.fill('#block-0-body','Fresh bread');await page.click('#step-next');
  await page.waitForFunction(()=>document.querySelector('body').dataset.step==='preview');assert(await page.isVisible('#preview'));assert.match(await page.locator('#preview').evaluate(x=>x.srcdoc),/Test café/);
  const preview=page.frameLocator('#preview');await preview.locator('.studio-photo').waitFor();await preview.locator('.studio-logo').waitFor();
  assert.equal(await preview.locator('.studio-photo').getAttribute('src'),expectedMedia.photo);assert.equal(await preview.locator('.studio-logo').getAttribute('src'),expectedMedia.logo);
  assert.doesNotMatch(await preview.locator('body').innerText(),/User-generated website|food|No payment, login/);

  await page.click('#preview-publish');assert.equal(await page.locator('.host-choice').count(),9);assert.deepEqual(await page.locator('.host-choice').evaluateAll(nodes=>nodes.map(x=>x.dataset.host)),['pages','drop','netlify','github','boom','firebase','gitlab','neocities','fj']);assert(await page.isVisible('#build-extra'));assert(await page.isVisible('#extra-plan a[href="/custom-sites/"]'));assert(await page.isHidden('#download-project'));assert(await page.isHidden('#owner-reviews'));assert.match(await page.locator('#extra-price').textContent(),owner?/Free/:/\$10\/year/);
  for(const id of ['fj','drop','pages','boom','github','netlify','firebase','neocities','gitlab'])assert(await page.isVisible('#host-'+id));
  for(const id of ['drop','pages','boom','github','netlify','firebase','neocities','gitlab']){
   await page.click('#host-'+id);assert.equal(await page.getAttribute('#host-'+id,'aria-pressed'),'true');
   await page.waitForTimeout(100);assert(await page.isHidden('#site-package'));assert(await page.isHidden('#cf-token'));assert(await page.isHidden('#other-host'));assert(await page.isHidden('#open-provider'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow '+width);
  }
  dropEnabled=true;await page.click('#host-drop');await page.waitForSelector('#drop-controls:visible');
  await page.fill('#drop-slug','free-preview');assert.match(await page.locator('#external-expected-url').textContent(),/free-preview\.<assigned>\.workers\.dev/);assert.equal(await page.isChecked('#external-messages-consent'),false);assert.equal(messageReads,0);await page.check('#external-messages-consent');await page.check('#drop-consent');if(width===390){messageReady=false;await page.click('#drop-publish');await page.waitForFunction(()=>document.querySelector('#drop-state').textContent.includes('Visitor messages could not be enabled'));assert.equal(dropCalls,0);assert.equal(messageWrites,0);messageReady=true;}await page.click('#drop-publish');
  await page.waitForFunction(()=>document.querySelector('#external-verification-status').textContent.includes('Verifying'));
  assert(await page.isHidden('#drop-result'));assert(await page.isHidden('#drop-claim'));assert.equal(await page.getAttribute('#drop-claim','href'),null);
  if(width===320){await page.waitForSelector('#external-check-again:visible');assert(await page.isHidden('#drop-result'));assert(await page.isDisabled('#drop-publish'));await page.click('#external-check-again');}
  await page.waitForSelector('#drop-claim:visible');
  assert.equal(await page.getAttribute('#drop-result','href'),'https://free-preview.fixture.workers.dev/');
  assert(await page.isVisible('#external-copy-link'));
  assert.match(await page.locator('#external-verification-status').innerText(),/Claim/);assert.equal(profiles,width===390?2:1);assert.equal(dropCalls,2);
  assert(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes('claimToken'));
  otherEnabled=true;
  await page.click('#host-boom');await page.waitForSelector('#boom-controls:visible');assert.equal(await page.isChecked('#external-messages-consent'),false);await page.fill('#boom-slug','fixture-boom');assert.match(await page.locator('#external-expected-url').textContent(),/fixture-boom\.boomurl\.me/);await page.check('#boom-consent');await page.click('#boom-code-request');await page.waitForSelector('#boom-verify:visible');await page.fill('#boom-code','123456');await page.click('#boom-send');await page.waitForFunction(()=>document.querySelector('#external-verification-status').textContent.includes('Verifying'));assert(await page.isHidden('#boom-result'));await page.waitForSelector('#boom-result:visible');assert(await page.isVisible('#external-copy-link'));
  for(const provider of ['pages','netlify','github']){await page.click('#host-'+provider);await page.waitForSelector('#oauth-connect:visible');await page.click('#oauth-connect');await page.waitForSelector('#oauth-ready:visible');await page.fill('#oauth-slug','fixture-'+provider);const hint=await page.locator('#external-expected-url').textContent();assert(hint.includes(provider==='github'?'selected-account.github.io/fixture-github/':provider==='pages'?'fixture-pages.pages.dev':'fixture-netlify.netlify.app'));assert.equal(await page.isChecked('#external-messages-consent'),false);await page.check('#oauth-consent');if(provider==='github')await page.check('#oauth-personal');await page.click('#oauth-publish');await page.waitForFunction(()=>document.querySelector('#external-verification-status').textContent.includes('Verifying'));assert(await page.isHidden('#oauth-result'));if(width===390&&provider==='netlify'){await page.waitForFunction(()=>document.querySelector('#external-verification-status').textContent.includes('expired'));assert(await page.isHidden('#oauth-result'));assert(await page.isHidden('#external-copy-link'));assert(await page.isHidden('#external-check-again'));assert(await page.isDisabled('#oauth-connect'));}else{await page.waitForSelector('#oauth-result:visible');assert(await page.isVisible('#external-copy-link'));}}
  assert.equal(profiles,width===390?6:5);assert.equal(verification.size,5);assert(verifyCalls.length>=9);assert(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes("fixture-proof-"));
  assert(mediaCalls.includes('BoomURL request')&&mediaCalls.includes('BoomURL publish')&&mediaCalls.includes('pages publish')&&mediaCalls.includes('netlify publish')&&mediaCalls.includes('github publish'));

  await page.click('#host-fj');await page.waitForSelector('#accept-terms:visible');
  await page.fill('#publish-slug','fresh-cafe');assert.match(await page.locator('#fj-expected-url').textContent(),/example\.pages\.dev\/s\/fresh-cafe/);await page.click('#assistant-options summary');await page.fill('#bot-name','Mira');
  await page.check('#accept-terms');await page.click('#publish');await page.locator('dialog.fj-choice button').first().click();
  await page.waitForFunction(()=>document.querySelector('#publish-status').textContent.includes('Publishing'));assert(await page.isHidden('#published-link'));
  if(width===320){await page.waitForFunction(()=>document.querySelector('#publish-status').textContent.includes('not ready yet'));assert.equal(await page.locator('#publish').textContent(),'Check again');assert(await page.isHidden('#published-link'));await page.click('#publish');}
  await page.waitForSelector('#published-link:visible');
  assert.equal(await page.getAttribute('#published-link','href'),'https://example.pages.dev/s/fresh-cafe');assert.equal(publishes.length,width===320?5:2);assert.equal(publishes[0].project.botName,'Mira');
  assert(publishes.every(x=>JSON.stringify(x)===JSON.stringify(publishes[0])));assert.equal(new Set(keys).size,1);assert.equal(publishes[1].slug,'fresh-cafe');assert.equal(await page.isHidden('#checkout-link'),true);
  if(!owner){paid=true;await page.click('#publish-refresh');await page.waitForSelector('#paid-consent:visible');await page.fill('#publish-slug','extra-cafe');await page.check('#accept-terms');assert(await page.isDisabled('#publish'));await page.check('#accept-recurring');assert(await page.isDisabled('#publish'));await page.check('#accept-territory');assert(!await page.isDisabled('#publish'));await page.click('#publish');await page.locator('dialog.fj-choice button').first().click();await page.waitForSelector('#checkout-link:visible');assert(await page.isHidden('#published-link'));assert.equal(await page.getAttribute('#checkout-link','href'),'https://checkout.stripe.com/mock');}

  assert.equal(messageReads,width===390?2:1);assert.equal(messageWrites,1);const prior=await page.evaluate(()=>localStorage.getItem('fj.studio.v1'));const before=publishes.length;await page.click('#build-extra');await page.waitForURL(/draft=[a-f0-9]{32}/);await page.locator('#theme-gallery button').first().waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('fj.studio.v1')),prior);assert.equal(publishes.length,before);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[]);await context.close();
 }
 console.log('PASS: actual Studio design/edit/content/preview/publish flow at 320, 390 and 1280 px; nine individual hosts; local raster upload/replace/remove/reload, media payload parity on all connected providers and no media in bot snapshot; no token/ZIP/manual-publish fallback; free/owner publication pending-to-verified, scoped Drop assistant and claim link, unverified preview hidden, paid extra consent/checkout (no charge), native-dialog absence.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
