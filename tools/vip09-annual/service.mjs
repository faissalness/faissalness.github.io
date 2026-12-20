import bt from 'braintree'
import {membership,fail,json} from './member.mjs'
import {page,client,content,association} from './bundle.mjs'
const site='https://faissalness.github.io'
async function account(req,env){
 const auth=req.headers.get('Authorization')||''
 if(!auth.startsWith('Bearer '))return
 const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+env.FIREBASE_KEY,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:auth.slice(7)})})
 if(!r.ok)return
 const u=(await r.json()).users?.[0]
 if(!u?.emailVerified||u.disabled||!u.localId)return
 if(u.localId===env.OWNER)return u.localId
 const f=await fetch('https://firestore.googleapis.com/v1/projects/fj-website-384fd/databases/(default)/documents/users/'+encodeURIComponent(u.localId),{headers:{Authorization:auth}})
 if(f.ok&&(await f.json()).fields?.approved?.booleanValue===true)return u.localId
}

function gateway(env){
 const g=new bt.BraintreeGateway({environment:bt.Environment.Production,merchantId:env.MERCHANT,publicKey:env.PUBLIC_KEY,privateKey:env.PRIVATE_KEY})
 g.classify=p=>p instanceof bt.CreditCard?'card':p instanceof bt.PayPalAccount?'paypal':p instanceof bt.AndroidPayCard?'google':p instanceof bt.ApplePayCard?'apple':null
 return g
}
export class Vip {
 constructor(state,env){this.db=state.storage;this.env=env;this.queue=Promise.resolve()}
 async fetch(req){
  const task=this.queue.then(async()=>membership(this.db,this.env,gateway(this.env),await req.json()))
  this.queue=task.catch(()=>{})
  return task.catch(()=>fail('Verification unavailable. Return to FJ to check your membership.',503))
 }
}
export default {
 async fetch(req,env){
  const url=new URL(req.url),p=url.pathname
  const serve=(body,type)=>new Response(body,{headers:{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}})
  if(p==='/.well-known/apple-developer-merchantid-domain-association')return serve(Uint8Array.from(atob(association),c=>c.charCodeAt(0)),'application/octet-stream')
  if(p==='/')return serve(page,'text/html; charset=utf-8')
  if(p==='/checkout.js')return serve(client,'application/javascript; charset=utf-8')
  if(p==='/health'){
   if(!env.PRIVATE_KEY||!env.PROMO||!env.ACCESS||!association)return fail('Unconfigured',503)
   return json({ready:true,release:env.RELEASE})
  }
  if(p==='/check'&&req.headers.get('Authorization')==='Bearer '+env.TEST_KEY&&env.TEST_KEY){
   try{
    const plan=await gateway(env).plan.find(env.PLAN)
    return json({ok:plan.id===env.PLAN&&+plan.price===99&&+plan.billingFrequency===12})
   }catch{return fail('Gateway unavailable',503)}
  }
  if(!['/start','/cancel','/pay'].includes(p))return fail('Not found',404)
  const expected=p==='/pay'?url.origin:site
  if(req.headers.get('Origin')!==expected)return fail('Wrong origin',403)
  const headers={'Access-Control-Allow-Origin':expected,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Cache-Control':'no-store'}
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(req.method!=='POST')return fail('POST required',405)
  try{
   let data,object
   if(p!=='/pay'){
    const uid=await account(req,env)
    if(!uid)return new Response('{"error":"Sign in to an approved FJ account."}',{status:401,headers})
    object=env.ACCESS.idFromName(uid)
    data={op:p.slice(1),uid}
   }else{
    if(!req.headers.get('Content-Type')?.startsWith('application/json')||Number(req.headers.get('Content-Length'))>5000)return fail('Invalid request')
    const {op,ticket,nonce,consent,quote,code}=await req.json()
    if(!['quote','vault','verified'].includes(op)||!/^([a-f0-9]{64})[.]([a-f0-9-]{36})$/.test(ticket))return fail('Invalid checkout session',403)
    const [key,token]=ticket.split('.')
    object=env.ACCESS.idFromString(key)
    data={op,token,nonce,consent,quote,code}
   }
   const response=await env.ACCESS.get(object).fetch('https://internal/',{method:'POST',body:JSON.stringify(data)})
   const value=await response.json()
   if(p==='/start'&&value.access)value.content=content
   if(value.ticket)value.ticket=object.toString()+'.'+value.ticket
   return Response.json(value,{status:response.status,headers})
  }catch{return Response.json({error:'Service temporarily unavailable.'},{status:503,headers})}
 }
}

