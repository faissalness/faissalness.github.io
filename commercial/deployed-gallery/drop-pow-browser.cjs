const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{readFileSync}=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch(process.env.FJ_CHROME_PATH?{executablePath:process.env.FJ_CHROME_PATH}:{});
 try{
 const c=await browser.newContext(),p=await c.newPage(),code=readFileSync(path.join(__dirname,'asset-overrides/studio/drop-pow-worker.js'),'utf8');
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='https://drop-fixture.example')return r.abort();return r.fulfill(u.pathname==='/studio/drop-pow-worker.js'?{contentType:'application/javascript',body:code}:{contentType:'text/html',body:'<!doctype html><title>Drop fixture</title>'});});
 await p.goto('https://drop-fixture.example/');
 const seed=Buffer.alloc(32,23).toString('base64url'),k=3,g=7;let h=createHash('sha256').update(Buffer.from(seed,'base64url')).digest(),a=[h];for(let i=0;i<k;i++){for(let j=0;j<g;j++)h=createHash('sha256').update(h).digest();a.push(h);}
 const result=await p.evaluate(({seed,k,g})=>new Promise((resolve,reject)=>{const w=new Worker('/studio/drop-pow-worker.js');w.onerror=reject;w.onmessage=({data})=>{if(data.type==='done'||data.type==='error'){w.terminate();resolve(data);}};w.postMessage({seed,k,g});}),{seed,k,g});
 assert.equal(result.checkpoints,Buffer.concat(a).toString('base64'));
 // Synthetic long challenge, cancelled upon first progress, before any provider request or submission.
 const cancelled=await p.evaluate(seed=>new Promise((resolve,reject)=>{const w=new Worker('/studio/drop-pow-worker.js');let completed=false;w.onerror=reject;w.onmessage=({data})=>{if(data.type==='progress'&&data.completed===0){w.terminate();setTimeout(()=>resolve(!completed),150);}else if(data.type==='done')completed=true;};w.postMessage({seed,k:4000,g:1000});}),seed);
 assert.equal(cancelled,true);console.log('PASS browser challenge byte equality and user cancellation, no network');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
