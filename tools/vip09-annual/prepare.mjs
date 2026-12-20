import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import bt from 'braintree'
import {strict as assert} from 'node:assert'
const read=f=>fs.readFileSync(f,'utf8')
const write=(f,s)=>fs.writeFileSync(f,s,'utf8')
const repo=process.env.FJ_REPO
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim()
const original='b48e9228de69240bc9e78439db7d725edfd7ca70'
const route='vip-09/index.html'
const source=git('show',original+':'+route)
const current=git('show','HEAD:'+route)
const config=git('show','HEAD:firebase-config.js')
assert(git('show','HEAD:.github/workflows/deploy-pages.yml').includes('cp -- vip-09/index.html dist/vip-09/index.html'),'Missing Pages allowlist')
const section=/<section[^>]*id="private-home"[^>]*>([\s\S]*?)<\/section>/
const content=source.match(section)?.[1]
assert(content?.includes('VIP <span>09</span>'))
assert(current===source||current.includes('data-fj-annual='),'A different VIP page exists. Preserved.')
const gate=read('gate.mjs').replace('__FJ_ENDPOINT__',process.env.FJ_ENDPOINT)
const marker=process.env.FJ_RELEASE
const html=source.replace(section,()=>'<section id="private-home" class="private-home" aria-labelledby="hero-title" hidden><div class="hero-copy"><p class="eyebrow">FJ / ANNUAL MEMBERSHIP</p><h1 id="hero-title">VIP <span>09</span></h1><p class="hero-intro" role="status">Checking membership…</p></div></section>').replace('</body>',()=>'<script type="module" data-fj-annual="'+marker+'">\n'+gate+'\n</script>\n</body>')
assert(html.includes('data-fj-annual=')&&!html.includes('You are on frequency 09'))
write('public.html',html)
const cfg={"name":"fj-vip09-annual","main":"service.mjs","compatibility_date":"2026-03-01","compatibility_flags":["nodejs_compat"],"workers_dev":true,"durable_objects":{"bindings":[{"name":"ACCESS","class_name":"Vip"}]},"migrations":[{"tag":"v1","new_sqlite_classes":["Vip"]}]}
cfg.vars={OWNER:config.match(/ownerUid\s*=\s*"([^"]+)"/)[1],FIREBASE_KEY:config.match(/AIza[\w-]+/)[0],RELEASE:marker}
const link='https://assets.braintreegateway.com/web/static/apple-pay/apple-developer-merchantid-domain-association'
const result=await fetch(link,{signal:AbortSignal.timeout(20000)})
const bytes=Buffer.from(await result.arrayBuffer())
assert(result.ok&&bytes.length>100&&!/^\s*</.test(bytes.toString()),'Invalid Apple Pay association file')
const bundle={association:bytes.toString('base64'),client:read('checkout.js'),page:read('checkout.html'),content}
write('bundle.mjs',Object.entries(bundle).map(([k,v])=>'export const '+k+'='+JSON.stringify(v)).join(';\n'))
const secrets=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''))
const g=new bt.BraintreeGateway({environment:bt.Environment.Production,merchantId:secrets.MERCHANT,publicKey:secrets.PUBLIC_KEY,privateKey:secrets.PRIVATE_KEY})
const account=await g.merchantAccount.find(secrets.USD)
assert(account.status==='active'&&account.currencyIsoCode==='USD','Active USD merchant account required')
const token=await g.clientToken.generate({merchantAccountId:secrets.USD})
assert(token.clientToken,'Braintree client token unavailable')
const id='fj-vip09-annual-usd-99'
let plan
try{plan=await g.plan.find(id)}catch(e){
 if(e.type!=='notFoundError')throw e
 const r=await g.plan.create({id,name:'FJ VIP 09 annual access',currencyIsoCode:'USD',price:'99.00',billingFrequency:12,neverExpires:true,trialPeriod:false})
 if(!r.success)throw Error(r.message||'Enable recurring billing in Braintree')
 plan=r.plan
}
assert(plan.id===id&&Number(plan.billingFrequency)===12&&plan.currencyIsoCode==='USD'&&Number(plan.price)===99&&plan.neverExpires&&!plan.trialPeriod&&!plan.addOns?.length&&!plan.discounts?.length&&!plan.billingDayOfMonth,'Unexpected plan terms')
cfg.vars.PLAN=id
write('wrangler.json',JSON.stringify(cfg,null,2))
console.log('Verified active USD account and $99 annual plan.')
