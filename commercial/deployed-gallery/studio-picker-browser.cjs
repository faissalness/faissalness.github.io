const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'asset-overrides'),repo=path.resolve(__dirname,'../..'),host='https://fj-studio-commerce.jimyass.workers.dev';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[],dialogs=[],publishes=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
  let retries=width===320?4:1,dropEnabled=false,paid=false;const keys=[]; const owner=width===1280; const profileId="x_"+"a".repeat(32); let profiles=0,dropCalls=0;
  await context.route('**/*',async r=>{const u=new URL(r.request().url()),s=u.pathname,q=r.request();
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return r.fulfill({contentType:'text/javascript',body:'export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];'});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return r.fulfill({contentType:'text/javascript',body:'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb({emailVerified:true,uid:"fixture",getIdToken:async()=>"test"});'});
   if(u.origin!==host)return r.abort();
   if(s==='/firebase-config.js')return r.fulfill({contentType:'text/javascript',body:'export const firebaseConfig={};'});
   if(s==='/studio/status')return r.fulfill({json:{publicationReady:true,firstPageFree:!paid,ownerPublishing:owner&&!paid,checkoutReady:paid,additionalPagePrice:{amount:1000,currency:"USD"},requiresReview:false,review:null,termsVersion:'v1',termsText:'Make this page public. Capacity limits apply.',publicationOrigin:'https://example.pages.dev',assistantPages:[]}});
   if(s==='/studio/publish'){const payload=q.postDataJSON();publishes.push(payload);keys.push(q.headers()['idempotency-key']);if(paid){assert.equal(payload.territoryConfirmed,true);assert.equal(payload.recurringConfirmed,true);return r.fulfill({json:{status:'checkout_required',checkoutUrl:'https://checkout.stripe.com/mock'}})}if(retries>0){retries--;return r.fulfill({status:202,json:{status:'publication_pending'}})}return r.fulfill({json:{status:'published',siteId:'id',url:'https://example.pages.dev/s/'+payload.slug}})}
   if(s==='/studio/external/status')return r.fulfill({json:{verified:true,boomurl:false,connections:{pages:false,drop:dropEnabled,netlify:false,github:false}}});
   if(s==='/studio/export-bot'){assert.equal(u.searchParams.get('siteKey'),'drop-free-preview');if(q.method()==='POST'){profiles++;const body=q.postDataJSON();assert.equal(body.project.botName,'Site Assistant');assert(!JSON.stringify(body).includes('private-draft'));return r.fulfill({json:{id:profileId,name:'Site Assistant',revision:1,site:'Test café'}})}return r.fulfill({json:{revision:0}})}
   if(s==='/studio/drop-pow-worker.js')return r.fulfill({contentType:'text/javascript',body:'onmessage=()=>{postMessage({type:"progress",completed:1,total:2});postMessage({type:"done",checkpoints:"Y2hlY2twb2ludA=="})}'});
   if(s==='/studio/external/oauth/drop/start'){dropCalls++;assert.equal(q.postDataJSON().bot,profileId);return r.fulfill({json:{status:'challenge',ticket:'test-ticket',seed:'a'.repeat(43),k:3,g:2,expires:Date.now()/1000+300}})}
   if(s==='/studio/external/oauth/drop/publish'){dropCalls++;const body=q.postDataJSON();assert.equal(body.bot,profileId);assert.equal(body.checkpoints,'Y2hlY2twb2ludA==');return r.fulfill({json:{status:width===390?'provider_accepted':'preview',url:'https://free-preview.fixture.workers.dev/',claimUrl:'https://dash.cloudflare.com/claim-preview?claimToken=synthetic',expires:Date.now()/1000+3600}})}
   if(s.startsWith('/owner-content/'))return r.fulfill({status:404,body:'Not found'});
   let file=s.replace(/^\//,'')||'index.html';if(file.endsWith('/'))file+='index.html';try{let buf;try{buf=await fs.readFile(path.join(root,file))}catch{buf=await fs.readFile(path.join(repo,file))}return r.fulfill({body:buf,contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}
  });
  await page.goto(host+'/studio/');await page.locator('#theme-gallery button').first().waitFor();
  await page.selectOption('#industry','food');
  await page.click('#step-next');await page.fill('#name','Test café');await page.fill('#tagline','Fresh for you');
  await page.click('#step-next');await page.fill('#block-0-body','Fresh bread');await page.click('#step-next');
  await page.waitForFunction(()=>document.querySelector('body').dataset.step==='preview');assert(await page.isVisible('#preview'));assert.match(await page.locator('#preview').evaluate(x=>x.srcdoc),/Test café/);
  await page.click('#preview-publish');assert.equal(await page.locator('.host-choice').count(),9);
  for(const id of ['fj','drop','pages','boom','github','netlify','firebase','neocities','gitlab'])assert(await page.isVisible('#host-'+id));
  for(const id of ['drop','pages','boom','github','netlify','firebase','neocities','gitlab']){
   await page.click('#host-'+id);assert.equal(await page.getAttribute('#host-'+id,'aria-pressed'),'true');
   await page.waitForTimeout(100);assert(await page.isHidden('#site-package'));assert(await page.isHidden('#cf-token'));assert(await page.isHidden('#other-host'));assert(await page.isHidden('#open-provider'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow '+width);
  }
  dropEnabled=true;await page.click('#host-drop');await page.waitForSelector('#drop-controls:visible');
  await page.fill('#drop-slug','free-preview');await page.check('#drop-consent');await page.click('#drop-publish');await page.waitForSelector('#drop-claim:visible');
  if(width===390)assert(await page.isHidden('#drop-result'));else assert.equal(await page.getAttribute('#drop-result','href'),'https://free-preview.fixture.workers.dev/');
  assert.match(await page.locator('#drop-state').innerText(),/Claim/);assert.equal(profiles,1);assert.equal(dropCalls,2);
  assert(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes('claimToken'));
  await page.click('#host-fj');await page.waitForSelector('#accept-terms:visible');
  await page.fill('#publish-slug','fresh-cafe');await page.click('#assistant-options summary');await page.fill('#bot-name','Mira');
  await page.check('#accept-terms');await page.click('#publish');await page.locator('dialog.fj-choice button').first().click();
  await page.waitForFunction(()=>document.querySelector('#publish-status').textContent.includes('Publishing'));assert(await page.isHidden('#published-link'));
  if(width===320){await page.waitForFunction(()=>document.querySelector('#publish-status').textContent.includes('not ready yet'));assert.equal(await page.locator('#publish').textContent(),'Check again');assert(await page.isHidden('#published-link'));await page.click('#publish');}
  await page.waitForSelector('#published-link:visible');
  assert.equal(await page.getAttribute('#published-link','href'),'https://example.pages.dev/s/fresh-cafe');assert.equal(publishes.length,width===320?5:2);assert.equal(publishes[0].project.botName,'Mira');
  assert(publishes.every(x=>JSON.stringify(x)===JSON.stringify(publishes[0])));assert.equal(new Set(keys).size,1);assert.equal(publishes[1].slug,'fresh-cafe');assert.equal(await page.isHidden('#checkout-link'),true);
  if(!owner){paid=true;await page.click('#publish-refresh');await page.waitForSelector('#paid-consent:visible');await page.fill('#publish-slug','extra-cafe');await page.check('#accept-terms');assert(await page.isDisabled('#publish'));await page.check('#accept-recurring');assert(await page.isDisabled('#publish'));await page.check('#accept-territory');assert(!await page.isDisabled('#publish'));await page.click('#publish');await page.locator('dialog.fj-choice button').first().click();await page.waitForSelector('#checkout-link:visible');assert(await page.isHidden('#published-link'));assert.equal(await page.getAttribute('#checkout-link','href'),'https://checkout.stripe.com/mock');}

  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[]);await context.close();
 }
 console.log('PASS: actual Studio design/edit/content/preview/publish flow at 320, 390 and 1280 px; nine individual hosts; no token/ZIP/manual-publish fallback; free/owner publication pending-to-verified, scoped Drop assistant and claim link, unverified preview hidden, paid extra consent/checkout (no charge), native-dialog absence.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
