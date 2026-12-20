(async()=>{
'use strict'
const $=id=>document.getElementById(id)
const ticket=location.hash.slice(1)
history.replaceState(null,'','/')
const home='https://faissalness.github.io/vip-09/'
const msg=m=>$('msg').textContent=m
const done=()=>location.replace(home)
const terms='vip09-usd99-annual-v1'
let offer,busy=false,started=false,three,client
function load(url){
 return new Promise((ok,no)=>{
  const s=document.createElement('script')
  s.src=url;s.onload=ok;s.onerror=no;document.head.append(s)
 })
}
const sdk=name=>load('https://js.braintreegateway.com/web/3.148.0/js/'+name+'.min.js')
async function api(op,body={}){
 const r=await fetch('/pay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket,op,...body})})
 const v=await r.json()
 if(!r.ok)throw Error(v.error||'Checkout unavailable.')
 if(v.access||v.waiting){done();throw Error('Returning to FJ.')}
 return v
}
const problem=()=>msg('Payment not confirmed. Check existing membership before retrying.')
const consent=()=>{if(!$('accept').checked||!offer||busy)throw Error('Confirm the renewal terms first.')}
async function enroll(payload){
 consent()
 busy=true
 $('methods').inert=true
 msg('Confirming membership…')
 try{
  const args={quote:offer.quote,consent:terms}
  let result=await api('vault',{...args,nonce:payload.nonce})
  if(result.challenge){
   const secure=await three
   const auth=await secure.verifyCard({
    nonce:result.challenge,amount:offer.trial?'0.00':'99.00',
    bin:result.bin||payload.details?.bin,
    additionalInformation:{recurringFrequency:'336'},
    onLookupComplete:(_,next)=>next()
   })
   result=await api('verified',{...args,nonce:auth.nonce})
  }
  if(!result.enrolled)throw Error('Check membership.')
  $('methods').hidden=true;$('accept').disabled=true;msg('Subscription submitted. Returning to FJ…')
  setTimeout(done,850)
 }finally{
  busy=false;$('methods').inert=false
 }
}
async function cards(){
 await sdk('hosted-fields')
 const fields=await braintree.hostedFields.create({client,styles:{input:{color:'#fff','font-size':'16px'},'.invalid':{color:'#ff9999'}},
 fields:{number:{selector:'#number',placeholder:'Card number'},expirationDate:{selector:'#expiry',placeholder:'MM / YY'},cvv:{selector:'#cvv',placeholder:'CVV'}}})
 $('card').hidden=false
 $('submit').onclick=async()=>{
  try{consent();await enroll(await fields.tokenize())}catch{problem()}
 }
}
async function paypalButton(){
 await sdk('paypal-checkout')
 const pp=await braintree.paypalCheckout.create({client})
 await pp.loadPayPalSDK({vault:true,components:'buttons'})
 const btn=paypal.Buttons({fundingSource:paypal.FUNDING.PAYPAL,
  createBillingAgreement:()=>{consent();return pp.createPayment({flow:'vault',billingAgreementDescription:$('text').textContent})},
  onApprove:async data=>enroll(await pp.tokenizePayment(data)),
  onCancel:()=>msg('PayPal cancelled.'),onError:problem})
 if(!btn.isEligible())throw Error('Unavailable')
 await btn.render('#paypal')
}
async function apple(){
 await load('https://applepay.cdn-apple.com/jsapi/1.latest/apple-pay-sdk.js')
 if(!window.ApplePaySession||!ApplePaySession.supportsVersion(14)||!ApplePaySession.canMakePayments())throw Error('Unsupported')
 await sdk('apple-pay')
 const ap=await braintree.applePay.create({client})
 $('apple').innerHTML='<apple-pay-button buttonstyle="white" type="subscribe" locale="en-US"></apple-pay-button>'
 $('apple').firstChild.onclick=()=>{
  try{
   consent()
   const start=new Date()
   if(offer.trial)start.setUTCFullYear(start.getUTCFullYear()+1)
   const recurringPaymentRequest={paymentDescription:$('text').textContent,managementURL:home,
    regularBilling:{label:'FJ VIP 09 annual membership',amount:'99.00',type:'final',paymentTiming:'recurring',recurringPaymentStartDate:start,recurringPaymentIntervalUnit:'year',recurringPaymentIntervalCount:1}}
   if(offer.trial)recurringPaymentRequest.trialBilling={label:'Free year',amount:'0.00',type:'final',paymentTiming:'recurring',recurringPaymentEndDate:start}
   const payment=ap.createPaymentRequest({currencyCode:'USD',total:{label:'FJ VIP 09',amount:offer.trial?'0.00':'99.00',type:'final'},recurringPaymentRequest})
   const session=new ApplePaySession(14,payment)
   session.onvalidatemerchant=async e=>{
    try{session.completeMerchantValidation(await ap.performValidation({validationURL:e.validationURL,displayName:'FJ VIP 09'}))}
    catch{session.abort();problem()}
   }
   session.onpaymentauthorized=async e=>{
    try{await enroll(await ap.tokenize({token:e.payment.token}));session.completePayment(ApplePaySession.STATUS_SUCCESS)}
    catch{session.completePayment(ApplePaySession.STATUS_FAILURE);problem()}
   }
   session.begin()
  }catch{problem()}
 }
}
async function googleButton(){
 if(!offer.google)throw Error('Google merchant not configured')
 await Promise.all([sdk('google-payment'),load('https://pay.google.com/gp/p/js/pay.js')])
 const gp=await braintree.googlePayment.create({client,googlePayVersion:2,googleMerchantId:offer.google})
 const pc=new google.payments.api.PaymentsClient({environment:'PRODUCTION'})
 const req=gp.createPaymentDataRequest({transactionInfo:{currencyCode:'USD',countryCode:'SE',totalPriceStatus:'FINAL',totalPrice:offer.trial?'0.00':'99.00',totalPriceLabel:'VIP 09 today'}})
 req.allowedPaymentMethods=req.allowedPaymentMethods.filter(m=>m.type==='CARD')
 if(!(await pc.isReadyToPay({apiVersion:2,apiVersionMinor:0,allowedPaymentMethods:req.allowedPaymentMethods})).result)throw Error('Unavailable')
 $('google').append(pc.createButton({buttonColor:'white',buttonType:'subscribe',buttonSizeMode:'fill',onClick:async()=>{
  try{consent();await enroll(await gp.parseResponse(await pc.loadPaymentData(req)))}catch{problem()}
 }}))
}
$('code').oninput=()=>{$('terms').hidden=true;$('accept').checked=false;offer=null;msg('Apply your code or clear it and press Apply.')}
async function quote(){
 $('apply').disabled=true;$('code').disabled=true;$('accept').checked=false;$('terms').hidden=true
 try{
  offer=await api('quote',{code:$('code').value.trim()})
  $('price').textContent=offer.trial?'$0 today · first year free':'$99 USD per year'
  $('text').textContent=offer.trial?'I authorize FJ to save my payment method and charge $99 USD one year from today and every year after that until I cancel.':'I authorize FJ to charge $99 USD today and save my payment method for automatic $99 USD annual renewals until I cancel.'
  $('submit').textContent=offer.trial?'Start free year · then $99/year':'Subscribe · pay $99 USD'
  $('terms').hidden=false;msg('Confirm renewal above to choose a payment method.')
 }catch(e){msg(e.message)}
 finally{$('apply').disabled=false;$('code').disabled=false}
}
$('offer').onsubmit=e=>{e.preventDefault();if(!started)quote()}
$('accept').onchange=async()=>{
 $('methods').hidden=!$('accept').checked
 if(started||!$('accept').checked)return
 started=true;$('apply').disabled=true;$('code').disabled=true
 msg('Loading available payment methods…')
 try{
  await sdk('client')
  client=await braintree.client.create({authorization:offer.client})
  three=sdk('three-d-secure').then(()=>braintree.threeDSecure.create({client,version:2}))
  three.catch(()=>{})
  const results=await Promise.allSettled([cards(),paypalButton(),apple(),googleButton()])
  msg(results.some(r=>r.status==='fulfilled')?'':'No eligible payment method available.')
 }catch{msg('Checkout unavailable. Reopen VIP 09.')}
}
if(ticket)await quote()
else msg('Open VIP 09 from your signed-in FJ account.')
})()
