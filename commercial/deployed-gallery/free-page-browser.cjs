const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'asset-overrides'),repo=path.resolve(__dirname,'../..');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
(async()=>{
 const {host,pub,fixture,owner}=await import('./studio-fixture.mjs');
 const browser=await chromium.launch(process.env.FJ_CHROME_PATH?{executablePath:process.env.FJ_CHROME_PATH}:{});
 try{
 for(const width of [320,390,1280]){
  const c=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});
  const p=await c.newPage(),{w,e,sql,view}=fixture(1),errors=[];
  p.setDefaultTimeout(6000);p.on('pageerror',x=>errors.push(x.message));
  let user=width===320?owner:'visitor',remoteCalls=0;
  Object.assign(e,{BOT_AI_ENABLED:'true',BOT_FREE_PLAN_REVIEWED:'true',AI:{run:async(_,opt)=>{
   remoteCalls++;
   const context=JSON.stringify(opt.messages);
   if(!context.includes('Bageri Åland')||context.includes('private-draft')||context.includes('public FJ catalog'))errors.push('wrong AI scope');
   return {choices:[{message:{content:'Local fixture reply'},finish_reason:'stop'}]};
  }}});
  await c.route('**/*',async r=>{
   const q=r.request(),url=new URL(q.url()),s=url.pathname;
   const js=body=>r.fulfill({body,contentType:'text/javascript'});
   const reply=async res=>r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
   if(url.hostname==='www.gstatic.com'&&s.endsWith('firebase-app.js'))return js('export const initializeApp=x=>x,getApp=()=>({}),getApps=()=>[];');
   if(url.hostname==='www.gstatic.com'&&s.endsWith('firebase-auth.js'))return js('export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb('+ (user?"{emailVerified:true,uid:'fixture',getIdToken:async()=>'"+user+"'}":"null")+');');
   if(url.origin===pub)return reply(await view(s.split('/').at(-1)));
   if(url.origin!==host){errors.push('unexpected origin');return r.abort()}
   if(s==='/firebase-config.js')return js('export const firebaseConfig={};');
   if(['/studio/status','/studio/publish','/bot/status','/bot/ask'].includes(s)){
    return reply(await w.fetch(new Request(url,{headers:q.headers(),method:q.method(),body:q.postData()||undefined}),e));
   }
   const n=(s.endsWith('/')?s+'index.html':s).slice(1);
   if(q.method()!=='GET'||!/^((studio|bot)\/[\w.-]+|inline-dialog\.(mjs|css)|fj-shell\.mjs|fj\.css|favicon\.svg|guide\/guide\.mjs|services\/(catalog|extra|creative)\.mjs)$/.test(n)){errors.push(s);return r.abort()}
   const a=path.join(root,n),f=fs.existsSync(a)?a:path.join(repo,n);
   return r.fulfill({contentType:mime[path.extname(f)],body:fs.readFileSync(f)});
  });
  await p.goto(host+'/studio/');
  await p.click('.steps [data-step="details"]');await p.fill('#name','Bageri Åland');
  await p.click('.steps [data-step="content"]');await p.locator('details').filter({has:p.locator('#notes')}).locator('summary').click();
  await p.fill('#notes','private-draft');
  await p.click('#publish-top');await p.waitForFunction(()=>document.querySelector('#publish-slug').value.length>1);
  await p.click('#assistant-options summary');await p.fill('#bot-name','Mira');
  assert(await p.isHidden('#paid-consent'));assert(await p.isDisabled('#publish'));
  await p.check('#accept-terms');await p.click('#publish');
  await p.locator('dialog.fj-choice button').first().click();
  await p.waitForSelector('#published-link:visible');
  const link=await p.getAttribute('#published-link','href');assert(link.startsWith(pub+'/s/'));
  const [site]=await Promise.all([c.waitForEvent('page'),p.click('#published-link')]);
  await site.waitForSelector('h1');assert.equal(await site.innerText('h1'),'Bageri Åland');
  assert(!(await site.content()).includes('private-draft'));
  assert.equal(sql.prepare('SELECT count(*) AS n FROM merchant_orders').get().n,0);
  const [chat]=await Promise.all([c.waitForEvent('page'),site.click('a[href*="/bot/?site="]')]);
  chat.on('pageerror',x=>errors.push(x.message));
  await chat.waitForSelector('#ai-control input');
  await chat.waitForFunction(()=>document.querySelector('#welcome h1')?.textContent==='Mira');
  await chat.fill('#question','About');await chat.locator('#ask [type=submit]').click();
  await chat.waitForFunction(()=>document.querySelector('#answer').innerText.includes('Bageri Åland'));
  assert(!(await chat.innerText('#answer')).includes('private-draft'));
  assert.equal(await chat.evaluate(()=>localStorage.getItem('fj.bot.chats.v1')),null);
  assert.equal(remoteCalls,0);
  await chat.check('[value="chat"]');await chat.check('#ai-control input');
  await chat.fill('#question','What does this business do?');
  await chat.locator('#ask [type=submit]').click();
  await chat.waitForFunction(()=>document.querySelector('#answer').innerText.includes('Local fixture reply'));
  assert.equal(remoteCalls,1);
  assert.equal(await chat.evaluate(()=>localStorage.getItem('fj.bot.chats.v1')),null);
  await p.click('#publish-refresh');await p.waitForSelector('#independent[open]');
  assert(await p.isDisabled('#publish'));assert(await p.isVisible('#published-link'));
  const download=async selector=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);return d.path()};
  await p.check('#export-link');
  const zip=await download('#site-package'),html=await download('#export');
  execFileSync('python3',['-c',"import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.namelist()==['index.html']; h=z.read('index.html');assert h==open(sys.argv[2],'rb').read() and b'private-draft' not in h and 'Åland' in h.decode() and b'/bot/' in h and b'/bot/?site' not in h",zip,html]);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  user=null;await p.reload();await p.click('#publish-top');await p.waitForSelector('#signin:visible');
  assert(await p.isDisabled('#publish'));assert(await p.isHidden('#published-link'));
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'Studio UI → real local Worker and DB → renderer → URL, consent, quota fallback, ZIP parity, signed-out boundary, tenant answers and opt-in mock AI');
  await c.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
