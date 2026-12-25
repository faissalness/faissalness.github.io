const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'asset-overrides'),repo=path.resolve(__dirname,'../..'),host='https://fj-studio-commerce.jimyass.workers.dev',publicationOrigin='https://example.pages.dev';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[],dialogs=[],posts=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
  const rows=[{slug:'paid-site',name:'Paid website',url:publicationOrigin+'/s/paid-site',visibility:'public',visibilityRevision:0,canRestore:false,canUnpublish:true,billing:'annual',state:'published',hostingExpiresAt:9999999999},{slug:'expired-site',name:'Expired website',url:null,visibility:'public',visibilityRevision:5,canRestore:false,canUnpublish:true,billing:'annual',state:'expired',hostingExpiresAt:1}];
  let signed=true,assistantActive=true,siteReads=0,stale=true;
  await context.route('**/*',async r=>{const u=new URL(r.request().url()),s=u.pathname,q=r.request();
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return r.fulfill({contentType:'text/javascript',body:'export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];'});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return r.fulfill({contentType:'text/javascript',body:'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb('+ (signed?'{emailVerified:true,uid:"fixture",getIdToken:async()=>"test"}':'null') +');'});
   if(u.origin!==host)return r.abort();
   if(s==='/firebase-config.js')return r.fulfill({contentType:'text/javascript',body:'export const firebaseConfig={};'});
   if(s==='/studio/status')return r.fulfill({json:{publicationReady:true,firstPageFree:true,ownerPublishing:false,requiresReview:false,review:null,termsVersion:'v1',termsText:'Make this page public. Capacity limits apply.',publicationOrigin,assistantPages:[]}});
   if(s==='/studio/sites'){assert.equal(q.headers().authorization,'Bearer test');if(q.method()==='GET'){siteReads++;return r.fulfill({json:{sites:rows}})}
    const data=q.postDataJSON();posts.push(data);const row=rows.find(x=>x.slug===data.slug);assert(row);assert.equal(data.confirm,true);assert.equal(data.visibilityRevision,row.visibilityRevision);
    if(data.operation==='restore'&&stale){stale=false;row.visibilityRevision++;return r.fulfill({status:409,json:{error:'Visibility changed'}})}
    row.visibility=data.operation==='unpublish'?'hidden':'public';row.visibilityRevision++;row.canUnpublish=row.visibility==='public';row.canRestore=row.visibility==='hidden'&&row.state==='published';row.url=row.visibility==='public'&&row.state==='published'?publicationOrigin+'/s/'+row.slug:null;return r.fulfill({json:{site:row}});
   }
   if(s==='/studio/export-bot'){assert.equal(u.searchParams.get('siteKey'),'github-external-site');assert.equal(q.headers().authorization,'Bearer test');if(q.method()==='GET')return r.fulfill({json:{id:assistantActive?'x_'+'a'.repeat(32):null,revision:assistantActive?2:3,name:'External assistant'}});const data=q.postDataJSON();posts.push(data);assert.deepEqual(data,{operation:'disable',confirm:true,revision:2});assistantActive=false;return r.fulfill({json:{id:null,revision:3,name:''}})}
   if(s.startsWith('/owner-content/'))return r.fulfill({status:404,body:'Not found'});
   if(q.method()!=='GET')throw Error('Unexpected request '+s);
   let file=s.replace(/^\//,'')||'index.html';if(file.endsWith('/'))file+='index.html';try{let buf;try{buf=await fs.readFile(path.join(root,file))}catch{buf=await fs.readFile(path.join(repo,file))}return r.fulfill({body:buf,contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404,body:'Not found'})}
  });
  await page.goto(host+'/studio/');await page.locator('#theme-gallery button').first().waitFor();assert.equal(siteReads,0);
  await page.click('#my-websites>summary');await page.getByText('Paid website',{exact:true}).waitFor();assert.equal(siteReads,1);
  const card=page.locator('.site-manager-card').filter({hasText:'Paid website'});
  assert.equal(await card.getByRole('link',{name:'Open website'}).getAttribute('href'),publicationOrigin+'/s/paid-site');
  await card.getByRole('button',{name:'Unpublish Paid website'}).click();await page.locator('dialog.fj-choice').waitFor();
  assert.match(await page.locator('dialog.fj-choice').innerText(),/does not cancel/);
  await page.locator('dialog.fj-choice button').last().click();assert.equal(posts.length,0);
  await card.getByRole('button',{name:'Unpublish Paid website'}).click();await page.locator('dialog.fj-choice button').first().click();await card.getByText('Hidden',{exact:true}).waitFor();assert.equal(posts.length,1);assert.equal(await card.getByRole('link',{name:'Open website'}).count(),0);
  await card.getByRole('button',{name:'Restore Paid website'}).click();await page.locator('dialog.fj-choice button').first().click();await page.waitForFunction(()=>document.querySelector('#sites-status').textContent.includes('Refreshed'));assert.equal(posts.length,2);
  await card.getByRole('button',{name:'Restore Paid website'}).click();await page.locator('dialog.fj-choice button').first().click();await card.getByText('Live',{exact:true}).waitFor();assert.equal(posts[2].visibilityRevision,2);
  const expired=page.locator('.site-manager-card').filter({hasText:'Expired website'});await expired.getByRole('button',{name:'Unpublish Expired website'}).click();await page.locator('dialog.fj-choice button').first().click();await page.waitForFunction(()=>document.querySelector('#sites-status').textContent==='Website hidden.');assert.equal(await expired.getByRole('button',{name:'Restore Expired website'}).count(),0);
  await page.click('.site-external>summary');await page.click('#external-bot-manager>summary');await page.selectOption('#assistant-provider','github');await page.fill('#assistant-site','external-site');await page.click('#assistant-find');await page.waitForSelector('#assistant-disable:visible');
  await page.click('#assistant-disable');await page.locator('dialog.fj-choice button').first().click();await page.waitForFunction(()=>document.querySelector('#assistant-manager-status').textContent.includes('website itself is unchanged'));assert.equal(await page.isHidden('#assistant-disable'),true);assert.equal(posts.length,5);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));signed=false;await page.reload();await page.click('#my-websites>summary');await page.waitForSelector('#sites-signin:visible');assert.equal(await page.locator('.site-manager-card').count(),0);
  assert.match(await page.getAttribute('#sites-signin','href'),/sites%3D1$/);assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS: authenticated lazy website list, explicit cancel/unpublish/restore, CAS conflict refresh, expired hide, annual billing notice, external scoped assistant disable, sign-in return, 320/390/1280; no provider mutations.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
