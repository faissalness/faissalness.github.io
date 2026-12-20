import {test} from 'node:test'
import assert from 'node:assert/strict'
import {membership,terms} from './member.mjs'
function setup(type='paypal'){
 const env={MERCHANT:'merchant',OWNER:'owner',PLAN:'plan',USD:'usd',PROMO:'sample'}
 const db={get:async()=>structuredClone(db.data),put:async(k,v)=>{db.data=structuredClone(v)}}
 const g={clientToken:{generate:async()=>({clientToken:'test'})},classify:()=>type,
 customer:{create:async()=>({success:true,customer:{id:'customer'}})},
 paymentMethod:{create:async()=>({success:true,paymentMethod:{customerId:'customer',token:'test'}})},
 paymentMethodNonce:{create:async()=>({success:true,paymentMethodNonce:{nonce:'new'}}),find:async n=>({threeDSecureInfo:{liabilityShifted:n==='ok'}})},
 calls:[],subscription:{create:async opt=>{g.calls.push(opt);g.sub={...opt,status:'Active',nextBillingDate:'2099-12-20'};return {success:true,subscription:g.sub}},
 find:async id=>({...g.sub}),cancel:async()=>{g.sub.status='Canceled';return {success:true}}}}
 let token,quote
 const send=async(op,extra={})=>{
  const r=await membership(db,env,g,{op,uid:'user',token,quote,consent:terms,nonce:'test',...extra})
  const v=await r.json()
  if(v.ticket)token=v.ticket
  if(v.quote)quote=v.quote
  return v
 }
 return {send,g,db}
}
for(const type of ['paypal','apple','google','card'])for(const trial of [true,false]){
 test(type+' '+(trial?'promo':'standard'),async()=>{
  const {send,g,db}=setup(type)
  assert((await send('start')).ticket)
  assert((await send('quote',{code:'wrong'})).error)
  assert.equal((await send('quote',{code:trial?'sample':''})).trial,trial)
  assert((await send('vault',{consent:false})).error)
  let result=await send('vault')
  if(['google','card'].includes(type)){
   assert.equal(result.challenge,'new')
   assert((await send('verified',{nonce:'bad'})).error)
   result=await send('verified',{nonce:'ok'})
  }
  assert(result.enrolled)
  assert.equal(g.calls[0].trialPeriod,trial)
  if(trial)assert.equal(g.calls[0].trialDuration,12)
  assert.equal(g.calls[0].price,'99.00')
  assert((await send('start')).access)
  await send('vault')
  assert.equal(g.calls.length,1)
  assert.equal((await send('cancel')).renew,false)
  assert((await send('start')).access)
  db.data.through='2001-01-01'
  assert((await send('start')).ticket)
  if(trial)assert((await send('quote',{code:'sample'})).error)
 })
}
test('expired session and incorrect ticket',async()=>{
 const {send,db}=setup()
 await send('start')
 assert((await send('quote',{code:'sample',token:'forged'})).error)
 db.data.expires=0
 assert((await send('quote',{code:'sample'})).error)
})
test('overdue member cannot get content or sign up twice',async()=>{
 const {send,g}=setup()
 await send('start');await send('quote',{code:''});await send('vault')
 g.sub.status='Past Due'
 assert((await send('start')).waiting)
 assert((await send('vault')).waiting)
 assert.equal(g.calls.length,1)
})
