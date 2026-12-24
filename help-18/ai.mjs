// The only outbound help-tool transport. No request on typing, examples, or page load.
export const ORIGIN='https://faissalness.github.io';
export const API='https://fj-studio-commerce.jimyass.workers.dev';
const TOPICS=new Set(['todo','formal','judge','focus','explain','decide','estimate','compile','chef']);
const encode=s=>new TextEncoder().encode(s).length;
export const PRIVATE=/\b(?:sk_live_|sk_test_|rk_live_|rk_test_|private key|recovery phrase|seed phrase|password\s*[:=]|(?:\d[ -]?){13,19}(?!\d))|\beyJ[\w-]+\.[\w-]+\.[\w-]+/i;
export async function inspectHelpAI({origin=globalThis.location?.origin,fetcher=fetch}={}){
 if(origin!==ORIGIN)return false;
 try{const r=await fetcher(API+'/bot/status',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(4000)});if(!r.ok)return false;const status=await r.json();return status.ready===true&&status.help===true;}catch{return false;}
}
export async function askHelp({origin=globalThis.location?.origin,fetcher=fetch,user,consent=false,topic,question,options={}}){
 if(origin!==ORIGIN)return {error:'unavailable'};
 if(!user?.emailVerified||typeof user.getIdToken!=='function')return {error:'auth'};
 if(!consent)return {error:'consent'};
 if(!TOPICS.has(topic)||typeof question!=='string'||!question.trim())return {error:'input'};
 if(encode(question)>2000)return {error:'length'};
 if(PRIVATE.test(question))return {error:'private'};
 const clean={};
 for(const [key,value] of Object.entries(options).slice(0,8)){
  if(!/^[a-zA-Z]{1,24}$/.test(key)||typeof value!=='string')continue;
  if(encode(value)>480)return {error:'length'};
  if(PRIVATE.test(value))return {error:'private'};
  clean[key]=value;
 }
 if(encode(JSON.stringify(clean))>2400)return {error:'length'};
 try{
  const token=await user.getIdToken();
  const r=await fetcher(API+'/bot/ask',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(35000),body:JSON.stringify({mode:'help',topic,question,consent:true,options:clean})});
  if(!r.ok)return {error:r.status===429?'quota':[401,403].includes(r.status)?'auth':[400,413].includes(r.status)?'input':'unavailable'};
  const data=await r.json();
  if(!['workers-ai','openrouter'].includes(data.source)||typeof data.answer!=='string'||data.answer.length>18000)return {error:'unavailable'};
  return {answer:data.answer,source:data.source,...(data.partial===true?{partial:true}:{}),items:Array.isArray(data.items)?data.items.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().slice(0,800)).slice(0,40):[]};
 }catch{return {error:'unavailable'};}
}
export const aiError={auth:'Sign in to FJ and verify your email to use AI.',consent:'Enable cloud AI first if you want to send this input.',input:'AI could not accept this input.',length:'The free AI accepts up to 2,000 UTF-8 bytes and shorter options.',private:'Remove credentials or financial identifiers before using cloud AI.',quota:'The free AI quota is reached. Try later.',unavailable:'Cloud AI is unavailable right now.'};
