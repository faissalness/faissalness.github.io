const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),assert=require("assert");
const root=path.resolve(__dirname,".."),id="a".repeat(32),postId="b".repeat(32);
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(5000);
 const group={id,sequenceNumber:1,displayName:"Group 1",title:"Community Circle",description:"Community",rules:"Meet every week",contributionAmount:500,currency:"ETB",frequency:"weekly",activeMembers:2,maxMembers:4,status:"forming",cycleNumber:1,adminUid:"alice"};
 const member={uid:"alice",alias:"A",role:"admin",status:"active"},members=[member,{uid:"bob",alias:"B",role:"member",status:"active"},{uid:"carol",alias:"Pending secret alias",role:"member",status:"pending"},{uid:"dave",alias:"Removed secret alias",role:"member",status:"removed"}];
 const posts=[{id:postId,kind:"post",authorAlias:"B",body:"Welcome to our circle"}];
 let secure=false,membership="active",created,joined,action;
 const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"authorization,content-type"};
 await page.route("**/*",async route=>{
 const u=new URL(route.request().url()),p=u.pathname,m=route.request().method();
 if(u.hostname==="www.gstatic.com"){const body=p.endsWith("firebase-app.js")?"export function initializeApp(x){return x}":p.endsWith("firebase-auth.js")?"export function getAuth(){return {}}; export function onAuthStateChanged(a,cb){cb({uid:'alice',getIdToken:async()=> 'test'});}":"";
 return route.fulfill({contentType:"application/javascript",body});}
 if(u.hostname==="fj-api.jimyass.workers.dev"){
 if(m==="OPTIONS")return route.fulfill({status:204,headers});
 let body,status=200;
 if(p.endsWith("/groups")){if(m==="POST"){created=route.request().postDataJSON();body={success:true,id,displayName:"Group 1"};status=201}else body={groups:[group],...(secure?{equbProtocol:2}:{})};}
 else if(p.endsWith("/join")){joined=route.request().postDataJSON();body={success:true,status:"pending"};status=201}
 else if(p.endsWith("/action")){action=route.request().postDataJSON();if(action.action==="comment")posts.push({id:"c",kind:"comment",authorAlias:"A",parentId:postId,body:action.body});body={success:true};}
 else if(membership==="outsider"){status=403;body={error:"Join this group to enter the room"};}
 else body={group,membership:{...member,status:membership},members,posts,cycle:{round_number:1,round_amount:1000,recipient_uid:"bob",rotation_json:'["bob","alice"]',deadline_at:Date.now()+86400000,status:"open",payout_status:"pending"},contributions:[{uid:"alice",status:"pending"},{uid:"bob",status:"pending"}],...(secure?{equbProtocol:2}:{})};
 return route.fulfill({json:body,status,headers});}
 if(u.hostname!=="example.test")return route.abort();
 let file=path.join(root,p);if(p.endsWith("/"))file=path.join(file,"index.html");
 if(!fs.existsSync(file)||fs.statSync(file).isDirectory())return route.fulfill({status:404});
 const ext=path.extname(file);return route.fulfill({body:fs.readFileSync(file),contentType:ext===".html"?"text/html":ext===".css"?"text/css":"application/javascript"});
 });
 async function load(){await page.goto("https://example.test/equb-08/");await page.getByText("Community Circle",{exact:true}).waitFor();await page.getByRole("button",{name:"Open circle"}).click();}
 await load();await page.getByRole("button",{name:"Conversation",exact:true}).click();await page.getByText("Welcome to our circle",{exact:true}).waitFor();
 assert(await page.getByText("Payments happen directly between members outside FJ.",{exact:true}).isVisible());assert.equal(await page.locator(".equb-hero details").getAttribute("open"),null);await page.locator(".equb-hero details summary").click();assert(await page.getByText("No custody or automated payouts.",{exact:true}).isVisible());await page.locator(".equb-hero details summary").click();
 assert(await page.getByText(/1,000 ETB · not a held balance/).isVisible());
 assert(await page.getByText(/Legacy service/).isVisible());assert.equal(await page.getByText("Pending secret alias").count(),0);assert.equal(await page.getByText("Removed secret alias").count(),0);
 assert.equal(await page.getByRole("button",{name:"Approve"}).count(),0);assert.equal(await page.getByRole("button",{name:"Record external contribution"}).count(),0);
 await page.getByText("Reply",{exact:true}).first().click();await page.getByRole("textbox",{name:"Reply"}).fill("Hello");await page.getByRole("button",{name:"Reply",exact:true}).click();await page.getByText("A: Hello",{exact:true}).waitFor();assert.equal(action.action,"comment");
 await page.getByRole("button",{name:"Create Group"}).click();await page.locator('[name="name"]').fill("Test Circle");await page.locator('[name="contribution"]').fill("500");await page.locator('[name="password"]').fill("a test passphrase");await page.locator("#equb-create-form input[type=checkbox]").check();await page.getByRole("button",{name:"Create & become administrator"}).click();await page.getByText("Circle created.").waitFor();assert.equal(created.title,"Test Circle");assert.equal(created.frequency,"daily");assert.equal(created.passphrase,"a test passphrase");assert.equal(created.contributionAmount,500);
 membership="pending";await load();await page.getByText("Membership pending. Wait for approval.").waitFor();assert.equal(await page.getByText("Welcome to our circle").count(),0);
 membership="removed";await load();await page.getByText("Membership removed. Wait for approval.").waitFor();assert.equal(await page.getByText("Welcome to our circle").count(),0);
 membership="outsider";await load();await page.getByRole("button",{name:"Request membership"}).waitFor();await page.locator("#equb-open-room input[type=password]").fill("a test passphrase");await page.locator("#equb-open-room input[type=checkbox]").check();await page.getByRole("button",{name:"Request membership"}).click();await page.getByText("Membership pending.",{exact:true}).waitFor();assert.deepEqual(joined,{passphrase:"a test passphrase",termsAccepted:true,termsVersion:"Equb 08 Terms v1"});
 membership="active";secure=true;await load();await page.getByRole("button",{name:"Record external contribution"}).waitFor();assert.equal(await page.getByText("Pending secret alias").count(),0);assert.equal(await page.getByText("Removed secret alias").count(),0);
 await page.getByRole("textbox",{name:"Non-sensitive external reference"}).fill("External reference");await page.getByRole("button",{name:"Record external contribution"}).click();await page.waitForFunction(()=>document.querySelector("#equb-status")?.textContent==="");assert.equal(action.action,"receipt");assert.equal(action.receiptRef,"External reference");
 const size=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert(size.w<=size.v+1,JSON.stringify(size));
 console.log("Equb compatibility UI: legacy group/create/join/discussion, membership privacy, protocol gate, mobile and staged contribution PASS (mock transport)");
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
