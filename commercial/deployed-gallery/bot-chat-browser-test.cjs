/* Synthetic browser interactions; all provider requests intercepted. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const host='https://fj-studio-commerce.jimyass.workers.dev',root=path.join(__dirname,'asset-overrides'),repo=path.join(__dirname,'../..');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8'};
(async()=>{const browser=await chromium.launch({...(process.env.FJ_CHROME_PATH?{executablePath:process.env.FJ_CHROME_PATH}:{channel:'chrome'}),headless:true,args:['--no-sandbox']});try{
for(const viewport of [{width:320,height:780},{width:390,height:844},{width:1280,height:800}]){
 const ctxt=await browser.newContext({viewport});const page=await ctxt.newPage();page.setDefaultTimeout(5000);
 const sent=[],errors=[],dialogs=[];let quota=false,deepEnabled=true,nemotronConfigured=true;
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.type());d.dismiss()});
 await page.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname,j=(x,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(x)});
 if(u.hostname==='www.gstatic.com'&&p.includes('firebase-app'))return r.fulfill({contentType:mime['.mjs'],body:'export const getApps=()=>[];export const initializeApp=x=>x;export const getApp=()=>({});'});
 if(u.hostname==='www.gstatic.com'&&p.includes('firebase-auth'))return r.fulfill({contentType:mime['.mjs'],body:"export const getAuth=()=>({});export const onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb({uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-only'}));return ()=>{}};"});
 if(u.origin!==host)return r.abort();
 if(p==='/bot/status')return j({ready:true,providers:['workers-ai'],research:true,deep:deepEnabled,deepModel:'@cf/openai/gpt-oss-120b',deepQuotaUnits:2,deepOpenRouterConfigured:nemotronConfigured});
 if(p==='/bot/ask'&&r.request().method()==='POST'){const b=r.request().postDataJSON();sent.push(b);assert.equal(b.mode,'chat');assert.equal(b.consent,true);assert.ok(Object.keys(b).every(k=>['question','consent','mode','history','research','deep','nemotronConsent'].includes(k)));assert.ok(Buffer.byteLength(JSON.stringify(b))<=8192);if(b.deep){assert.equal(b.research,undefined);assert.ok(Buffer.byteLength(JSON.stringify(b.history))<=1200);assert.ok(Buffer.byteLength(b.question)<=1200);return b.nemotronConsent?j({answer:'Nemotron test response',source:'openrouter',mode:'chat',deep:true,model:'nvidia/nemotron-3-ultra-550b-a55b:free'}):j({answer:'Deep test response',source:'workers-ai',mode:'chat',deep:true,model:'@cf/openai/gpt-oss-120b'})}return quota?j({error:'limit'},429):j({answer:'**Example answer**\n\n- One\n- Two\n\n```js\nconsole.log(42);\n```\n<script>alert(1)</script>',source:'workers-ai',mode:'chat',sources:[{title:'Wikipedia example',url:'https://en.wikipedia.org/wiki/Molecule'},{title:'Unsafe source',url:'javascript:alert(1)'}]})}
 if(r.request().method()!=='GET')throw Error('Unexpected non-test write');
 const pp=p.endsWith('/')?p+'index.html':p, f=[root,repo].map(base=>path.join(base,pp)).find(x=>fs.existsSync(x)&&fs.statSync(x).isFile());return f?r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:'Not found'});
 });
 const overflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow '+viewport.width);
 await page.goto(host+'/bot/');await page.locator('#ai-control label').waitFor({state:'visible'});await overflow();
 await page.screenshot({path:'/tmp/fjbot-'+viewport.width+'.png'});
 const send=async q=>{await page.locator('#question').fill(q);await page.locator('.send').click()};
 await page.getByLabel('Chat',{exact:true}).check();assert.equal(await page.locator('#nemotron-control').isVisible(),false);
 await send('Explain atoms');assert.equal(sent.length,0);assert.match(await page.locator('#answer').textContent(),/consent/);
 await page.locator('#ai-control input').check();await page.locator('.send').click();await page.locator('.message.assistant strong').waitFor();assert.equal(sent.length,1);assert.deepEqual(sent[0].history,[]);
 assert.equal(await page.locator('.message.assistant code').textContent(),'console.log(42);');assert.equal(await page.locator('#answer script').count(),0);assert.equal(await page.getByRole('link',{name:'Unsafe source'}).count(),0);
 await page.getByLabel('Research with Wikipedia (public search)').check();await send('Explain this in more detail');await page.locator('.message.assistant').last().getByRole('link',{name:'Wikipedia example'}).waitFor();assert.equal(sent.length,2);assert.equal(sent[1].history.length,2);assert.equal(sent[1].history[0].content,'Explain atoms');assert.equal(sent[1].research,true);await overflow();
 quota=true;await send('Give an example');await page.getByText('Free AI limit reached.',{exact:false}).first().waitFor();assert.equal(sent.length,3);quota=false;
 await page.getByRole('button',{name:'Retry',exact:true}).click();await page.locator('.message.assistant').last().getByRole('link',{name:'Wikipedia example'}).waitFor();assert.equal(sent.length,4);assert.equal(sent[3].history.length,4);
 await page.screenshot({path:'/tmp/fjbot-thread-'+viewport.width+'.png'});
 await page.locator('#deep').check();assert.equal(await page.locator('#research').isChecked(),false);assert.equal(await page.locator('#question').getAttribute('maxlength'),'1200');assert.match(await page.locator('#deep-label').textContent(),/2 free quota units/);
 await send('Explain more using deep reasoning');await page.getByText('Deep test response',{exact:true}).waitFor();assert.equal(sent.at(-1).deep,true);assert.match(await page.locator('.message-tools').last().textContent(),/GPT-OSS 120B.*Deep/);assert.equal(sent.at(-1).nemotronConsent,undefined);
 await page.locator('#nemotron-control').waitFor({state:'visible'});assert.equal(await page.locator('#nemotron').isChecked(),false);assert.match(await page.locator('#nemotron-control').textContent(),/no personal or confidential data.*log and use/);
 await page.locator('#nemotron').check();await send('Explain the public concept of molecules');await page.getByText('Nemotron test response',{exact:true}).waitFor();assert.equal(sent.at(-1).nemotronConsent,true);assert.equal(await page.locator('#nemotron').isChecked(),false);assert.match(await page.locator('.message-tools').last().textContent(),/OpenRouter.*Nemotron 3 Ultra.*Deep/);await overflow();
 await page.locator('#research').check();assert.equal(await page.locator('#deep').isChecked(),false);await page.locator('#deep').check();deepEnabled=false;
 const before=sent.length;await send('Another Deep request');await page.getByText('Deep is currently unavailable.',{exact:false}).first().waitFor();assert.equal(sent.length,before);
 deepEnabled=true;nemotronConfigured=false;
 await page.reload();await page.locator('#ai-control label').waitFor({state:'visible'});assert.match(await page.locator('#answer').textContent(),/Explain this in more detail/);assert.equal(await page.locator('#ai-control input').isChecked(),false);await page.locator('#deep').check();assert.equal(await page.locator('#nemotron-control').isVisible(),false);
 if(viewport.width<740)await page.locator('#show-history').click();
 await page.locator('.chat-row .more').first().click();await page.getByRole('button',{name:'Rename',exact:true}).click();await page.getByLabel('Chat name').fill('Learning session');await page.getByRole('button',{name:'Save',exact:true}).click();assert.equal(await page.locator('#chat-title').textContent(),'Learning session');
 const dl=page.waitForEvent('download');await page.locator('.chat-row .more').first().click();await page.locator('.chat-actions').getByRole('button',{name:'Export',exact:true}).click();assert.equal((await dl).suggestedFilename(),'fj-chat-learning-session.md');
 await page.locator('#new-chat').click();assert.equal(await page.locator('#answer article').count(),0);assert.equal(await page.locator('#chat-title').textContent(),'New chat');
 if(viewport.width<740)await page.locator('#show-history').click();
 await page.getByRole('button',{name:'Learning session',exact:true}).click();assert.match(await page.locator('#answer').textContent(),/Explain atoms/);
 if(viewport.width<740)await page.locator('#show-history').click();
 await page.locator('.chat-row.current .more').click();await page.getByRole('button',{name:'Delete',exact:true}).click();await page.getByRole('button',{name:'Delete chat',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Learning session',exact:true}).count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[]);
 console.log('PASS',viewport.width,'chat consent, context, research, rendering, injection, quota+retry, persistence, rename/export/new/delete, no errors or actual network');await ctxt.close()
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
