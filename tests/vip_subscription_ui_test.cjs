const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.resolve(__dirname,'..'),canonical='https://fj-studio-commerce.jimyass.workers.dev',legacy='https://faissalness.github.io',host='https://fj-vip09-stripe.jimyass.workers.dev';
const offer={offer:true,available:true,used:false,inline:false,price:{amount:9900,currency:'USD',interval:'year'},termsVersion:'vip-annual-usd99-v1',seller:{name:'FJ',supportEmail:'fj.ethio@gmail.com',address:'Synthetic seller fixture only'}};
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});page.setDefaultTimeout(5000);
  let mode='offer',origin=canonical,checkouts=0,redirects=0,starts=0;let sent,errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),p=u.pathname,m=r.request().method();
   if(u.hostname==='www.gstatic.com'){
    let body='';
    if(p.endsWith('firebase-app.js'))body='export function getApp(){return {}}';
    if(p.endsWith('firebase-auth.js'))body='export function getAuth(){return {}}; export function onAuthStateChanged(a,cb){cb({uid:"synthetic-buyer",emailVerified:true,getIdToken:async()=>"mock-token"});}';
    return r.fulfill({contentType:'application/javascript',body});
   }
   if(u.origin===host){
    const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization,content-type'};
    if(m==='OPTIONS')return r.fulfill({status:204,headers});
    assert.equal(r.request().headers().authorization,'Bearer mock-token');
    if(p==='/start'){starts++;return r.fulfill({headers,json:mode==='old'?{offer:true,used:false}:mode==='wrong'?{...offer,price:{...offer.price,amount:9999900}}:offer})}
    if(p==='/checkout'){checkouts++;sent=r.request().postDataJSON();return r.fulfill({headers,json:{url:mode==='evil'?'https://checkout.stripe.com.evil.example/c/pay/test':'https://checkout.stripe.com/c/pay/cs_live_fixture'}})}
    throw Error('Forbidden billing request '+p);
   }
   if(u.origin==='https://checkout.stripe.com'){redirects++;return r.fulfill({contentType:'text/html',body:'<h1>Synthetic hosted checkout only</h1>'})}
   if(u.origin!==origin)return r.abort();
   if(p==='/app.js')return r.fulfill({contentType:'application/javascript',body:'document.querySelector("#private-home").hidden=false;document.querySelector("#human-gate").hidden=true;document.body.classList.remove("auth-pending")'});
   if(p==='/jim-yass-06-entry.js'||p==='/fj-shell.mjs')return r.fulfill({contentType:'application/javascript',body:''});
   let f=path.join(root,p);if(p.endsWith('/'))f=path.join(f,'index.html');
   if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404});
   return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/javascript'});
  });
  const button=page.getByRole('button',{name:'Proceed to checkout'});
  await page.goto(canonical+'/vip-09/');await button.waitFor();assert.equal(checkouts,0);assert(await button.isDisabled());
  assert.equal(await page.getByText('$99 USD / year',{exact:true}).count(),1);
  assert(!await page.getByText('Synthetic seller fixture only',{exact:false}).isVisible());
  await page.getByText('ⓘ Terms & seller').click();assert(await page.getByText('Synthetic seller fixture only',{exact:false}).isVisible());
  assert(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'));
  mode='evil';await page.locator('#vip-consent').check();await button.click();await page.getByText('Checkout could not be verified. No payment made here.').waitFor();
  assert.equal(checkouts,1);assert.equal(redirects,0);assert.deepEqual(sent,{code:'',accepted:true,termsVersion:'vip-annual-usd99-v1'});assert(await button.isDisabled());
  mode='wrong';await page.reload();await page.getByText('New subscriptions are unavailable here. Existing members can still manage their access.').waitFor();assert.equal(await button.count(),0);assert.equal(checkouts,1);
  mode='old';await page.reload();await page.getByText('New subscriptions are unavailable here. Existing members can still manage their access.').waitFor();assert.equal(await button.count(),0);
  mode='offer';origin=legacy;await page.goto(legacy+'/vip-09/');await page.getByText('New subscriptions are unavailable here. Existing members can still manage their access.').waitFor();assert.equal(await button.count(),0);assert.equal(checkouts,1);
  origin=canonical;await page.goto(canonical+'/vip-09/');await button.waitFor();await page.locator('#vip-promo').fill('synthetic-promo');await page.locator('#vip-consent').check();await button.click();await page.getByText('Synthetic hosted checkout only').waitFor();
  assert.equal(checkouts,2);assert.equal(redirects,1);assert.deepEqual(sent,{code:'synthetic-promo',accepted:true,termsVersion:'vip-annual-usd99-v1'});assert.equal(starts,5);assert.deepEqual(errors,[]);
  console.log('VIP annual browser PASS '+width+': canonical exact offer/consent, promo, malicious URL denied, legacy/old/wrong-price offers blocked, mock checkout only');
  await page.close();
 }}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
