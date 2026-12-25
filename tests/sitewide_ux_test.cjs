/* Optional real Chromium visual/interaction regression. Run with playwright and CHROMIUM_PATH.
   Private pages are rendered from their real HTML with a synthetic empty layout only;
   no user account, private collection, provider request or live payment is accessed. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..'),origin='https://faissalness.github.io';
const pages={'/':'index.html','/meet/':'meet.html','/gods/':'gods.html','/notes/':'notes.html','/pip/':'pip.html','/ground-zero/':'ground-zero.html','/qr/':'qr.html','/coin-toss-07/':'coin-toss.html','/jim-yass-06/':'jim-yass-06/index.html','/vip-09/':'vip-09/index.html','/equb-08/':'equb-08/index.html','/studio/':'studio/index.html','/services/':'services/index.html','/toolbox/':'toolbox/index.html','/museum/':'museum/index.html','/museum/archive.html':'museum/archive.html','/guide/':'guide/index.html','/museum/posters.html':'museum/posters.html'};
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  async function load(url,width){
   const page=await browser.newPage({viewport:{width,height:844},acceptDownloads:true});const errors=[],native=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{native.push(d.type());d.dismiss()});
   await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();let p=pages[u.pathname]||u.pathname.replace(/^\//,'');if(!p)p='index.html';if(p.endsWith('/'))p+='index.html';try{let bytes=await fs.readFile(path.join(root,p));if(p===pages[u.pathname]&&p.endsWith('.html')&&!bytes.toString().includes('<base href=')&&u.pathname!=='/'&&!p.includes('/'))bytes=bytes.toString().replace('<head>','<head><base href="/">');const types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.wasm':'application/wasm'};return r.fulfill({body:bytes,contentType:types[path.extname(p)]||'application/octet-stream'});}catch{return r.fulfill({status:404,body:'Not found'});}});
   await page.goto(origin+url,{waitUntil:'domcontentloaded'});await page.locator('.fj-bar').waitFor();
   await page.evaluate(route=>{document.body.classList.remove('auth-pending');const show=id=>{const e=document.getElementById(id);if(e)e.hidden=false};const hide=id=>{const e=document.getElementById(id);if(e)e.hidden=true};if(['/meet/','/gods/','/notes/'].includes(route))document.querySelectorAll('main[hidden]').forEach(x=>x.hidden=false);if(route==='/pip/'){show('pip-notes');hide('pip-auth')}if(route==='/jim-yass-06/'){show('jy-app');hide('jy-auth-gate')}if(route==='/vip-09/'){show('private-home');hide('human-gate');hide('auth-shell')}if(route==='/equb-08/'){show('equb-app');hide('equb-auth')}},url.split('#')[0]);
   return {page,errors,native};
  }
  let checks=0;
  for(const width of [320,390,1280])for(const route of Object.keys(pages)){
   const {page,errors,native}=await load(route,width);await page.waitForTimeout(100);
   const metrics=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth,height:document.documentElement.scrollHeight}));assert(metrics.w<=metrics.v+1,route+' '+width+' '+JSON.stringify(metrics));assert.deepEqual(errors,[],route);assert.deepEqual(native,[],route);checks++;await page.close();
  }
  console.log(checks+' responsive route/viewport layouts PASS (synthetic private content; no live auth)');
  {
   const {page}=await load('/',390);let checklist=page.locator('#fj-checklist');assert.equal(await checklist.getAttribute('open'),null);await checklist.locator('summary').click();assert.equal(await checklist.getAttribute('open'),'');await page.locator('#fj-steps input').first().waitFor();await page.locator('#fj-steps input').first().check();assert.match(await page.locator('#fj-progress').textContent(),/1 of/);await page.locator('.fj-menu').click();assert.equal(await page.locator('.fj-modal').getAttribute('open'),'');await page.locator('#fj-close').click();await page.close();
  }
  {
   const {page,native}=await load('/coin-toss-07/',390);await page.locator('#coin-toss-button').click();await page.waitForFunction(()=>Number(document.querySelector('#heads-count').textContent)+Number(document.querySelector('#tails-count').textContent)===1);await page.locator('.coin-settings summary').click();await page.locator('#heads-label').fill('YES');assert.equal(await page.locator('#heads-label').inputValue(),'YES');await page.getByText('Recent tosses',{exact:true}).click();assert.equal(await page.locator('#coin-history-list li').count(),1);assert.deepEqual(native,[]);await page.close();
  }
  {
   const {page,native}=await load('/museum/posters.html',390);await page.locator('#gallery article').first().waitFor();assert.equal(await page.locator('#gallery article').count(),6);await page.getByRole('button',{name:'Add caption'}).first().click();await page.locator('#caption').fill('A test caption');const next=page.waitForEvent('download');await page.locator('#save').click();const dl=await next;assert.match(dl.suggestedFilename(),/\.png$/);assert.deepEqual(native,[]);await page.close();
  }
  {
   const {page}=await load('/notes/',320);await page.locator('.notes-sidebar details summary').click();assert(await page.locator('#export-backup-btn').isVisible());assert(await page.locator('#note-title').isVisible());await page.close();
   const pip=await load('/pip/',320);await pip.page.getByText('Trash',{exact:true}).click();assert.equal(await pip.page.locator('details:has(#pip-trash-list)').getAttribute('open'),'');await pip.page.getByText('Account controls',{exact:true}).click();assert(await pip.page.locator('#pip-deletion-status').isVisible());await pip.page.close();
  }
  {
   const {page}=await load('/museum/archive.html',390);assert.equal(await page.locator('.licensed-card').count(),22);assert.equal(await page.locator('.rent-frame').count(),3);assert.equal(await page.locator('#exhibition').isVisible(),false);await page.getByRole('tab',{name:'Archive (18)'}).click();assert.equal(await page.locator('.archive-image').count(),18);await page.locator('#query').fill('Doge');assert(await page.locator('.exhibit:not([hidden])').count()>0);await page.locator('#reset').click();assert.equal(await page.locator('.exhibit:not([hidden])').count(),18);await page.close();
  }
  console.log('Home checklist/menu, coin toss/settings/history, poster edit/download, Notes/PIP disclosure and Museum archive/search PASS');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
