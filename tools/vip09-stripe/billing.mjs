export function stripe(secret){
 return async(path,fields,id)=>{
  const headers={Authorization:'Bearer '+secret,'Stripe-Version':fields?.ui_mode==='elements'||path.startsWith('checkout/sessions/')?'2026-12-16.endive':'2025-03-31.basil'}
  if(id)headers['Idempotency-Key']=id
  const res=await fetch('https://api.stripe.com/v1/'+path,{method:fields?'POST':'GET',headers,body:fields?new URLSearchParams(fields):undefined,signal:AbortSignal.timeout(15000)})
  const obj=await res.json()
  if(!res.ok){
   const err=Error(obj.error?.message||'Stripe API error')
   err.status=res.status
   throw err
  }
  return obj
 }
}
export function annual(p){
 return p?.active===true&&p.livemode===true&&p.currency==='usd'&&p.unit_amount===9900&&p.recurring?.interval==='year'&&p.recurring.interval_count===1
}
export function checkout(env,uid,trial,time){
 const base='https://faissalness.github.io/vip-09/'
 const form={mode:'subscription',payment_method_collection:'always',client_reference_id:uid,
  'line_items[0][price]':env.PRICE,'line_items[0][quantity]':'1',
  'payment_method_types[0]':'card',
  'subscription_data[metadata][fj_uid]':uid,
  'subscription_data[metadata][fj_offer]':trial?'intro':'annual',
  success_url:base+'?joined=1',cancel_url:base,
  'custom_text[submit][message]':trial?'No charge today. Then USD 99 every year after your first year unless you cancel in VIP 09.':'USD 99 today and annually until cancelled in VIP 09.'}
 if(env.PAYPAL==='yes')form['payment_method_types[1]']='paypal'
 if(trial){
  const next=new Date(time)
  next.setUTCFullYear(next.getUTCFullYear()+1)
  if(next.getUTCMonth()!==new Date(time).getUTCMonth())next.setUTCDate(0)
  form['subscription_data[trial_period_days]']=String(Math.round((next-time)/86400000))
  form['subscription_data[trial_settings][end_behavior][missing_payment_method]']='cancel'
 }
 return form
}
export async function membership(db,env,api,{uid,op,code}){
 const s=await db.get('state')||{},now=Date.now()
 const save=()=>db.put('state',s)
 const locked={offer:true,used:!!s.used}
 if(s.account&&s.account!==env.ACCOUNT)throw Error('Different Stripe account')
 if(s.draft){
  const d=s.draft
  if(now-d.time>23*3600000)throw Error('Check unresolved checkout in Stripe')
  const session=await api('checkout/sessions',d.form,d.key)
  if(!session.livemode||session.client_reference_id!==uid||!session.id)throw Error('Wrong session')
  s.pending={id:session.id,trial:d.trial,inline:d.form.ui_mode==='elements'};delete s.draft;await save()
 }
 let open
 if(s.pending){
  const session=await api('checkout/sessions/'+s.pending.id)
  if(!session.livemode||session.client_reference_id!==uid||session.mode!=='subscription'||session.id!==s.pending.id)throw Error('Payment binding mismatch')
  if(session.status==='complete'){
   if(!session.subscription)return {waiting:true,status:'Processing'}
   s.sub=session.subscription
   if(s.pending.trial)s.used=true
   delete s.pending;await save()
  }else if(session.status==='expired'){delete s.pending;await save()}
  else if(session.status==='open')open=session
  else return {waiting:true,status:'Processing'}
 }
 if(s.sub){
  const path='subscriptions/'+s.sub
  let sub=await api(path)
  const item=sub.items?.data?.[0]
  if(!sub.livemode||sub.id!==s.sub||sub.metadata?.fj_uid!==uid||sub.items.data.length!==1||item.price.id!==env.PRICE||item.quantity!==1)throw Error('Subscription mismatch')
  if(!['canceled','incomplete_expired'].includes(sub.status)){
   if(op==='cancel'&&!sub.cancel_at_period_end)sub=await api(path,{cancel_at_period_end:'true'},'fj-stop-'+s.sub)
   if(op==='start'){
    try{await configureRenewal(api,env,sub)}
    catch{console.error('VIP renewal setting pending. Check Stripe subscription write permission.')}
   }
   const end=sub.cancel_at||item.current_period_end||sub.current_period_end
   const renew=!sub.cancel_at_period_end&&!sub.cancel_at
   if(['active','trialing'].includes(sub.status)&&end*1000>now){
    return {access:true,renew,through:new Date(end*1000).toISOString().slice(0,10)}
   }
   return {waiting:true,status:sub.status,renew}
  }
  delete s.sub;await save()
 }
 const inline=op==='inline'&&!!env.PUBLISHABLE_KEY
 if(op!=='checkout'&&!inline)return {...locked,used:!!s.used,inline:!!env.PUBLISHABLE_KEY}
 if(typeof code!=='string'||code.length>64)return {error:'Invalid promo code.'}
 const trial=!!code
 if(trial){
  if(s.used)return {error:'This account already used its introductory year.'}
  if(!s.attempt||now-s.attempt.time>900000)s.attempt={count:0,time:now}
  if(s.attempt.count>=5)return {error:'Try again in 15 minutes.'}
  if(!env.PROMO||code!==env.PROMO){
   s.attempt.count++;await save()
   return {error:'Invalid promo code. No charge made.'}
  }
 }
 if(open&&(s.pending.trial!==trial||!!s.pending.inline!==inline)){
  const expired=await api('checkout/sessions/'+open.id+'/expire',{})
  if(expired.status!=='expired')throw Error('Checkout changed')
  delete s.pending;await save();open=null
 }
 if(!open){
  s.account=env.ACCOUNT
  s.draft={key:crypto.randomUUID(),time:now,trial,form:checkout(env,uid,trial,now)}
  if(inline){
   const form=s.draft.form
   form.ui_mode='elements'
   form.return_url=form.success_url
   delete form.success_url
   delete form.cancel_url
   delete form['custom_text[submit][message]']
  }
  await save()
  let session
  try{session=await api('checkout/sessions',s.draft.form,s.draft.key)}
  catch(e){if(e.status===400||e.status===403){delete s.draft;await save()}throw e}
  if(!session.livemode||session.client_reference_id!==uid||session.mode!=='subscription'||!session.id)throw Error('Bad session')
  s.pending={id:session.id,trial,inline};delete s.draft;await save()
  open=session
 }
 if(inline){
  if(!open.client_secret)throw Error('Missing Stripe session secret')
  return {secret:open.client_secret,key:env.PUBLISHABLE_KEY,trial}
 }
 if(!open.url?.startsWith('https://checkout.stripe.com/'))throw Error('Wrong host')
 return {url:open.url}
}

