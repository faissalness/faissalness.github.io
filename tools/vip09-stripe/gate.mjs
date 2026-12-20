import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'
import {getApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'
const host='__FJ_ENDPOINT__',box=document.querySelector('#private-home')
let library
function stripeJS(){
 if(!library)library=new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src='https://js.stripe.com/endive/stripe.js'
  s.onload=()=>resolve(window.Stripe);s.onerror=reject;document.head.append(s)
 })
 return library
}
function offer(result,user,n){
 box.classList.add('membership')
 box.innerHTML=`<style>
#private-home.membership:not([hidden]){display:grid;grid-template-columns:100%;place-items:center;min-height:calc(100svh - 112px);padding:24px 12px 54px;overflow:visible;animation:none}
.membership .vip-paper{box-sizing:border-box;position:relative;width:min(100%,560px);margin:auto;background:#faf8f1;color:#171915;padding:26px clamp(20px,4vw,48px) 30px;text-align:center;font:15px/1.35 Arial,sans-serif;box-shadow:0 12px 70px #0008;color-scheme:light;isolation:isolate}
.vip-paper :is(button,input){font:inherit;letter-spacing:normal;color:inherit;border:0;background:none;text-transform:none;cursor:pointer}
.vip-paper :is(button,input):focus-visible{outline:3px solid #1561af;outline-offset:3px}
.vip-paper p{margin:0}.vip-paper .folio{display:flex;align-items:center;justify-content:space-between;font:600 11px/1.2 var(--mono,monospace);letter-spacing:.13em;text-transform:uppercase;border-top:3px solid;padding:9px 0;border-bottom:1px solid}
.vip-paper .folio b{display:flex;gap:6px;align-items:center}
.vip-paper .folio b:before{content:'';background:#bc3219;width:7px;height:7px;border-radius:50%}
.vip-paper .vip-title{font:900 clamp(54px,11vw,86px)/1 Georgia,'Times New Roman',serif;letter-spacing:-.08em;color:#131512;margin:0;white-space:nowrap;padding-right:.07em}
.vip-paper .vip-title i{font-weight:bold;letter-spacing:-.09em;color:#ad311c}
.vip-paper .nameplate{display:flex;align-items:center;gap:16px;margin:22px 0 24px}
.vip-paper .wave{flex:1;min-width:0;color:#a52a18}
.vip-paper .wave:last-child{transform:scaleX(-1)}
.vip-paper .plan{display:grid;width:100%;grid-template-columns:auto 1fr auto;align-items:center;text-align:left;gap:6px 12px;background:#eff4df;border:2px solid #1c2119;padding:16px 17px;border-radius:5px}
.plan .tick{background:#1b2217;color:#d4fc78;height:22px;width:22px;border-radius:50%;display:grid;place-items:center;font:bold 16px Arial;grid-row:1/3}
.plan strong{font:700 clamp(20px,4vw,25px)/1.15 Georgia,serif;letter-spacing:-.04em}
.plan .amount{font-weight:750;font-size:21px;letter-spacing:-.04em;justify-self:end}
.plan .amount small{font-size:11px;letter-spacing:0}
.plan .renewal{grid-column:2/4;font:14px/1.4 Arial,sans-serif;color:#41483c}
.vip-paper .promo{display:flex;border:1px solid #9c9b92;border-radius:4px;overflow:hidden;background:#fff;margin-top:8px;align-items:center}
.vip-paper label,.vip-paper .paylabel{display:block;font:bold 15px/1.3 Arial,sans-serif;text-align:left;margin:22px 0 7px}
.vip-paper label span{font-weight:400;color:#5d5b54}
.vip-paper .promo input{min-width:0;padding:13px;font-size:16px;flex:1;cursor:text}
.vip-paper .promo:focus-within{outline:2px solid #1561af}
.vip-paper .promo input:focus{outline:none}
.vip-paper .apply{padding:7px 15px;border-left:1px solid #d5d4cb;font-weight:700;text-decoration:underline;text-underline-offset:3px}
.vip-paper .status{color:#932616;font-size:14px;text-align:left;margin-top:10px}
.vip-paper .status:empty{display:none}
.vip-paper .status.good{color:#245e2b}
.vip-paper .due{display:flex;justify-content:space-between;align-items:baseline;padding:16px 0;border-top:1px solid #b5b4aa;margin-top:22px;font-weight:700;font-size:16px}
.vip-paper .due b{font:bold 26px/1 Georgia,serif;letter-spacing:-.04em}
.vip-paper .primary{display:flex;align-items:center;justify-content:center;gap:14px;width:100%;min-height:54px;padding:12px;background:#151713;color:#fff;font:bold 17px Arial,sans-serif;border-radius:4px}
.vip-paper .primary:after{content:'\\2192';font-size:23px;line-height:1;color:#d1ff71}
.vip-paper .primary:hover{background:#30362a}
.vip-paper button:disabled{opacity:.55;cursor:wait}
.vip-paper .secure{display:flex;justify-content:center;align-items:center;gap:6px;margin-top:16px;font:12px Arial,sans-serif;color:#53544c}
.vip-paper .note{font-size:14px;text-align:left;margin-bottom:12px}
.vip-paper .edit{font-size:14px;text-decoration:underline;margin:14px auto 0}
.vip-paper #vip-payment{text-align:left}
.vip-paper [hidden]{display:none!important}
@media(max-width:500px){
 #private-home.membership:not([hidden]){padding:12px 10px 24px;min-height:0}
 .membership .vip-paper{padding:18px 16px 24px}
 .vip-paper .nameplate{gap:9px;margin:19px 0}
 .vip-paper .plan{padding:13px 10px;gap:5px 8px}
 .plan .amount{font-size:18px}.plan .renewal{font-size:13px}.plan .tick{width:18px;height:18px;font-size:13px}
 .vip-paper .folio{font-size:9px}
}
</style>
<article class="vip-paper">
<div class="folio"><b>FJ Membership</b><span>Frequency No. 09</span></div>
<div class="nameplate"><svg class="wave" viewBox="0 0 100 56" aria-hidden="true"></svg><h1 class="vip-title" id="hero-title">VIP <i>09</i></h1><svg class="wave" viewBox="0 0 100 56" aria-hidden="true"></svg></div>
<button type="button" class="plan" aria-pressed="true" aria-controls="vip-details">
<span class="tick" aria-hidden="true">&#10003;</span><strong>Annual plan</strong><span class="amount">$99 <small>USD</small></span>
<span class="renewal">Renews yearly. Cancel anytime.</span>
</button>
<div id="vip-details">
<div id="promo-entry"><label for="vip-code">Promo code <span>(optional)</span></label>
<div class="promo"><input id="vip-code" placeholder="Enter code" autocomplete="off" spellcheck="false" maxlength="64"><button type="button" class="apply">Apply</button></div></div>
<div id="vip-fields" hidden><div class="paylabel">Payment details</div><div id="vip-payment"></div></div>
<div class="due"><span>Due today</span><b>$99.00</b></div>
<p class="note" hidden></p>
<p class="status" role="status" aria-live="polite"></p>
<button type="button" class="primary">Proceed to checkout</button>
<button type="button" class="edit" hidden>Edit details</button>
<div class="secure"><svg width="12" height="14" viewBox="0 0 12 14" stroke="currentColor" fill="none" stroke-width="1.4" aria-hidden="true"><rect x="1" y="6" width="10" height="7" rx="1"/><path d="M3 6V4a3 3 0 0 1 6 0v2"/></svg>Secure checkout with Stripe</div>
</div></article>`
 const $=sel=>box.querySelector(sel)
 for(const svg of box.querySelectorAll('.wave')){
  for(let i=0;i<17;i++){
   const line=document.createElementNS(svg.namespaceURI,'path')
   line.setAttribute('d','M0 28 C22 '+(28-i*1.7)+' 27 '+(28+i*2.7)+' 50 28 S80 '+(28-i*3.1)+' 100 28')
   line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','.65');line.setAttribute('fill','none')
   svg.append(line)
  }
 }
 const input=$('#vip-code'),apply=$('.apply'),next=$('.primary'),status=$('.status'),edit=$('.edit'),fields=$('#vip-fields'),note=$('.note')
 let busy=false,applied='',trial=false,actions=null,element=null,review=false,inline=result.inline===true
 const live=()=>n===epoch&&user===current
 function message(text,good=false){status.textContent=text;status.classList.toggle('good',good)}
 function disabled(b){
  busy=b;next.disabled=b;apply.disabled=b;input.disabled=b||trial;edit.disabled=b
 }
 function price(code){
  trial=!!code;applied=code;input.value=code
  $('.due b').textContent=trial?'$0.00':'$99.00'
  $('.renewal').textContent=trial?'First year free. Then $99/year until cancelled.':'Renews yearly. Cancel anytime.'
  apply.textContent=trial?'Remove':'Apply'
  input.disabled=trial
  message(trial?'Promo applied. Payment method required.':'',true)
 }
 function reset(){
  actions=null
  element?.destroy();element=null
  fields.hidden=true;$('#vip-payment').replaceChildren()
 }
 function toggle(on){
  review=on;note.hidden=!on;edit.hidden=!on
  $('#promo-entry').hidden=result.used||on
  fields.hidden=on||!actions
  note.textContent=trial?'$0 today. You authorize $99 USD in one year and annually until cancelled.':'You authorize $99 USD today and annually until cancelled.'
  next.textContent=on?(trial?'Start free year':'Pay $99 and subscribe'):'Proceed to checkout'
 }
 async function request(code,go=false){
  if(busy||!live())return
  disabled(true);message(inline?'Loading secure fields…':'Checking…')
  try{
   const token=await user.getIdToken()
   if(!live())return
   const response=await fetch(host+(inline?'/inline':'/checkout'),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({code})})
   const data=await response.json()
   if(!live())return
   if(inline&&response.status>=500)throw Error()
   if(!response.ok||data.error){message(data.error||'Checkout unavailable. Try again.');return}
   if(data.access||data.waiting){show(user);return}
   if(data.url?.startsWith('https://checkout.stripe.com/')){
    inline=false;reset();price(code)
    if(go)location.assign(data.url)
    return
   }
   if(!data.secret||!data.key||data.trial!==!!code)throw Error()
   reset();price(code)
   const Stripe=await stripeJS()
   if(!live())return
   const sdk=Stripe(data.key).initCheckoutElementsSdk({clientSecret:data.secret,elementsOptions:{appearance:{theme:'stripe',variables:{colorPrimary:'#182016',colorBackground:'#ffffff',colorText:'#191b15',borderRadius:'4px',fontFamily:'Arial, sans-serif',spacingUnit:'4px'}}}})
   const ready=await sdk.loadActions()
   if(!live())return
   if(ready.type!=='success')throw Error()
   actions=ready.actions
   element=sdk.createPaymentElement({layout:'tabs'})
   fields.hidden=false
   element.mount('#vip-payment')
   element.on('loaderror',()=>{if(live()){inline=false;reset();message('Continue to Stripe for payment details.')}})
   if(go)message('Confirm your payment details below.')
  }catch{
   if(live()){
    reset();inline=false
    message('Continue to Stripe for secure payment. Your code will be checked again.')
   }
  }finally{if(live())disabled(false)}
 }
 $('#promo-entry').hidden=!!result.used
 $('.plan').onclick=()=>{if(!review)(result.used||trial?next:input).focus()}
 apply.onclick=()=>{
  if(trial){request('');return}
  if(!input.value.trim()){message('Enter a promo code first.');input.focus();return}
  request(input.value.trim())
 }
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click()}}
 edit.onclick=()=>{toggle(false);message('')}
 next.onclick=async()=>{
  if(!live()||busy)return
  const code=input.value.trim()
  if(!actions||code!==applied){await request(code,true);return}
  if(!review){message('');toggle(true);return}
  disabled(true)
  try{
   const r=await actions.confirm({email:user.email,returnUrl:'https://faissalness.github.io/vip-09/?joined=1'})
   if(!live())return
   if(r.type==='error'){toggle(false);message(r.error.message);return}
   show(user)
  }catch{if(live()){toggle(false);message('Check your payment details and try again.')}}
  finally{if(live())disabled(false)}
 }
 if(inline)request('')
}
const blank=box.innerHTML
let current,epoch=0
async function show(user,op='start',code=''){
 const n=++epoch
 box.classList.remove('membership');box.innerHTML=blank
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
  }else if(result.offer){offer(result,user,n)}else throw Error()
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
addEventListener('pagehide',()=>{epoch++;box.classList.remove('membership');box.innerHTML=blank})
addEventListener('pageshow',e=>{if(e.persisted)show(current)})
