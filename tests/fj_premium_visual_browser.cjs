const assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path"),{chromium}=require("playwright");
const root=path.resolve(__dirname,".."),assets=process.env.FJ_VISUAL_ASSETS,origin="https://fj-studio-commerce.jimyass.workers.dev";
if(!assets)throw Error("FJ_VISUAL_ASSETS must point to a complete unified asset bundle.");
const mime={".html":"text/html",".css":"text/css",".mjs":"text/javascript",".js":"text/javascript",".svg":"image/svg+xml",".json":"application/json",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp"};
const presentations=new Set(["index.html","fj-home.css","fj-home.mjs","fj-shell.mjs","fj.css"]);
const overlay=new Set(["studio/studio.css","shop/shop.css","bot/bot.css","custom-sites/custom.css","login.css","messages/messages.css","content-admin/content.css","coin/coin.css"]);
const product=new Set(["services/services.css","services/directory.css","games/arcade.css","entertainment/entertainment.css","help-18/help.css","help-18/learning.css","guide/guide.css","toolbox/toolbox.css","wallet/wallet.css","debate-12/debate.css","walk-11/walk.css"]);
const routes=["/","/services/","/studio/","/shop/","/bot/","/wallet/","/coin/","/custom-sites/","/messages/","/site-message/","/sign-in/","/content-admin/","/order/","/vip-09/","/games/","/bored/","/dj-10/","/school/","/help-18/","/toolbox/","/guide/","/walk-11/","/debate-12/","/meet/","/notes/","/pip/","/gods/","/equb-08/"];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--no-sandbox"]});
try{
 for(const width of [320,390,851,1031,1280]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:"no-preference",serviceWorkers:"block"}),page=await context.newPage(),errors=[],dialogs=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>{dialogs.push(d.type());d.dismiss()});
  await context.route("**/*",async r=>{const u=new URL(r.request().url()),q=r.request();if(u.origin!==origin||q.method()!=="GET")return r.abort();let f=u.pathname.replace(/^\//,"")||"index.html";if(f.endsWith("/"))f+="index.html";const candidate=presentations.has(f)||product.has(f)?path.join(root,f):overlay.has(f)?path.join(root,"commercial/deployed-gallery/asset-overrides",f):path.join(assets,f);try{return r.fulfill({body:await fs.readFile(candidate),contentType:mime[path.extname(f)]||"application/octet-stream"})}catch{return r.fulfill({status:404,body:"Not found"})}});
  await page.goto(origin+"/",{waitUntil:"domcontentloaded"});await page.locator(".fj-bar").waitFor();await page.locator("#fj-rings ellipse").first().waitFor();
  assert.equal(await page.locator("#fj-rings ellipse").count(),60);assert.equal(await page.locator(".fj-home-folds summary").count(),5);
  assert.match(await page.locator("#hub-title").innerText(),/Tools. Games. Wallet. Community./);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+" home overflow");
  const boxes=await page.locator(".fj-home-folds summary").evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom}}));for(const box of boxes){assert(box.left>=0&&box.right<=width+1,width+" region bounds");assert(box.bottom<=844,width+" region below fold "+JSON.stringify(box))}
  if([390,1280].includes(width))await page.screenshot({path:path.join(root,"visual-home-"+width+".png")});
  for(const name of ["create","games","media","learn","community"]){
   const region=page.locator("details[data-region="+name+"]"),summary=region.locator("summary"),panel=region.locator(".fj-region-content");
   await summary.focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>document.body.classList.contains("fj-region-open"));await page.waitForFunction(()=>{const panel=document.querySelector("details[open] .fj-region-content");if(!panel)return false;const r=panel.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1},{},{timeout:8000});
   assert.equal(await summary.getAttribute("aria-expanded"),"true");assert.equal(await region.locator(".fj-region-close").evaluate(e=>e===document.activeElement),true);
   const p=await panel.boundingBox();assert(p.x>=-1&&p.y>=-1&&p.x+p.width<=width+1,width+" drawer bounds "+JSON.stringify(p));
   await page.keyboard.press("Shift+Tab");assert(await panel.locator("a[href]").last().evaluate(e=>e===document.activeElement));
   await page.keyboard.press("Tab");assert(await region.locator(".fj-region-close").evaluate(e=>e===document.activeElement));
   if(name==="create"&&[390,1280].includes(width))await page.screenshot({path:path.join(root,"visual-drawer-"+width+".png")});
   await page.keyboard.press("Escape");await page.waitForFunction(()=>!document.body.classList.contains("fj-region-open"));assert.equal(await summary.getAttribute("aria-expanded"),"false");assert(await summary.evaluate(e=>e===document.activeElement));
  }
  await page.emulateMedia({reducedMotion:"reduce"});const reduced=page.locator("details[data-region=create] summary");await reduced.click();await page.waitForFunction(()=>document.querySelector("details[data-region=create][open] .fj-region-content")?.getBoundingClientRect().right<=innerWidth+1);await page.keyboard.press("Escape");await page.waitForFunction(()=>!document.body.classList.contains("fj-region-open"));await page.emulateMedia({reducedMotion:"no-preference"});await page.locator("#fj-start input").fill("website to pdf");await page.locator("#fj-start button").click();await page.locator(".fj-modal[open]").waitFor();assert.equal(await page.locator("#fj-answers .fj-hit a").first().textContent(),"Website to PDF");await page.keyboard.press("Escape");await page.waitForFunction(()=>!document.querySelector(".fj-modal").open);
  if([320,390,1280].includes(width)){
   for(const route of routes.slice(1)){
    const response=await page.goto(origin+route,{waitUntil:"domcontentloaded"});assert.equal(response.status(),200,route);await page.locator("body").waitFor();await page.waitForTimeout(100);
    // The full static page can expose denied network/auth fallback but must fit the viewport.
    const measure=await page.evaluate(()=>({width:document.documentElement.scrollWidth,inner:innerWidth,title:document.querySelector("h1")?.textContent?.trim()||document.title}));
    assert(measure.width<=measure.inner+1,width+" "+route+" overflow "+measure.width);assert(measure.title,route+" missing title");
    if(width===1280&&["/studio/","/services/","/shop/","/bot/","/wallet/"].includes(route))await page.screenshot({path:path.join(root,"visual-"+route.replaceAll("/","")+"-"+width+".png")});
   }
  }
  assert.deepEqual(dialogs,[]);const unexpected=errors.filter(e=>!/Failed to fetch dynamically imported module|Importing a module script failed|Firebase|Failed to load module/i.test(e));assert.deepEqual(unexpected,[]);
  console.log("PASS visual atlas, all 5 regions, actual shared shell and",width===851||width===1031?"home":"28 routes",width);
  await context.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
