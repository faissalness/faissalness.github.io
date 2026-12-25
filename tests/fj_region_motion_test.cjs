const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.dirname(__dirname),origin='https://faissalness.github.io',host='https://fj-studio-commerce.jimyass.workers.dev';
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:844},reducedMotion:'no-preference'});const errors=[],dialogs=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===host&&u.pathname==='/owner-content/public/site/dj')return r.fulfill({json:{item:{id:'dj',title:'DJ 10',description:'Original text',imageUrl:'/owner-content/image/site/dj'}},headers:{'Access-Control-Allow-Origin':origin}});
 if(u.origin===host&&u.pathname==='/owner-content/image/site/dj')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="green"/></svg>'});
 if(u.origin!==origin)return r.abort();let file=u.pathname.replace(/^\//,'')||'index.html';if(file.endsWith('/'))file+='index.html';try{return r.fulfill({body:await fs.readFile(path.join(root,file)),contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}});
 const suffix=/\b(?:CoinToss|Equb|VIP|DJ|Walk|Debate|ThinkGame|Find playlist|School|Piano|TV|Help)\s+(?:0[7-9]|1[0-8])\b/i;
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.locator('.fj-bar').waitFor();
  const summaries=page.locator('.fj-home-folds summary');
  for(const name of ['create','games','media','learn','community']){
   const region=page.locator('details[data-region="'+name+'"]'),summary=region.locator('summary'),panel=region.locator('.fj-region-content');
   const original=await summary.boundingBox();
   await summary.click();await page.locator('body.fj-region-open').waitFor();
   assert.equal(await panel.evaluate(el=>getComputedStyle(el).animationName),'fj-slide-in');
   await page.waitForTimeout(360);
   const p=await panel.boundingBox(),now=await summary.boundingBox();
   assert(Math.abs(now.x-original.x)<1&&Math.abs(now.y-original.y)<1,'region anchor moved');
   assert(p.x>=-1&&p.y>=-1&&p.x+p.width<=width+1&&p.height<=845,'drawer bounds');
   assert.equal(await page.locator('.fj-map-lines line[data-active]').getAttribute('data-region'),name);
   assert.equal(await region.locator('.fj-region-close').evaluate(el=>el===document.activeElement),true);
   assert(!suffix.test(await panel.innerText()),'numbered menu text remained');
   const link=panel.locator('a[href]').first();await link.click({trial:true});
   await page.keyboard.press('Escape');
   assert.equal(await panel.evaluate(el=>getComputedStyle(el).animationName),'fj-slide-out');
   await page.locator('body:not(.fj-region-open)').waitFor();
   assert.equal(await summary.evaluate(el=>document.activeElement===el),true);
   assert.equal(await region.getAttribute('open'),null);
  }
  assert.equal(await summaries.count(),5);
  assert(!suffix.test(await page.locator('.fj-home-folds').innerText()));
  assert.equal(await page.locator('#sign-out').textContent(),'⇥');
  assert.equal(await page.locator('#sign-out').getAttribute('aria-label'),'Sign out');
  await page.goto(origin+'/dj-10/',{waitUntil:'domcontentloaded'});await page.locator('.fj-editorial-image').waitFor();
  assert.equal(await page.locator('.titlepack h1').textContent(),'DJ');
  const img=page.locator('.fj-editorial-image');assert.equal(await img.getAttribute('alt'),'DJ');
  await img.click();await page.waitForTimeout(100);
  assert.equal(page.url(),origin+'/dj-10/');
  assert.equal(await page.locator('dialog[open]').count(),0);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[]);console.log('PASS: five animated region drawers × three mobile/desktop widths, stable anchor geometry, highlighted spokes, Escape focus restoration, unnumbered titles, passive editorial images and icon-only signout.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
