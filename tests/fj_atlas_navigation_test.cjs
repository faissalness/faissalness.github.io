const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://faissalness.github.io',host='https://fj-studio-commerce.jimyass.workers.dev';
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:844},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());if(![origin,host].includes(u.origin))return r.abort();
   let relative=u.pathname.replace(/^\//,'')||'index.html';if(relative.endsWith('/'))relative+='index.html';
   let location=path.join(root,relative);
   if(u.origin===host&&relative==='fj-shell.mjs')location=path.join(root,'commercial/deployed-gallery/asset-overrides',relative);
   try{return r.fulfill({body:await fs.readFile(location),contentType:{'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json'}[path.extname(relative)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}
  });
  const targets=['/services/','/studio/','/shop/','/games/','/equb-08/','/museum/','/school/','/dj-10/','/piano-16/','/tv-17/','/help-18/','/notes/','/meet/','/gods/','/pip/','/vip-09/','/bored/','/walk-11/','/debate-12/','/thinkgame-13/','/playlist/','/jim-yass-06/','/qr/','/coin-toss-07/','/toolbox/','/guide/','/bot/'];
  for(const width of [320,390,850,1024,1280,1440]){
   await page.setViewportSize({width,height:844});
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.locator('.fj-bar').waitFor();
   await page.locator('#fj-rings ellipse').first().waitFor();
   assert.equal(await page.locator('#fj-rings ellipse').count(),60);
   assert.equal(await page.locator('.fj-home-folds summary').count(),5);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), 'horizontal overflow '+width);
   assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(8, 8, 8)');
   const anchors=await page.locator('a[href]').evaluateAll(els=>els.map(e=>new URL(e.href).pathname));
   for(const target of targets)assert(anchors.includes(target),target+' missing at '+width);
   const shapes=await page.locator('.fj-home-folds summary').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom}}));
   for(const r of shapes){assert(r.x>=0&&r.right<=width+1, 'nav bounds '+width+' '+JSON.stringify(r));assert(r.bottom<844,'regions above fold '+width)}
   const games=page.locator('details[data-region=games]');
   await games.locator('summary').click();
   await page.locator('body.fj-region-open').waitFor();
   assert(await games.getByRole('link',{name:'Roll Run',exact:true}).isVisible());
   const panel=await games.locator('.fj-region-content').boundingBox();
   assert(panel.x>=0&&panel.x+panel.width<=width+1&&panel.y>=0&&panel.height<=845,'drawer bounds '+width+' '+JSON.stringify(panel));
   assert(await games.locator('.fj-region-close').evaluate(el=>el===document.activeElement));
   await page.keyboard.press('Escape');
   await page.locator('body:not(.fj-region-open)').waitFor();
   assert(await games.locator('summary').evaluate(el=>el===document.activeElement));
   assert.equal(await games.getAttribute('open'),null);
   await page.locator('#fj-start input').fill('Roll Run');
   await page.locator('#fj-start button').click();
   await page.locator('.fj-modal[open]').waitFor();
   assert.equal(await page.locator('#fj-query').inputValue(),'Roll Run');
   await page.locator('#fj-answers .fj-hit').first().waitFor();
   assert.equal(await page.locator('#fj-answers .fj-hit a').first().textContent(),'Roll Run');
   await page.locator('#fj-close').click();
  }
  await page.setViewportSize({width:1280,height:844});
  await page.goto(host+'/services/',{waitUntil:'domcontentloaded'});
  await page.locator('.fj-bar').waitFor();
  assert.equal(await page.locator('.fj-logo').getAttribute('href'),origin+'/');
  assert.equal(await page.locator('.fj-account').getAttribute('href'),origin+'/#account-access');
  await page.locator('.fj-menu').click();
  assert(await page.locator('.fj-group').count()>=6);
  assert.equal(await page.locator('#fj-answers a').filter({hasText:'Roll Run'}).first().getAttribute('href'),origin+'/games/#roll');
  assert.deepEqual(errors,[]);
  console.log('FJ Atlas: five connected regions, thirty destinations, focus trap/dismissal, search, shared menu and hosted links across six viewports PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
