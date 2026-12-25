const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'asset-overrides'),origin='https://fj-studio-commerce.jimyass.workers.dev',route='/museum/nft-studio/';
const mime={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const csp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'";
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},acceptDownloads:true}),page=await context.newPage(),errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Native dialog');d.dismiss()});
  await context.route('**/*',async r=>{const u=new URL(r.request().url()),s=u.pathname;network.push([r.request().method(),s]);if(u.origin!==origin||r.request().method()!=='GET'||(!s.startsWith(route)&&s!=='/favicon.svg'))return r.abort();
   let relative=s.slice(1);if(relative.endsWith('/'))relative+='index.html';try{return r.fulfill({body:await fs.readFile(path.join(root,relative)),contentType:mime[path.extname(relative)]||'application/octet-stream',headers:relative.endsWith('index.html')?{'Content-Security-Policy':csp}:{}})}catch{return r.fulfill({status:404,body:'Not found'})}
  });
  const response=await page.goto(origin+route);assert.equal(response.status(),200);assert(await page.isDisabled('#metadata'));assert(await page.isDisabled('#save-art'));assert.match(await page.locator('h1').textContent(),/NFT Studio/);
  const image=async(type,w=1600,h=900)=>Buffer.from(await page.evaluate(({type,w,h})=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#182a3a';x.fillRect(0,0,w,h);x.fillStyle='#eee';x.fillRect(10,10,w/2,h/2);return c.toDataURL(type).split(',')[1]},{type,w,h}),'base64');
  const upload=(buffer,mimeType,name)=>page.locator('#artwork').setInputFiles({buffer,mimeType,name});
  await upload(await image('image/png'),'image/png','original.png');await page.waitForSelector('#preview-image:visible');assert.match(await page.locator('#file-name').textContent(),/1080 × 608/);assert(await page.isDisabled('#metadata'));
  await page.fill('#name','My <img> art');await page.fill('#description','Original geometric design.');assert(await page.isDisabled('#metadata'));await page.check('#rights');assert(!await page.isDisabled('#metadata'));assert(!await page.isDisabled('#save-art'));
  const [json]=await Promise.all([page.waitForEvent('download'),page.click('#metadata')]);const meta=JSON.parse(await fs.readFile(await json.path(),'utf8'));assert.deepEqual(Object.keys(meta),['name','description','image']);assert.equal(meta.name,'My <img> art');assert.match(meta.image,/^data:image\/png;base64,/);assert(!await page.locator('#preview-name img').count());assert.equal(await page.locator('#preview-name').textContent(),'My <img> art');
  const [art]=await Promise.all([page.waitForEvent('download'),page.click('#save-art')]);assert.deepEqual(await fs.readFile(await art.path()),Buffer.from(meta.image.split(',')[1],'base64'));assert.match(await page.locator('#status').textContent(),/original is unchanged/);
  await page.uncheck('#rights');assert(await page.isDisabled('#metadata'));await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),'image/png','fake.png');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('valid, non-animated'));assert(await page.isHidden('#preview-image'));assert(await page.isDisabled('#metadata'));
  await upload(Buffer.alloc(8*1024*1024+1),'image/png','oversized.png');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('under 8 MB'));
  await upload(await image('image/jpeg',600,400),'image/jpeg','original.jpg');await page.waitForSelector('#preview-image:visible');assert.equal(await page.isChecked('#rights'),false);
  await upload(await image('image/webp',600,400),'image/webp','original.webp');await page.waitForSelector('#preview-image:visible');assert.equal(await page.isChecked('#rights'),false);await page.click('#remove');assert(await page.isHidden('#preview-image'));assert(await page.isDisabled('#save-art'));
  await page.locator('.readiness>summary').click();assert.match(await page.locator('.readiness').innerText(),/explicit NFT-specific merchant approval/);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow');
  assert.equal(await page.evaluate(()=>localStorage.length),0);assert(network.every(([method,s])=>method==='GET'&&(s.startsWith(route)||s==='/favicon.svg')));assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS: local-only NFT Studio at 320/390/1280; PNG/JPG/WebP, resizing, rights gate, exact JSON+PNG bytes, hostile and oversized file rejection, safe text, no storage or network upload, no browser dialogs.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
