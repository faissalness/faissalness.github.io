import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'
import {getApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'
const host='__FJ_ENDPOINT__',box=document.querySelector('#private-home')
const blank=box.innerHTML
let current,epoch=0
async function show(user,op='start'){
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
  const r=await fetch(host+'/'+op,{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store'})
  const result=await r.json()
  if(epoch!==n)return
  if(!r.ok)throw Error('Unavailable')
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
   card.append(cancelButton());link('Check again',retry)
  }else if(result.ticket){
   say('$99 USD per year. Renews automatically until cancelled. Apply a promo code on the next screen.')
   link('Continue to checkout',()=>location.assign(host+'/#'+result.ticket))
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
