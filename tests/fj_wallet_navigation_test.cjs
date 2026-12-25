const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const source=path.dirname(__dirname),root=process.env.FJ_ASSET_ROOT||source,origin='https://fj-studio-commerce.jimyass.workers.dev';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const width of [320,390,851,1031,1280]){
   const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await context.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();let p=u.pathname.replace(/^\//,'')||'index.html';if(p.endsWith('/'))p+='index.html';try{let body;try{body=await fs.readFile(path.join(root,p))}catch(e){if(!p.startsWith('coin/'))throw e;body=await fs.readFile(path.join(source,'commercial/deployed-gallery/asset-overrides',p))}return r.fulfill({body,contentType:mime[path.extname(p)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}});
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.locator('.fj-wallet').waitFor();
   assert.match(await page.locator('#hub-title').textContent(),/Wallet/);
   assert.deepEqual(await page.locator('.fj-shortcuts a').evaluateAll(a=>a.map(x=>x.textContent.trim())),['Tools','Build a site','Shop','Play','Wallet','Ask FJ']);
   assert.equal(await page.locator('.fj-wallet').getAttribute('href'),'/wallet/');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' homepage overflow');
   const header=await page.locator('.fj-row').boundingBox(),wallet=await page.locator('.fj-wallet').boundingBox();assert(wallet.x>=0&&wallet.x+wallet.width<=width+1);assert(header.x+header.width<=width+1);
   await page.click('.fj-menu');await page.locator('.fj-modal').waitFor();const group=page.locator('.fj-group').filter({has:page.getByRole('heading',{name:'Wallet',exact:true})});
   assert.equal(await group.getByRole('link',{name:'FJ Wallet',exact:true}).getAttribute('href'),'/wallet/');assert.equal(await group.getByRole('link',{name:'FJ Coin lab',exact:true}).getAttribute('href'),'/coin/');
   await page.fill('#fj-query','fj coin lab');assert.equal(await page.locator('#fj-answers .fj-hit').first().locator('a').textContent(),'FJ Coin lab');
   await page.fill('#fj-query','sepolia wallet');assert.equal(await page.locator('#fj-answers .fj-hit').first().locator('a').textContent(),'FJ Wallet');
   await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('.fj-menu').getAttribute('aria-expanded')==='false');
   await page.goto(origin+'/services/',{waitUntil:'domcontentloaded'});await page.locator('.fj-wallet').waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' service overflow');
   // Both destinations must exist on the final integrated build. No external wallet/account or real money action is taken.
   if(process.env.FJ_WALLET_NAV_ONLY!=='1')for(const route of ['/wallet/','/coin/']){
    const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200,route+' route missing');await page.locator('h1').first().waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+route+' overflow');
   }
   assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS: Wallet homepage placement, desktop/mobile navigation, keyboard Explore, searchable safe Coin lab, no overflow at 320/390/851/1031/1280.'+(process.env.FJ_WALLET_NAV_ONLY==='1'?' Destination route tests deferred to integrated build.':' Both actual destination routes passed.'));
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
