import {stripe,membership,annual,reconcile} from './billing.mjs'
import {content} from './bundle.mjs'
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


export class Vip{
 constructor(state,env){this.db=state.storage;this.env=env;this.queue=Promise.resolve()}
 async fetch(req){
  const job=this.queue.then(async()=>membership(this.db,this.env,stripe(this.env.STRIPE),await req.json()))
  this.queue=job.catch(()=>{})
  return Response.json(await job)
 }
}
export default {
 async scheduled(event,env){
  await reconcile(stripe(env.STRIPE),env)
 },
 async fetch(req,env){
  const op=new URL(req.url).pathname.slice(1)
  const headers={'Access-Control-Allow-Origin':site,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store'}
  const send=(v,status=200)=>Response.json(v,{status,headers})
  try{
   if(op==='health')return send({ready:!!(env.STRIPE&&env.PROMO&&env.PRICE&&env.ACCESS&&env.ACCOUNT&&env.OWNER&&env.FIREBASE_KEY),inline:!!env.PUBLISHABLE_KEY,release:env.RELEASE})
   if(op==='check'&&env.TEST_KEY&&req.headers.get('Authorization')==='Bearer '+env.TEST_KEY){
    const api=stripe(env.STRIPE)
    const a=await api('account')
    return send({ok:a.id===env.ACCOUNT&&a.charges_enabled&&annual(await api('prices/'+env.PRICE))})
   }
   if(!['start','inline','checkout','cancel'].includes(op)||req.headers.get('Origin')!==site)return send({},403)
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
   if(req.method!=='POST')return send({},405)
   const uid=await account(req,env)
   if(!uid)return send({error:'Sign in with an approved FJ account.'},401)
   if(uid===env.OWNER)return send({access:true,owner:true,content})
   const code=['checkout','inline'].includes(op)?(await req.json()).code:''
   const object=env.ACCESS.get(env.ACCESS.idFromName(uid))
   const response=await object.fetch('https://internal/',{method:'POST',body:JSON.stringify({uid,op,code})})
   const value=await response.json()
   if(value.access)value.content=content
   return send(value)
  }catch{return send({error:'Unable to verify billing. Please check membership again.'},503)}
 }
}
