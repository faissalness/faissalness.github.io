import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'
import {getApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'
const host='__FJ_ENDPOINT__',box=document.querySelector('#private-home')
const blank=box.innerHTML
let current,epoch=0
async function show(user,op='start',code=''){
 const n=++epoch
 box.innerHTML=blank
 const card=box.querySelector('.hero-copy')
 const say=t=>card.querySelector('.hero-intro').textContent=t
 function link(label,cb){
  const b=document.createElement('button')
  b.type='button';b.className='primary-button';b.textContent=label
  b.style.marginTop='18px';b.onclick=cb;card.append(b)
 }
 if(!user)return
 const retry=()=>show(current)
 try{
  const token=await user.getIdToken()
  if(epoch!==n)return
  const r=await fetch(host+'/'+op,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({code}),cache:'no-store'})
  const result=await r.json()
  if(epoch!==n)return
  if(!r.ok)throw Error('Unavailable')
  if(result.url){
   if(!result.url.startsWith('https://checkout.stripe.com/'))throw Error()
   return location.assign(result.url)
  }
  if(result.error){say(result.error);link('Return',retry);return}
  if(op==='cancel')return retry()
  if(result.access){
   box.innerHTML=result.content
   if(!result.owner){
    const area=box.querySelector('.hero-copy')
    const p=document.createElement('p');p.className='hero-intro'
    p.textContent=result.renew?'Annual membership · $99 USD'+(result.through?' · Next billing date: '+result.through:''):'Renewal cancelled · Access until '+result.through
    area.append(p)
    if(result.renew)area.append(cancelButton())
   }
  }else if(result.waiting){
   say('Membership status: '+result.status+'. Automatic renewal can be stopped below.')
   if(result.renew)card.append(cancelButton());link('Check again',retry)
  }else if(result.offer){
   say('$99 USD today and every year until cancelled. An eligible promo gives you the first year free, then $99 USD per year. A payment method is required. Cancel renewal here before your next billing date.')
   const input=document.createElement('input')
   input.placeholder='Promo code (optional)'
   input.setAttribute('aria-label','Promo code')
   input.style.cssText='display:block;width:100%;max-width:330px;font-size:16px;background:#111;color:white;border:1px solid #666;padding:15px;margin-top:20px;border-radius:8px'
   if(!result.used)card.append(input)
   else say('$99 USD today and every year until cancelled. You have already used the free year.')
   link('Review terms and payment',()=>show(user,'checkout',input.value.trim()))
  }else throw Error()
 }catch{
  if(n!==epoch)return
  say('Unable to verify your membership. Check your connection and sign-in.')
  link('Retry',retry)
 }
}
function cancelButton(){
 const b=document.createElement('button')
 b.type='button';b.className='primary-button';b.style.marginTop='16px'
 b.textContent='Cancel renewal'
 b.onclick=()=>{if(current&&confirm('Stop automatic renewal? Your current term will remain available.'))show(current,'cancel')}
 return b
}
let auth
for(let i=0;i<100&&!auth;i++){
 try{auth=getAuth(getApp())}catch{await new Promise(r=>setTimeout(r,100))}
}
if(auth)onAuthStateChanged(auth,u=>{current=u;show(u)})
else box.querySelector('.hero-intro').textContent='Sign-in is unavailable. Reload the page.'
addEventListener('pagehide',()=>{epoch++;box.innerHTML=blank})
addEventListener('pageshow',e=>{if(e.persisted)show(current)})
