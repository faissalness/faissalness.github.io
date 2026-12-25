const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const repo=path.resolve(__dirname,'../..'),assets=path.join(__dirname,'asset-overrides');
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
(async()=>{
 const {fixture,project,host,pub}=await import('./studio-fixture.mjs');
 const {publicProject,createPage}=await import('./asset-overrides/studio/studio.js');
 const draft={...project,notes:'PRIVATE',calendarEvent:{title:'Coffee, brunch',date:'2027-03-26',allDay:false,time:'12:30',timeZone:'Europe/Stockholm',minutes:60,stamp:'20261225T084530Z'}};
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const width of [320,390,1280]){
  const context=await b.newContext({viewport:{width,height:844},acceptDownloads:true}),page=await context.newPage(),out=[],errors=[],f=fixture();
  page.on('pageerror',e=>errors.push(e.message));
  assert.equal((await f.publish('alice','calendar',{project:publicProject(draft)})).status,200);
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url()),s=u.pathname;
   if(u.origin===pub&&s==='/s/calendar'){const res=await f.view('calendar');return r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});}
   if(u.origin==='https://calendar.pages.dev'&&s==='/')return r.fulfill({contentType:'text/html',body:createPage(draft,false)});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return r.fulfill({contentType:'text/javascript',body:'export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];'});
   if(u.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return r.fulfill({contentType:'text/javascript',body:'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb(null);'});
   if(u.origin!==host){out.push(u.href);return r.abort();}
   if(s==='/firebase-config.js')return r.fulfill({contentType:'text/javascript',body:'export const firebaseConfig={};export const ownerUid="owner";'});
   if(s.startsWith('/owner-content/'))return r.fulfill({status:404});
   if(s.startsWith('/studio/')&&s.endsWith('/status'))return r.fulfill({json:{publicationReady:true,firstPageFree:true}});
   let file=s.slice(1)||'index.html';if(file.endsWith('/'))file+='index.html';try{let data;try{data=await fs.readFile(path.join(assets,file))}catch{data=await fs.readFile(path.join(repo,file))}return r.fulfill({body:data,contentType:mime[path.extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404})}
  });
  for(const url of [pub+'/s/calendar','https://calendar.pages.dev/']){
   await page.goto(url);const link=page.getByRole('link',{name:'Add to calendar',exact:true});await link.waitFor();
   const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);assert.equal(download.suggestedFilename(),'event.ics');
   const file=await fs.readFile(await download.path(),'utf8');assert.match(file,/DTSTART:20270326T113000Z\r\nDTEND:20270326T123000Z/);assert.doesNotMatch(file,/PRIVATE|alice|ATTENDEE/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),url);
  }
  await page.goto(host+'/studio/');await page.locator('#theme-gallery button').first().waitFor();
  await page.getByRole('button',{name:'Content',exact:true}).click();
  await page.getByText('Visitor tools',{exact:true}).click();
  assert.equal(await page.locator('#calendar-fields').isVisible(),false);
  await page.locator('#calendar-enabled').check();await page.locator('#calendar-title').fill('Open house');
  await page.locator('#calendar-date').fill('2027-08-03');await page.locator('#calendar-all-day').check();
  await page.getByText('Ready to publish.',{exact:true}).waitFor();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('fj.studio.v1'))?.calendarEvent?.allDay===true);
  await page.reload();await page.getByRole('button',{name:'Content',exact:true}).click();await page.getByText('Visitor tools',{exact:true}).click();
  assert.equal(await page.locator('#calendar-enabled').isChecked(),true);assert.equal(await page.locator('#calendar-title').inputValue(),'Open house');assert.equal(await page.locator('#calendar-timed').isVisible(),false);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Studio layout');
  await page.locator('#calendar-enabled').uncheck();assert(!Object.hasOwn(JSON.parse(await page.evaluate(()=>localStorage.getItem('fj.studio.v1'))),'calendarEvent'));
  assert.deepEqual(out,[]);assert.deepEqual(errors,[]);console.log('PASS',width,'hosted and static .ics, compact opt-in, persisted/removed draft, no external traffic');await context.close();
 }}finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
