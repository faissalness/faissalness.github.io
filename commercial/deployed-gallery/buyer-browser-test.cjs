// Offline browser regression. All Firebase and Worker operations are synthetic.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const repo=path.resolve(__dirname,"../.."),root=path.join(__dirname,"asset-overrides");
const host="https://fj-studio-commerce.jimyass.workers.dev",product=host+"/starter-pack/";
const login=host+"/?next=%2Fstarter-pack%2F",account="https://faissalness.github.io/#account-access";
const mime={".html":"text/html;charset=utf-8",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml"};
const auth=[
 "export const getAuth=()=>({});let cb;",
 "const user=()=>sessionStorage.state?{emailVerified:sessionStorage.state==='verified',getIdToken:async()=>'test-only'}:null;",
 "export const onAuthStateChanged=(_,f)=>{cb=f;queueMicrotask(()=>f(user()))};",
 "export async function signInWithEmailAndPassword(_,email){if(email.startsWith('bad'))throw Error('simulated');sessionStorage.state=email.startsWith('new')?'pending':'verified';cb(user());return {user:user()}}",
 "export async function signOut(){delete sessionStorage.state;cb(null)}"
].join("\n");
async function run(browser,width,locale){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,locale,serviceWorkers:"block"});
 const page=await context.newPage(),errors=[],calls=[];
 page.setDefaultTimeout(5500);
 page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname;
  const reject=()=>{errors.push(req.method()+" "+p);return route.abort()};
  const js=body=>route.fulfill({contentType:mime[".js"],body});
  if(req.method()!=="GET")return reject();
  if(u.hostname==="www.gstatic.com"&&p.endsWith("/firebase-app.js"))return js("export const getApps=()=>[],getApp=()=>({}),initializeApp=x=>x;");
  if(u.hostname==="www.gstatic.com"&&p.endsWith("/firebase-auth.js"))return js(auth);
  if(u.origin==="https://faissalness.github.io"&&p==="/")return route.fulfill({contentType:mime[".html"],body:"<main>FJ Home</main>"});
  if(u.origin!==host)return reject();
  if(p==="/firebase-config.js")return js("export const firebaseConfig={};");
  if(p==="/starter/status"){
   calls.push(p);
   if(req.headers().authorization!=="Bearer test-only")return reject();
   return route.fulfill({json:{ready:true,terms:{version:"test",text:"Synthetic terms"},order:null,isOwner:false}});
  }
  const file=(p.endsWith("/")?p+"index.html":p).slice(1);
  if(!/^(?:index\.html|login\.(?:mjs|css)|fj-shell\.mjs|fj\.css|favicon\.svg|guide\/guide\.mjs|services\/(?:catalog|extra|creative)\.mjs|(?:shop|starter-pack)\/[\w./-]+)$/.test(file))return reject();
  const candidate=path.join(root,file),src=fs.existsSync(candidate)?candidate:path.join(repo,file);
  if(!fs.existsSync(src))return reject();
  return route.fulfill({body:fs.readFileSync(src),contentType:mime[path.extname(src)]});
 });
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+"px "+page.url());
 const input=async name=>{await page.fill("#email",name+"@example.invalid");await page.fill("#password","synthetic");await page.click("#login button")};
 const sv=locale==="sv-SE";
 await page.goto(host+"/shop/?offer=starter");
 await page.locator('#card a[href="/starter-pack/"]').click();
 await page.waitForURL(product);
 await fits();
 const box=await page.locator("#signin").boundingBox();
 assert(box&&box.y+box.height<844&&box.height>=44,JSON.stringify(box));
 assert(await page.isHidden("#buy"));
 await page.click("#signin");await page.waitForURL(login);await page.waitForSelector("#buyer:visible");
 assert.equal(await page.innerText("#login button"),sv?"Logga in":"Sign in");
 assert(await page.isHidden("#studio-intro"));
 assert.equal(await page.getAttribute("#pack-link","href"),"/starter-pack/");
 await page.click("#buyer-help summary");
 assert.match(await page.innerText("#buyer-help"),/Request access/);
 assert.match(await page.innerText("#buyer-membership"),/membership request|medlemsansökan/);
 const link=page.locator("#buyer-register");
 assert.equal(await link.getAttribute("href"),account);
 assert.equal(await link.getAttribute("target"),"_blank");
 assert.match(await link.getAttribute("rel"),/noopener/);
 const [popup]=await Promise.all([context.waitForEvent("page"),link.click()]);
 await popup.waitForURL(account);assert.equal(page.url(),login);await popup.close();
 await fits();
 await page.click("#buyer-language");
 assert.equal(await page.innerText("#login button"),sv?"Sign in":"Logga in");
 await fits();await page.click("#pack-link");await page.waitForURL(product);
 await page.click("#signin");await page.waitForURL(login);
 await input("bad");assert.match(await page.innerText("#status"),/Couldn’t|inte att logga/);
 assert.equal(await page.inputValue("#password"),"");
 await input("new");assert.match(await page.innerText("#status"),/Verify|Bekräfta/);
 assert.equal(page.url(),login);assert(await page.isHidden("#buyer-help"));assert.deepEqual(calls,[]);
 await page.click("#logout");await input("existing");await page.waitForURL(product);await page.waitForSelector("#buy:visible");
 assert(await page.isDisabled("#checkout"));assert(!await page.isChecked("#consent"));
 for(const el of ["#owner-sales","#signin",".buyer-note","#download"])assert(await page.isHidden(el),el);
 assert.deepEqual(calls,["/starter/status"]);
 await page.goto(login);await page.waitForSelector("#logout");
 assert.match(await page.innerText("#status"),/Signed in|inloggad/);
 await page.click("#logout");
 for(const suffix of ["","?next=%2Fstudio%2F","?next=%2F%2Fexample.invalid%2F","?next=%2Fstarter-pack%2F%3Freturn%3Dhttps%3A%2F%2Fexample.invalid"]){
  await page.goto(host+"/"+suffix);
  assert(await page.isHidden("#buyer"));
  assert(await page.isVisible("#studio-intro"));
  assert.equal(await page.getAttribute("a.small","href"),account);
 }
 assert.deepEqual(errors,[]);
 console.log("PASS",width,locale,"Shop → Starter → buyer sign-in, new tab, both languages, pending and verified states, explicit terms, non-buyer routes. CTA bottom",Math.ceil(box.y+box.height));
 await context.close();
}
(async()=>{
 const browser=await chromium.launch(process.env.FJ_CHROME_PATH?{executablePath:process.env.FJ_CHROME_PATH}:{});
 try{for(const [w,l] of [[320,"sv-SE"],[390,"en-US"],[1280,"sv-SE"]])await run(browser,w,l)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
