const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const host='https://fj-studio-commerce.jimyass.workers.dev',root=path.join(__dirname,'asset-overrides'),repo=path.join(__dirname,'../..');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg'};
(async()=>{const browser=await chromium.launch({...(process.env.FJ_CHROME_PATH?{executablePath:process.env.FJ_CHROME_PATH}:{channel:'chrome'}),headless:true,args:['--no-sandbox']});try{
for(const viewport of [{width:320,height:780},{width:390,height:844},{width:1280,height:800}]){
 const ctxt=await browser.newContext({viewport});const page=await ctxt.newPage();let writes=0,ai=0;const errors=[],dialogs=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
 await page.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname,j=x=>r.fulfill({contentType:'application/json',body:JSON.stringify(x)});
 if(u.hostname==='www.gstatic.com'&&p.includes('firebase-app'))return r.fulfill({contentType:mime['.mjs'],body:'export const getApps=()=>[];export const initializeApp=x=>x;export const getApp=()=>({});'});
 if(u.hostname==='www.gstatic.com'&&p.includes('firebase-auth'))return r.fulfill({contentType:mime['.mjs'],body:"export const getAuth=()=>({});export const onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb({uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-only'}));return ()=>{}};"});
 if(u.origin!==host)return r.abort();
 if(p==='/bot/ask'&&r.request().method()==='POST'){ai++;const b=r.request().postDataJSON();assert.equal(b.consent,true);assert.equal(b.mode,'general');return j({answer:'A molecule contains atoms.',source:'workers-ai',mode:'general',path:null})}
 if(r.request().method()!=='GET'){writes++;return j({error:'Synthetic test refuses writes'});}
 if(p==='/bot/status')return j({ready:true,providers:['workers-ai']});
 if(p==='/studio/status')return j({publicationReady:true,firstPageFree:true,checkoutReady:false,publicationOrigin:'https://fj-studio-public.jimyass.workers.dev',termsText:'Synthetic first page free for 30 days.',termsVersion:'test'});
 if(p==='/museum/exhibits')return j({exhibits:JSON.parse(fs.readFileSync(path.join(__dirname,'gallery-seed.json')))});
 if(p==='/museum/spaces')return j({ready:true,spaces:[1,2,3].map(slotId=>({slotId,status:'available'})),price:{amount:500,currency:'USD'},termDays:30,termsVersion:'test',termsText:'Synthetic $5, 30 days.'});
 if(p==='/museum/my-rentals'||p==='/museum/owner/moderation')return j({rentals:[]});
 const pp=p.endsWith('/')?p+'index.html':p, f=[root,repo].map(base=>path.join(base,pp)).find(x=>fs.existsSync(x)&&fs.statSync(x).isFile());return f?r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:'Not found'});
 });
 const overflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow '+viewport.width+' '+page.url());
 await page.goto(host+'/shop/');await page.locator('#card h2').waitFor();await overflow();
 assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),host+'/shop/');
 assert.equal(await page.getByRole('link',{name:'Request your quote'}).getAttribute('href'),'/custom-sites/');assert.equal(await page.getByRole('link',{name:'Open website builder'}).getAttribute('href'),'/studio/');assert.match(await page.locator('#business-offer').textContent(),/750 SEK.*No payment/s);
 await page.screenshot({path:'/tmp/fj-growth-'+viewport.width+'.png'});
 await page.getByText('Preview example websites',{exact:true}).click();
 await page.getByRole('button',{name:'Trades',exact:true}).click();assert.match(await page.locator('#demo-headline').textContent(),/Built to last/);
 await page.getByRole('button',{name:'Café',exact:true}).click();assert.match(await page.locator('#demo-s3').textContent(),/Pastries/);await overflow();
 await page.screenshot({path:'/tmp/fj-growth-demo-'+viewport.width+'.png',fullPage:true});
 assert.equal(await page.getByRole('link',{name:'Request a website like this'}).getAttribute('href'),'/custom-sites/');
 await page.getByText('Preview example websites',{exact:true}).click();
 await page.getByText('På svenska',{exact:true}).click();assert.equal(await page.locator('#svenska').evaluate(el=>el.open),true);assert.equal(await page.getByRole('link',{name:'Begär offert'}).getAttribute('href'),'/custom-sites/');
 await page.locator('#svenska summary').click();await page.locator('#search').fill('meme');assert.equal(await page.locator('#business-offer').isVisible(),false);await page.locator('#search').fill('');assert.equal(await page.locator('#business-offer').isVisible(),true);await overflow();

 assert.match(await page.locator('#card h2').textContent(),/website/);await page.getByRole('button',{name:'♡ Like'}).click();await page.getByRole('button',{name:'Liked',exact:true}).click();assert.equal(await page.locator('#counter').textContent(),'1 / 1');
 await page.getByRole('button',{name:'Save',exact:true}).click();await page.getByRole('button',{name:'Saved basket'}).click();assert.equal(await page.locator('#counter').textContent(),'1 / 1');
 await page.getByRole('button',{name:'Discover'}).click();await page.locator('#search').fill('meme');assert.match(await page.locator('#card h2').textContent(),/Museum/);await page.locator('#search').fill('');
 await page.getByRole('button',{name:'Create'}).click();await page.locator('#slogan').fill('Example FJ');await page.locator('#save-design').click();assert.equal(await page.locator('#designs').getByRole('button',{name:'Example FJ',exact:true}).count(),1);await overflow();
 const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'fj-garment-design.png');
 await page.goto(host+'/bot/');await page.locator('#ai-control label').waitFor({state:'visible'});await overflow();await page.locator('#question').fill('invoice');await page.locator('#ask button').click();assert.match(await page.locator('#answer').textContent(),/Invoice/i);assert.equal(ai,0);
 await page.getByLabel('General AI',{exact:true}).check();await page.locator('#question').fill('What is a molecule?');await page.locator('#ask button').click();assert.match(await page.locator('#answer').textContent(),/consent/);assert.equal(ai,0);
 await page.locator('#ai-control input').check();await page.locator('#ask button').click();await page.getByText('A molecule contains atoms.').waitFor();assert.equal(ai,1);
 await page.goto(host+'/studio/');await page.locator('#publish-top').click();assert.equal(await page.locator('#copy-published').isVisible(),false);await overflow();
 await page.goto(host+'/museum/');await page.locator('#gallery .frame').first().waitFor();assert.equal(await page.locator('#gallery .frame').count(),25);assert.match(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),/night-city.svg/);await overflow();
 assert.equal(writes,0);assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);
 console.log('PASS '+viewport.width+'px hosted synthetic Shop likes/save/search/design/download, Bot local/consent/general, Studio unpublished copy hidden, Museum 25 slots with skyline, no live writes or dialogs.');await ctxt.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
