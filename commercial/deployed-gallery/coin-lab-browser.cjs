const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const coin=path.join(__dirname,'asset-overrides/coin');
const mime={'.html':'text/html','.mjs':'text/javascript','.css':'text/css'};
const csp="default-src 'none'; script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'";
(async()=>{
 let delayMiner=false;
 const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),n=u.pathname==='/coin/'?'index.html':u.pathname.startsWith('/coin/')?u.pathname.slice(6):'';
  if(!['index.html','coin.css','coin.mjs','ledger.mjs','miner.mjs'].includes(n)){res.writeHead(404);res.end();return}
  if(delayMiner&&n==='miner.mjs')await new Promise(r=>setTimeout(r,700));
  res.writeHead(200,{'Content-Type':mime[path.extname(n)],'Content-Security-Policy':csp});res.end(await fs.readFile(path.join(coin,n)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.FJ_CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844}}),page=await context.newPage(),out=[],errors=[],workers=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('worker',w=>workers.push(w));
  await context.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();out.push(r.request().url());return r.abort()});
  await page.goto(origin+'/coin/');const start=page.getByRole('button',{name:'Start',exact:true});await start.waitFor();await page.waitForFunction(()=>!document.querySelector('#start').disabled);
  assert.equal(workers.length,0);assert.equal(await page.locator('#balance').textContent(),'0');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  for(let i=0;i<12&&await page.locator('#balance').textContent()==='0';i++){await start.click();await page.waitForFunction(()=>!document.querySelector('#start').disabled);}
  assert.equal(await page.locator('#balance').textContent(),'5');assert(workers.length>=1);
  await page.getByRole('button',{name:'Verify ledger'}).click();await page.getByText('Every recorded hash and reward verified.').waitFor();
  await page.reload();await page.waitForFunction(()=>!document.querySelector('#start').disabled);assert.equal(await page.locator('#balance').textContent(),'5');
  delayMiner=true;
  // Simulate a hidden tab, which must terminate the active worker and never continue mining.
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.querySelector('#start').click();});
  await page.waitForFunction(()=>!document.querySelector('#stop').disabled);await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  const stopped=await page.locator('#balance').textContent();await page.waitForTimeout(2700);assert.equal(await page.locator('#balance').textContent(),stopped);
  delayMiner=false;await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
  await page.getByRole('button',{name:'Reset lab'}).click();await page.getByRole('button',{name:'Clear test ledger'}).click();await page.waitForFunction(()=>document.querySelector('#balance').textContent==='0');
  assert.deepEqual(out,[]);assert.deepEqual(errors,[]);console.log('PASS',width,'explicit local proof, reload, verification, hidden stop, reset, no outside requests');await context.close();
 }
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(err=>{console.error(err);process.exit(1)});
