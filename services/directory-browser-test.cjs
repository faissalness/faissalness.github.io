/* Real headless Chromium entry-point test with all remote provider requests blocked. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const MIME={'.html':'text/html;charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.txt':'text/plain','.svg':'image/svg+xml','.png':'image/png'};
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 for(const origin of ['https://faissalness.github.io','https://fj-studio-commerce.jimyass.workers.dev'])for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'}),page=await context.newPage();
  const dataRequests=[],outside=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin){outside.push(u.hostname);return r.abort();}
   const name=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
   if(/\/services\/(?:web|selfhosted)-index\.json$/.test(name))dataRequests.push(name);
   const f=path.resolve(root,name.slice(1));if(!f.startsWith(root+path.sep))return r.abort();
   try{const content=await fs.readFile(f);return r.fulfill({body:content,contentType:MIME[path.extname(f)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'});}
  });
  await page.goto(origin+'/services/');await page.locator('#tool-count').getByText('165 tools',{exact:true}).waitFor();
  assert.equal(await page.locator('#world-tools-panel').isVisible(),false);assert.equal(dataRequests.length,0);
  await page.locator('#search').fill('invoice');await page.locator('#tools button').first().click();await page.locator('#form button[type=submit]').click();
  assert.match(await page.locator('#output').textContent(),/Total: 1875\.00 SEK/);
  await page.getByRole('tab',{name:'World directory'}).click();await page.waitForFunction(()=>document.querySelector('#dir-total').textContent.includes('indexed'));
  assert.equal(await page.locator('#fj-tools-panel').isVisible(),false);assert.equal(dataRequests.length,2);
  assert.match(await page.locator('#dir-total').textContent(),/1,289 indexed|1289 indexed/);
  const visibleCount=width<=720?6:12;assert.equal(await page.locator('.dir-card').count(),visibleCount);
  await page.locator('#dir-kind').selectOption('web');await page.locator('#dir-search').fill('PDF24');
  await page.getByRole('heading',{name:'PDF24 Tools',exact:true}).waitFor();
  const external=page.locator('.dir-card').first().locator('.dir-open');
  assert.equal(await external.getAttribute('href'),'https://tools.pdf24.org/en/');assert.equal(await external.getAttribute('target'),'_blank');assert.match(await external.getAttribute('rel'),/noreferrer/);
  await page.locator('#dir-language').selectOption('sv');await page.locator('#dir-category').selectOption('design');await page.locator('#dir-search').fill('bild');
  assert(await page.locator('.dir-card').count()>0);assert.match(await page.locator('#dir-category').innerText(),/Design & bilder/);
  await page.locator('#dir-language').selectOption('ar');await page.locator('#dir-category').selectOption('maps');await page.locator('#dir-kind').selectOption('');await page.locator('#dir-search').fill('خرائط');
  assert.equal(await page.locator('#world-tools-panel').getAttribute('dir'),'rtl');assert(await page.locator('.dir-card').count()>0);
  await page.locator('#dir-language').selectOption('am');await page.locator('#dir-category').selectOption('language');await page.locator('#dir-kind').selectOption('web');await page.locator('#dir-search').fill('ትርጉም');assert(await page.locator('.dir-card').count()>0);
  await page.locator('#dir-language').selectOption('ja');assert.match(await page.locator('#dir-category').innerText(),/プログラミング/);
  await page.locator('#dir-language').selectOption('en');await page.locator('#dir-clear').click();await page.locator('#dir-kind').selectOption('software');
  assert.match(await page.locator('#dir-count').textContent(),/1,226 results|1226 results/);
  const old=await page.locator('.dir-card').first().getAttribute('data-id');await page.locator('#dir-next').click();assert.notEqual(await page.locator('.dir-card').first().getAttribute('data-id'),old);
  await page.locator('#dir-prev').click();assert.equal(await page.locator('.dir-card').first().getAttribute('data-id'),old);
  await page.locator('#dir-search').fill('<img src=x onerror=alert(1)>');assert.equal(await page.locator('.dir-card').count(),0);assert.equal(await page.locator('#dir-results img').count(),0);
  const size=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert(size.w<=size.v+1,JSON.stringify(size));
  await page.getByRole('tab',{name:'FJ tools',exact:true}).click();assert.equal(await page.locator('#workspace').isVisible(),true);assert.match(page.url(),/#invoice$/);
  await page.goto(origin+'/services/#discover');await page.getByRole('tab',{name:'World directory'}).waitFor();await page.waitForFunction(()=>document.querySelector('#dir-total').textContent.includes('indexed'));assert.equal(await page.locator('#world-tools-panel').isVisible(),true);assert.equal(await page.locator('#fj-tools-panel').isVisible(),false);assert.match(page.url(),/#discover$/);
  const foreign=outside.filter(h=>!['fj-studio-commerce.jimyass.workers.dev','faissalness.github.io','www.gstatic.com'].includes(h));assert.deepEqual(foreign,[],'No directory provider network requests');assert.deepEqual(errors,[]);
  console.log('PASS',origin,width,'built-ins, lazy data, directory direct link, multilingual filters, safe links, pagination and no provider requests');
  await context.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
