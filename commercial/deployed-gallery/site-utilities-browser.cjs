const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{chromium}=require('playwright');
const repo=path.resolve(__dirname,'../..'),assets=path.join(__dirname,'asset-overrides');
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
(async()=>{
 const {fixture,project,host,pub}=await import('./studio-fixture.mjs');
 const {publicProject}=await import('./asset-overrides/studio/studio.js');
 const draft={...project,name:'Café Nord',tagline:'Menu',description:'Welcome',contact:'public@example.com',phone:'+46701234567',location:'Borås Sweden',currency:'SEK',blocks:[{title:'Coffee',body:'Fresh',price:'35'}],utilities:{saveContact:true,sharePage:true,printFriendly:true,directions:true}};
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fj-site-utilities-'));
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},acceptDownloads:true}),page=await context.newPage();
  const f=fixture(),outside=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  assert.equal((await f.publish('alice','cafe',{project:publicProject(draft)})).status,200);
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url()),s=u.pathname;
   if(u.origin===pub&&s==='/s/cafe'){
    const a=await f.view('cafe');return r.fulfill({status:a.status,headers:Object.fromEntries(a.headers),body:await a.text()});
   }
   if(u.origin===host&&s==='/site-share/'){
    const a=await f.w.fetch(new Request(u),f.e);return r.fulfill({status:a.status,headers:Object.fromEntries(a.headers),body:await a.text()});
   }
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return r.fulfill({contentType:'text/javascript',body:'export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];'});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return r.fulfill({contentType:'text/javascript',body:'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb(null);'});
   if(u.origin!==host){outside.push(u.url||u.href);return r.abort();}
   if(s==='/firebase-config.js')return r.fulfill({contentType:'text/javascript',body:'export const firebaseConfig={};export const ownerUid="owner";'});
   if(s.startsWith('/owner-content/'))return r.fulfill({status:404});
   if(s.startsWith('/studio/')&&s.endsWith('/status'))return r.fulfill({json:{publicationReady:true,firstPageFree:true}});
   let file=s.slice(1)||'index.html';if(file.endsWith('/'))file+='index.html';try{let data;try{data=await fs.readFile(path.join(assets,file))}catch{data=await fs.readFile(path.join(repo,file))}return r.fulfill({body:data,contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404})}
  });
  await page.goto(pub+'/s/cafe');
  await page.getByRole('link',{name:'Save contact',exact:true}).waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Save contact',exact:true}).click()]);
  assert.equal(download.suggestedFilename(),'contact.vcf');
  const card=await fs.readFile(await download.path(),'utf8');assert.match(card,/FN:Café Nord/);assert.match(card,/EMAIL;TYPE=INTERNET:public@example.com/);assert.doesNotMatch(card,/alice|private|Borås/);
  const sx=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert(sx.w<=sx.v+1,JSON.stringify(sx));
  await page.emulateMedia({media:'print'});assert.equal(await page.locator('.site-utilities').isVisible(),false);assert.equal(await page.getByText('35 SEK',{exact:true}).isVisible(),true);assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');await page.emulateMedia({media:'screen'});
  const [share]=await Promise.all([context.waitForEvent('page'),page.getByRole('link',{name:'Share / QR',exact:true}).click()]);
  await share.getByRole('link',{name:'Save QR',exact:true}).waitFor();
  assert.equal(await share.locator('input[readonly]').inputValue(),pub+'/s/cafe');assert.match(await share.getByRole('link',{name:'Open map',exact:true}).getAttribute('href'),/^https:\/\/www\.openstreetmap\.org\/search\?query=Bor%C3%A5s%20Sweden$/);
  await share.waitForFunction(()=>{const img=document.querySelector('img.qr');return img?.complete&&img.naturalWidth>0;});const png=path.join(dir,'qr-'+width+'.png');await share.locator('img.qr').screenshot({path:png});
  const decode=spawnSync('python3',['-c','import sys;from qr_decoder import decode_qr_image;print(decode_qr_image(sys.argv[1],version=6,ec_level="M"))',png],{cwd:repo,encoding:'utf8'});assert.equal(decode.status,0,decode.stderr);assert.equal(decode.stdout.trim(),pub+'/s/cafe');
  const [qrdl]=await Promise.all([share.waitForEvent('download'),share.getByRole('link',{name:'Save QR',exact:true}).click()]);
  assert.equal(qrdl.suggestedFilename(),'website-qr.svg');assert.match(await fs.readFile(await qrdl.path(),'utf8'),/^<svg xmlns=/);
  const shareSize=await share.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert(shareSize.w<=shareSize.v+1);
  await share.close();
  await page.goto(host+'/studio/');
  await page.locator('#theme-gallery button').first().waitFor();
  await page.getByRole('button',{name:'Content',exact:true}).click();
  await page.getByText('Visitor tools',{exact:true}).click();
  assert.equal(await page.locator('#utility-saveContact').isChecked(),false);
  for(const k of ['saveContact','sharePage','printFriendly','directions'])await page.locator('#utility-'+k).check();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('fj.studio.v1'))?.utilities?.directions===true);
  await page.reload();await page.getByRole('button',{name:'Content',exact:true}).click();await page.getByText('Visitor tools',{exact:true}).click();
  for(const k of ['saveContact','sharePage','printFriendly','directions'])assert.equal(await page.locator('#utility-'+k).isChecked(),true,k);
  await page.locator('#utility-sharePage').uncheck();
  assert(!Object.hasOwn(JSON.parse(await page.evaluate(()=>localStorage.getItem('fj.studio.v1'))).utilities,'sharePage'));
  assert.deepEqual(outside,[],'No provider calls');assert.deepEqual(errors,[]);
  console.log('PASS',width,'Studio draft toggles persist; hosted vCard download, static print, exact share QR decoded independently, no provider calls');
  await context.close();
 }
 }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exit(1)});
