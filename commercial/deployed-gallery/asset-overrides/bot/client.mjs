// Optional remote matching; call only from explicit opt-in controls on the commercial host.
const PRIVATE=/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s().-]*){8,}|\b(?:sk_live_|sk_test_|eyJ[a-z0-9_-]+\.)/i;
export function isCommercialOrigin(origin,expected){
 try{const u=new URL(expected);return u.protocol==='https:'&&u.origin===origin&&!u.hostname.endsWith('.github.io')}catch{return false}
}
export async function askRemote({question,topic='',mode='site',consent=false,user,expectedOrigin,fetcher=fetch,origin=globalThis.location?.origin}){
 if(!consent||!isCommercialOrigin(origin,expectedOrigin)||!user?.emailVerified||typeof user.getIdToken!=='function'||typeof question!=='string'||new TextEncoder().encode(question).length>480||PRIVATE.test(question))return null;
 try{
  const status=await fetcher(origin+'/bot/status',{cache:'no-store',signal:AbortSignal.timeout(3000)}).then(r=>r.ok?r.json():null);
  if(!status?.ready)return null;
  const token=await user.getIdToken();
  const response=await fetcher(origin+'/bot/ask',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(25000),body:JSON.stringify({question,topic,mode,consent:true})});
  if(!response.ok)return null;
  const result=await response.json();
  if(!['workers-ai','openrouter','local'].includes(result.source))return null;
  return result;
 }catch{return null;}
}
export async function aiRoute(args){
 const result=await askRemote(args);
 // Validate navigation against the reviewed catalog, never model output.
 return args.items?.find(item=>item[2]===result?.path)||null;
}
export function createRemoteAIControl({expectedOrigin,origin=globalThis.location?.origin}={}){
 const label=document.createElement('label');
 const checkbox=document.createElement('input');checkbox.type='checkbox';
 label.hidden=!isCommercialOrigin(origin,expectedOrigin);
 const detail=document.createElement('span');
 detail.textContent=' Use cloud AI. Your question may be processed by Cloudflare or OpenRouter/NVIDIA; providers may retain inputs. No account or draft data is sent. Do not enter personal information.';
 label.append(checkbox,detail);
 return {element:label,enabled:()=>!label.hidden&&checkbox.checked,reset:()=>{checkbox.checked=false}};
}
