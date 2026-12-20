import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {stripe,annual,checkout} from './billing.mjs'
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
assert(current===source||current.includes('fj-vip09-stripe.jimyass.workers.dev'),'A different VIP page exists. Preserved.')
const gate=read('gate.mjs').replace('__FJ_ENDPOINT__',process.env.FJ_ENDPOINT)
const marker=process.env.FJ_RELEASE
const html=source.replace(section,()=>'<section id="private-home" class="private-home" aria-labelledby="hero-title" hidden><div class="hero-copy"><p class="eyebrow">FJ / ANNUAL MEMBERSHIP</p><h1 id="hero-title">VIP <span>09</span></h1><p class="hero-intro" role="status">Checking membership…</p></div></section>').replace('</body>',()=>'<script type="module" data-fj-annual="'+marker+'">\n'+gate+'\n</script>\n</body>')
assert(html.includes('data-fj-annual=')&&!html.includes('You are on frequency 09'))
write('public.html',html)
const cfg={"name":"fj-vip09-stripe","main":"service.mjs","compatibility_date":"2026-03-01","compatibility_flags":["nodejs_compat"],"workers_dev":true,"durable_objects":{"bindings":[{"name":"ACCESS","class_name":"Vip"}]},"migrations":[{"tag":"v1","new_sqlite_classes":["Vip"]}]}
cfg.vars={OWNER:config.match(/ownerUid\s*=\s*"([^"]+)"/)[1],FIREBASE_KEY:config.match(/AIza[\w-]+/)[0],RELEASE:marker}

write('bundle.mjs','export const content='+JSON.stringify(content))
const {STRIPE}=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''))
const api=stripe(STRIPE)
async function setup(){
 const a=await api('account')
 assert(a.charges_enabled===true,'Stripe is not accepting charges on this account.')
 console.log('Live charges enabled. Payouts '+(a.payouts_enabled?'enabled.':'pending. Continuing deployment.'))
 const key='fj_vip09_usd99_yearly_v1'
 let price=(await api('prices?lookup_keys%5B%5D='+key)).data[0]
 if(!price)price=await api('prices',{
   currency:'usd',unit_amount:'9900','recurring[interval]':'year',
   'product_data[name]':'FJ VIP 09 annual membership',lookup_key:key
 },key)
 assert(annual(price),'The Stripe price must be an active USD 99 annual price.')
 Object.assign(cfg.vars,{ACCOUNT:a.id,PRICE:price.id,PAYPAL:'yes'})
 async function probe(trial){
  const form=checkout(cfg.vars,'fj_probe_'+marker,trial,Date.now())
  const session=await api('checkout/sessions',form)
  const expired=await api('checkout/sessions/'+session.id+'/expire',{})
  assert(expired.status==='expired'&&session.livemode&&session.mode==='subscription'&&session.payment_method_collection==='always'&&session.amount_total===(trial?0:9900),'Unexpected Stripe Checkout terms.')
 }
 try{await probe(false);await probe(true)}
 catch(e){
  if(e.status!==400||!/paypal|payment.method.type/i.test(e.message))throw e
  cfg.vars.PAYPAL='no'
  console.warn('PayPal recurring checkout unavailable. Continuing with cards and eligible wallets.')
  await probe(false);await probe(true)
 }
 write('wrangler.json',JSON.stringify(cfg,null,2))
 console.log('Both annual Checkout sessions verified and expired. PayPal requested: '+cfg.vars.PAYPAL)
}
setup().catch(e=>{
 if(e.status===401){
  console.error('Stripe rejected the credential (401). Paste the full active live key again.')
  process.exitCode=41
 }else if(e.status===403){
  console.error('Stripe denied permission (403). Verify the key can read the account, prices and subscriptions and write prices, Checkout Sessions and subscriptions.')
  process.exitCode=1
 }else{
  console.error(String(e.message).replaceAll(STRIPE,'[redacted]').replace(/(?:sk|rk)_live_\S+/g,'[redacted]'))
  process.exitCode=1
 }
})
