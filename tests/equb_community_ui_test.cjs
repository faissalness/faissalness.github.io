const { chromium } = require("playwright");
const fs=require("fs"),path=require("path"),assert=require("assert");
const root=path.resolve(__dirname,".."),fallback=process.env.FJ_BASE || path.resolve(root,"../../fj-upgrade");
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const group={id:"a".repeat(32),number:1,name:"Community Circle",contribution:500,currency:"ETB",schedule:"weekly",firstRoundDate:"2026-12-24",approvedCount:2,maxMembers:4,status:"locked",payoutLocked:true,realMoneyEnabled:false,cycle:1,adminUid:"alice",rules:"Meet every week",payoutOrder:["bob","alice"],members:[{uid:"alice",pseudonym:"A",role:"admin",status:"approved"},{uid:"bob",pseudonym:"B",role:"member",status:"approved"}]};
 const posts=[{id:"b".repeat(32),pseudonym:"B",body:"Welcome to our circle",created_at:Date.now()}];
 const comments=[];let submitted,version=3;
 await page.route("**/*",async route=>{
  const u=new URL(route.request().url()),p=u.pathname;
  if(u.hostname==="www.gstatic.com"){
   const body=p.endsWith("firebase-app.js")?"export function initializeApp(x){return x}":p.endsWith("firebase-auth.js")?"export function getAuth(){return {}}; export function onAuthStateChanged(a,cb){cb({uid:'alice',getIdToken:async()=> 'test'});}":"";
   return route.fulfill({contentType:"application/javascript",body});
  }
  if(u.hostname==="fj-api.jimyass.workers.dev"){
   let body={};
   if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"authorization,content-type"}});
   if(p.endsWith("/groups"))body={groups:[group],communityVersion:version};
   else if(p.endsWith("/ledger")){if(route.request().method()==="POST"){submitted=route.request().postDataJSON();body={success:true};}else body={ledger:[]};}
   else if(p.endsWith("/comments")){if(route.request().method()==="POST")comments.push({pseudonym:"A",body:route.request().postDataJSON().body});body={comments};}
   else if(p.endsWith("/posts"))body={posts};
   return route.fulfill({json:body,headers:{"access-control-allow-origin":"*"}});
  }
  if(u.hostname!=="example.test")return route.abort();
  let file=path.join(root,p);if(p.endsWith("/"))file=path.join(file,"index.html");
  if(!fs.existsSync(file))file=path.join(fallback,p);
  if(!fs.existsSync(file)||fs.statSync(file).isDirectory())return route.fulfill({status:404});
  const ext=path.extname(file);return route.fulfill({body:fs.readFileSync(file),contentType:ext===".html"?"text/html":ext===".css"?"text/css":"application/javascript"});
 });
 await page.goto("https://example.test/equb-08/");
 await page.getByText("Community Circle",{exact:true}).waitFor();await page.getByText("Welcome to our circle",{exact:true}).waitFor();
 assert(await page.getByText("1,000 ETB planned pot",{exact:false}).isVisible());
 assert(await page.getByText("2026-12-24 · B",{exact:true}).isVisible());
 await page.getByText("Replies",{exact:true}).click();
 await page.getByRole("textbox",{name:"Write a reply"}).fill("Hello");
 await page.getByRole("button",{name:"Post",exact:true}).last().click();
 await page.getByText("A: Hello",{exact:true}).waitFor();
 await page.getByRole("textbox",{name:"External payment reference (not sensitive)"}).fill("Paid externally");
 await page.getByRole("button",{name:"Record external contribution"}).click();
 await page.waitForFunction(()=>document.querySelector("#equb-status")?.textContent.includes("External contribution recorded"));
 assert.deepEqual(submitted,{cycle:1,round:1,evidence:"Paid externally"});
 const size=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert(size.w<=size.v+1,JSON.stringify(size));
 version=2;await page.reload();await page.getByText(/awaiting the community server/).waitFor();
 assert(await page.locator("#equb-new").isDisabled());
 assert.equal(await page.locator(".equb-card").count(),0);
 console.log("Equb community mobile UI: group, pot, date, room comments, record submission, no horizontal overflow PASS (mock transport)");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
