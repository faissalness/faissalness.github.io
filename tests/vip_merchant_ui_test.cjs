const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),assert=require("assert");
const root=path.resolve(__dirname,"..");
const origin="https://faissalness.github.io";
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(5000);
 let mode="owner",checks=0,malformed=false;
 const uid=fs.readFileSync(path.join(root,"firebase-config.js"),"utf8").match(/ownerUid\s*=\s*"([^"]+)"/)[1];
 await page.route("**/*",async route=>{
 const u=new URL(route.request().url()),p=u.pathname,m=route.request().method();
 if(u.hostname==="www.gstatic.com"){
  let body="";
  if(p.endsWith("firebase-app.js"))body="export function getApp(){return {}}";
  if(p.endsWith("firebase-auth.js"))body="export function getAuth(){return {}}; export function onAuthStateChanged(a,cb){cb("+JSON.stringify(mode==="signedout"?null:{uid:mode==="owner"||mode==="unverified"?uid:"other",emailVerified:mode!=="unverified"})?.replace(/}$/,',getIdToken:async()=> "mock-token"}')+");}";
  return route.fulfill({contentType:"application/javascript",body});
 }
 if(u.hostname==="fj-vip09-stripe.jimyass.workers.dev"){
  const headers={"access-control-allow-origin":origin,"access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"authorization,content-type"};
  if(m==="OPTIONS")return route.fulfill({status:204,headers});
  if(p==="/merchant-readiness"){checks++;assert.equal(m,"POST");assert.equal(route.request().headers().authorization,"Bearer mock-token");return route.fulfill({headers,json:malformed?{charges_enabled:"true"}:{charges_enabled:true,payouts_enabled:false,details_submitted:true,card_payments_active:true,live_mode:true,account_id:"must-not-display"}});}
  if(p==="/start")return route.fulfill({headers,json:{access:true,owner:mode!=="member",content:'<div class="hero-copy"><h1>VIP owner test</h1></div>',renew:false,through:"2027-01-01"}});
  throw Error("Unexpected billing request "+p);
 }
 if(u.origin!==origin)return route.abort();
 if(p==="/app.js")return route.fulfill({contentType:"application/javascript",body:'document.querySelector("#private-home").hidden=false;document.querySelector("#human-gate").hidden=true;document.body.classList.remove("auth-pending")'});
 if(p==="/jim-yass-06-entry.js")return route.fulfill({contentType:"application/javascript",body:""});
 let f=path.join(root,p);if(p.endsWith("/"))f=path.join(f,"index.html");
 if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return route.fulfill({status:404});
 return route.fulfill({body:fs.readFileSync(f),contentType:f.endsWith(".html")?"text/html":f.endsWith(".css")?"text/css":"application/javascript"});
 });
 await page.goto(origin+"/vip-09/");await page.getByRole("button",{name:"Merchant status"}).waitFor();assert.equal(checks,0);
 await page.getByRole("button",{name:"Merchant status"}).click();
 await page.getByText("One or more merchant readiness checks are not ready.").waitFor();
 assert.equal(checks,1);assert.equal(await page.locator('[aria-label="Owner merchant diagnostics"] dd').allTextContents().then(x=>x.join(",")),"Yes,No,Yes,Yes,Yes");
 assert.equal(await page.getByText("must-not-display").count(),0);
 malformed=true;await page.getByRole("button",{name:"Merchant status"}).click();await page.getByText("Merchant status is unavailable.").waitFor();assert.equal(await page.locator('[aria-label="Owner merchant diagnostics"] dd').count(),0);
 mode="member";await page.reload();await page.getByText("VIP owner test").waitFor();assert.equal(await page.getByRole("button",{name:"Merchant status"}).count(),0);
 mode="unverified";await page.reload();await page.getByText("VIP owner test").waitFor();assert.equal(await page.getByRole("button",{name:"Merchant status"}).count(),0);
 assert.equal(checks,2);
 console.log("VIP merchant diagnostics browser: owner-only visibility, explicit click, five booleans, malformed response redaction and ordinary member gating PASS");
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
