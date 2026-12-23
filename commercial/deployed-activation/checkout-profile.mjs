import {gateway,gatewayAvailable} from './merchant.mjs';
const clean=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,'0')).join('');
/** Owner explicitly supplied this contact for authenticated checkout/receipt only. The address is a Worker secret. */
export function configuredSeller(e){
 if(e.FJ_CHECKOUT_SELLER_APPROVED!=='true'||e.PAID_SELLER_NAME!=='FJ'||e.PAID_SELLER_CONTACT!=='fj.ethio@gmail.com'||!clean(e.FJ_CHECKOUT_SELLER_ADDRESS,15,500))return null;
 return {name:e.PAID_SELLER_NAME,address:e.FJ_CHECKOUT_SELLER_ADDRESS.trim(),email:e.PAID_SELLER_CONTACT};
}
export async function checkoutEnv(e,user){
 const inactive=Object.assign(Object.create(e),{PAID_SELLER_NAME:'',PAID_SELLER_ADDRESS:'',PAID_SELLER_CONTACT:''});
 if(!user?.sub||user.email_verified!==true||e.CHECKOUT_ENABLED!=='true'||e.MERCHANT_REVIEWED!=='true'||e.PAID_TAX_REPORTING_ACCEPTED!=='true'||e.PAID_TERRITORY!=='INTERNATIONAL'||!gatewayAvailable(e)||!(e.PUBLISH_ENABLED==='true'||e.MUSEUM_ENABLED==='true'))return inactive;
 try{
 const p=configuredSeller(e);if(!p)return inactive;
 const rev=(await digest(JSON.stringify([p.name,p.address,p.email,e.PAID_TERMS_TEXT||'',e.MUSEUM_TERMS_TEXT||'']))).slice(0,16);
 const version=v=>typeof v==='string'&&/^[a-zA-Z0-9._-]{1,64}$/.test(v)?v.slice(0,47)+'-'+rev:'';
 return Object.assign(Object.create(e),{PAID_SELLER_NAME:p.name,PAID_SELLER_ADDRESS:p.address,PAID_SELLER_CONTACT:p.email,PAID_TERMS_VERSION:version(e.PAID_TERMS_VERSION),MUSEUM_TERMS_VERSION:version(e.MUSEUM_TERMS_VERSION)});
 }catch{return inactive;}
}
