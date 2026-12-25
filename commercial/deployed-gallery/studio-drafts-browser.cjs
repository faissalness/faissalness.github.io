const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'asset-overrides'),repo=path.resolve(__dirname,'../..'),host='https://fj-studio-commerce.jimyass.workers.dev';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const legacy={version:1,industry:'food',theme:'linen',language:'en',name:'Existing café',tagline:'Original headline',description:'Original site',notes:'private original note',contact:'',blocks:[{title:'Original section',body:'Original text',price:''}],retainedLegacyField:'leave original bytes alone'};
const raw=JSON.stringify(legacy,null,2);
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[],dialogs=[],posts=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
  await context.addInitScript(raw=>{if(location.origin==='https://fj-studio-commerce.jimyass.workers.dev'&&!localStorage.getItem('fj.studio.v1'))localStorage.setItem('fj.studio.v1',raw)},raw);
  await context.route('**/*',async r=>{const u=new URL(r.request().url()),s=u.pathname,q=r.request();
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return r.fulfill({contentType:'text/javascript',body:'export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];'});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return r.fulfill({contentType:'text/javascript',body:'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb(null);'});
   if(u.origin!==host)return r.abort();
   if(q.method()!=='GET'){posts.push(s);return r.fulfill({status:403,body:'No writes in this test'})}
   if(s==='/firebase-config.js')return r.fulfill({contentType:'text/javascript',body:'export const firebaseConfig={};'});
   if(s==='/studio/status')return r.fulfill({json:{publicationReady:true,firstPageFree:true,ownerPublishing:false,requiresReview:false,review:null,termsVersion:'v1',termsText:'Make this page public. Capacity limits apply.',publicationOrigin:'https://example.pages.dev',assistantPages:[]}});
   if(s==='/studio/external/status')return r.fulfill({json:{verified:false,boomurl:false,connections:{pages:false,drop:false,netlify:false,github:false}}});
   if(s.startsWith('/owner-content/'))return r.fulfill({status:404,body:'Not found'});
   let file=s.replace(/^\//,'')||'index.html';if(file.endsWith('/'))file+='index.html';try{let buf;try{buf=await fs.readFile(path.join(root,file))}catch{buf=await fs.readFile(path.join(repo,file))}return r.fulfill({body:buf,contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}
  });
  const load=async()=>{await page.locator('#theme-gallery button').first().waitFor();await page.waitForFunction(()=>document.querySelector('#draft-select').options.length>0)};
  const original=()=>page.evaluate(()=>localStorage.getItem('fj.studio.v1'));
  const checkWidth=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  await page.goto(host+'/studio/');await load();assert.equal(await page.inputValue('#name'),legacy.name);assert.equal(await original(),raw);assert(await checkWidth());
  await page.click('#new-draft');await page.waitForURL(/\?draft=[a-f0-9]{32}$/);await load();
  const id=new URL(page.url()).searchParams.get('draft'),key='fj.studio.v1.draft.'+id;
  assert.equal(await page.inputValue('#name'),'Your brand');assert.equal(await original(),raw);assert.equal(await page.inputValue('#draft-select'),id);
  await page.click('.steps [data-step="details"]');await page.fill('#name','Second website');await page.fill('#tagline','Second headline');
  await page.click('.steps [data-step="content"]');await page.locator('details').filter({has:page.locator('#notes')}).locator('summary').click();await page.fill('#notes','private second note');
  await page.click('#publish-top');await page.click('#host-netlify');
  assert.equal(await page.getAttribute('#oauth-signin','href'),'/sign-in/?next='+encodeURIComponent('/studio/?step=publish&host=netlify&draft='+id));
  await page.reload();await load();await page.click('#publish-top');assert.equal(await page.getAttribute('#host-netlify','aria-pressed'),'true');
  await page.selectOption('#draft-select','');await page.waitForURL(host+'/studio/');await load();assert.equal(await page.inputValue('#name'),legacy.name);assert.equal(await page.inputValue('#notes'),legacy.notes);assert.equal(await original(),raw);
  await page.selectOption('#draft-select',id);await page.waitForURL(new RegExp('draft='+id));await load();assert.equal(await page.inputValue('#name'),'Second website');assert.equal(await page.inputValue('#notes'),'private second note');
  await page.click('#publish-top');assert.equal(await page.getAttribute('#host-netlify','aria-pressed'),'true');assert(await checkWidth());
  // A second tab editing the same draft cannot be overwritten by a stale one.
  const second=await context.newPage();await second.goto(host+'/studio/?draft='+id);await second.locator('#theme-gallery button').first().waitFor();await second.click('.steps [data-step="details"]');await second.fill('#name','Newer tab edit');
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent.includes('another tab'));
  await page.click('.steps [data-step="details"]');await page.fill('#name','Stale tab edit');assert.equal(await page.locator('#save-status').innerText(),'Draft not saved');
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).name,key),'Newer tab edit');assert.equal(await original(),raw);await second.close();
  // Invalid and unknown deep links never create a new draft.
  await page.goto(host+'/studio/?draft='+('f'.repeat(32)));await load();assert.equal(await page.inputValue('#draft-select'),'');assert.equal(await original(),raw);assert.match(await page.locator('#draft-status').innerText(),/not available/);
  await page.goto(host+'/studio/?draft=..%2Fmalformed');await load();assert.equal(await page.inputValue('#draft-select'),'');assert.equal(await original(),raw);
  const localKeys=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('fj.studio.v1.draft.')));assert.deepEqual(localKeys,[key]);
  assert.deepEqual(posts,[]);assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS: original draft bytes untouched; new random draft; isolated text/private notes; host choice and sign-in return; switch/reload; stale-tab conflict protection; invalid/unknown IDs; no publication POSTs; 320/390/1280.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
