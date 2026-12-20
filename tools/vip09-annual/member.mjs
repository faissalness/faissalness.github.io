export const price='99.00', terms='vip09-usd99-annual-v1'
const random=()=>crypto.randomUUID().replaceAll('-','')
export const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export const fail=(error,status=400)=>json({error},status)
function requireResult(r){
 if(!r.success)throw Error('Provider rejected operation')
 return r
}
function date(value){
 if(!value)return ''
 return new Date(value).toISOString().slice(0,10)
}
export async function membership(db,env,g,input){
 const {op,token,code,nonce,consent,quote}=input
 const now=Date.now(),s=await db.get('member')||{}
 const save=()=>db.put('member',s)
 const internal=op==='start'||op==='cancel'
 if(!internal&&(!token||s.ticket!==token||!(s.expires>now)))return fail('Expired checkout. Reopen VIP 09.',401)
 if(internal&&input.uid===env.OWNER)return json({access:true,owner:true})
 if(s.merchant&&s.merchant!==env.MERCHANT)throw Error("Merchant changed")
 if(s.subscription){
  let sub
  try{sub=await g.subscription.find(s.subscription)}
  catch(e){
   if(e.type!=='notFoundError'||!s.creating||now-s.creating<120000)throw e
   // Keep the same subscription ID on retries after a confirmed missing record.
   s.retry=s.subscription;delete s.subscription;delete s.creating;await save()
  }
  if(sub){
   if(sub.id!==s.subscription||sub.planId!==env.PLAN||Number(sub.price)!==99||sub.merchantAccountId!==env.USD)throw Error('Wrong subscription')
   if(s.creating){
    if(s.trial)s.redeemed=true
    delete s.creating
    await save()
   }
   const end=date(sub.nextBillingDate||sub.firstBillingDate)
   if(sub.status==='Active'&&end&&(!s.through||end>s.through)){s.through=end;await save()}
   if(op==='cancel'&&['Active','Pending','Past Due'].includes(sub.status)){
    requireResult(await g.subscription.cancel(sub.id))
    sub.status='Canceled'
   }
   if(sub.status==='Active')return json({access:true,renew:true,through:s.through})
   if(['Canceled','Expired'].includes(sub.status)){
    if(s.through&&s.through>date(now))return json({access:true,renew:false,through:s.through})
    s.previous=s.subscription
    delete s.subscription;delete s.through;delete s.ticket;delete s.quote
    await save()
    if(!internal)return fail('Reopen VIP 09 to subscribe again.',409)
   }else return json({waiting:true,status:sub.status,renew:true})
  }
 }
 if(op==='cancel')return fail('No renewable membership',409)
 if(op==='start'){
  if(!s.ticket||s.expires<now+30000){
   s.ticket=crypto.randomUUID();s.expires=now+1800000
   delete s.quote
   await save()
  }
  return json({ticket:s.ticket})
 }
 if(op==='quote'){
  if(typeof code!=='string')return fail('Invalid code.')
  if(code){
   if(s.redeemed)return fail('The introductory year was already used on this account.')
   if(!s.attempt||now-s.attempt.time>900000)s.attempt={count:0,time:now}
   if(s.attempt.count>=5)return fail('Try again in 15 minutes.',429)
   if(!env.PROMO||code!==env.PROMO){
    s.attempt.count++;await save()
    return fail('Invalid code. No payment taken.')
   }
  }
  s.trial=!!code;s.quote=random()
  delete s.method
  await save()
  const result=await g.clientToken.generate({merchantAccountId:env.USD})
  return json({quote:s.quote,trial:s.trial,client:result.clientToken,google:env.GOOGLE_ID})
 }
 if(!s.quote||quote!==s.quote||consent!==terms)return fail('Confirm the annual terms first.',403)
 if(typeof nonce!=='string'||!nonce||nonce.length>2048)return fail('Invalid payment reference')
 if(op==='vault'){
  if(!s.customer){
   const customer=requireResult(await g.customer.create({id:random()})).customer
   s.customer=customer.id;await save()
  }
  // Payment fields and wallet credentials go directly to Braintree.
  const result=await g.paymentMethod.create({customerId:s.customer,paymentMethodNonce:nonce,options:{verifyCard:true,verificationMerchantAccountId:env.USD}})
  if(!result.success)return fail('Payment method verification failed. Try another method.',402)
  const pm=result.paymentMethod
  if(!pm?.token||pm.customerId!==s.customer)throw Error('Wrong vault')
  const type=g.classify(pm)
  if(!type)return fail('This method is not eligible for recurring billing.')
  s.method={token:pm.token,challenge:type==='card'||(type==='google'&&!(pm.isNetworkTokenized||pm.networkTokenized))}
  await save()
  if(s.method.challenge){
   const r=requireResult(await g.paymentMethodNonce.create(pm.token))
   return json({challenge:r.paymentMethodNonce.nonce,bin:pm.bin||pm.sourceCardBin})
  }
 }else if(op==='verified'&&s.method?.challenge){
  const n=await g.paymentMethodNonce.find(nonce)
  if(!n?.threeDSecureInfo?.liabilityShifted)return fail('Card authentication failed.',402)
 }else return fail('Invalid action',400)
 const id=s.retry||random()
 delete s.retry
 s.merchant=env.MERCHANT;s.subscription=id;s.creating=now
 s.accepted={at:new Date(now).toISOString(),terms,trial:s.trial}
 await save()
 const result=await g.subscription.create({
  id,planId:env.PLAN,merchantAccountId:env.USD,price,neverExpires:true,
  ...(s.method.challenge?{paymentMethodNonce:nonce}:{paymentMethodToken:s.method.token}),
  ...(s.trial?{trialPeriod:true,trialDuration:12,trialDurationUnit:'month'}:{trialPeriod:false})
 })
 if(!result.success){
  // A duplicate-ID response may mean a prior request succeeded.
  try{await g.subscription.find(id)}catch(e){
   if(e.type!=='notFoundError')throw e
   delete s.subscription;delete s.creating;delete s.method;await save()
   return fail('Subscription declined. Reopen VIP 09 or try another method.',402)
  }
 }
 if(s.trial)s.redeemed=true
 delete s.creating;delete s.method;delete s.quote
 await save()
 return json({enrolled:true})
}