export async function configureRenewal(api,env,sub){
 if(!sub.livemode||!sub.metadata?.fj_uid||!['intro','annual'].includes(sub.metadata.fj_offer)
   ||sub.items?.data?.length!==1||sub.items.data[0].price.id!==env.PRICE||sub.items.data[0].quantity!==1
   ||!['active','trialing','past_due'].includes(sub.status)||sub.cancel_at||sub.cancel_at_period_end
   ||sub.pause_collection||sub.collection_method!=='charge_automatically'
   ||sub.payment_settings?.save_default_payment_method==='on_subscription')return false
 const updated=await api('subscriptions/'+sub.id,{
  'payment_settings[save_default_payment_method]':'on_subscription',
  proration_behavior:'none'
 },'fj-renew-default-'+sub.id+'-'+Math.floor(Date.now()/3600000))
 if(updated.id!==sub.id||updated.payment_settings?.save_default_payment_method!=='on_subscription')throw Error('Renewal setting not saved')
 return true
}
export async function reconcile(api,env){
 if(!env.PRICE||!env.ACCOUNT||(await api('account')).id!==env.ACCOUNT)throw Error('Check Stripe account')
 let cursor='',calls=1,failed=false
 do{
  const page=await api('subscriptions?price='+encodeURIComponent(env.PRICE)+'&limit=100'+cursor)
  calls++
  for(const sub of page.data){
   try{if(await configureRenewal(api,env,sub))calls++}
   catch{failed=true;calls++}
   if(calls>=45)break
  }
  cursor=page.has_more?'&starting_after='+encodeURIComponent(page.data.at(-1).id):''
 }while(cursor&&calls<45)
 if(failed)throw Error('Check Stripe subscription write permission')
}
