// Optional remote matching and chat; call only from explicit opt-in controls on the commercial host.
const PRIVATE=/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s().-]*){8,}|\b(?:sk_live_|sk_test_|eyJ[a-z0-9_-]+\.)|\b(?:password|pin|credentials|private key|recovery phrase|seed phrase|credit card|bank account|medical history|personnummer)\b/i;
export const HELP_TOPICS=new Set(['todo','compile','estimate','judge','formal','explain','decide','chef','focus']);
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s).length;
export function isCommercialOrigin(origin,expected){
 try{const u=new URL(expected);return u.protocol==='https:'&&u.origin===origin&&!u.hostname.endsWith('.github.io')}catch{return false}
}
export function questionIssue(question,mode='site',deep=false){
 if(typeof question!=='string'||!question.trim())return 'Enter a question.';
 if(bytes(question)>(mode==='chat'?(deep?1200:2000):mode==='help'?2000:480))return deep?'Deep accepts a maximum of 1,200 UTF-8 bytes. Shorten your question or turn Deep off.':'This question is too long for the selected mode. Shorten it or use Chat.';
 if(PRIVATE.test(question))return 'Remove personal details or credentials before sending to cloud AI.';
 return null;
}
export function makePayload({question,topic='',mode='site',history=[],research=false,deep=false,nemotronConsent=false}){
 const base=mode==='chat'?{question,mode,consent:true}:{question,topic,mode,consent:true};
 if(mode!=='chat')return base;
 base.history=Array.isArray(history)?history.filter(h=>['user','assistant'].includes(h?.role)&&typeof h?.content==='string'&&h.content.trim()&&!PRIVATE.test(h.content)&&bytes(h.content)<=2000).slice(-6).map(h=>({role:h.role,content:h.content})):[];
 if(deep){base.deep=true;if(nemotronConsent===true)base.nemotronConsent=true;while(base.history.length&&bytes(JSON.stringify(base.history))>1200)base.history.shift()}
 else if(research)base.research=true;
 while(base.history.length&&bytes(JSON.stringify(base))>8192)base.history.shift();
 return base;
}
export function deadline(ms,signal){
 const timed=typeof AbortSignal.timeout==='function'?AbortSignal.timeout(ms):(()=>{const c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal})();
 if(!signal)return timed;if(typeof AbortSignal.any==='function')return AbortSignal.any([timed,signal]);const c=new AbortController();for(const s of [timed,signal]){if(s.aborted)c.abort();else s.addEventListener('abort',()=>c.abort(),{once:true})}return c.signal;
}
const fail=(error)=>({ok:false,error});
export const STANDARD_AI_TIMEOUT_MS=25000,NEMOTRON_AI_TIMEOUT_MS=90000;
export async function askRemoteDetailed({question,topic='',mode='site',consent=false,user,expectedOrigin,history=[],research=false,deep=false,nemotronConsent=false,signal,fetcher=fetch,origin=globalThis.location?.origin}){
 if(!consent||!isCommercialOrigin(origin,expectedOrigin)||!user?.emailVerified||typeof user.getIdToken!=='function')return fail('Cloud AI needs verified sign-in and consent.');
 const issue=questionIssue(question,mode,deep);if(issue)return fail(issue);
 if(!['site','general','chat','help'].includes(mode)||mode==='help'&&!HELP_TOPICS.has(topic))return fail('Choose a supported mode.');
 if(deep&&(mode!=='chat'||research))return fail('Use Deep in Chat without Wikipedia research.');
 try{
  const status=await fetcher(origin+'/bot/status',{cache:'no-store',signal:deadline(3000,signal)}).then(r=>r.ok?r.json():null);
  if(!status?.ready)return fail('Cloud AI is currently unavailable. Try again later or use Site help.');
  if(mode==='help'&&status.help!==true)return fail('Cloud Help is unavailable. Try Site help or Chat.');
  if(deep&&status.deep!==true)return fail('Deep is currently unavailable. Turn it off to use standard Chat.');
  if(research&&status.research!==true&&status.features?.research!==true)return fail('Wikipedia research is unavailable. Switch it off and try again.');
  const token=await user.getIdToken();
  const useNemotron=deep&&nemotronConsent===true&&status.deepOpenRouterConfigured===true;
  const body=JSON.stringify(makePayload({question,topic,mode,history,research,deep,nemotronConsent:useNemotron}));
  const response=await fetcher(origin+'/bot/ask',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',signal:deadline(useNemotron?NEMOTRON_AI_TIMEOUT_MS:STANDARD_AI_TIMEOUT_MS,signal),body});
  if(response.status===429)return fail('Free AI limit reached. Wait briefly or return tomorrow; Site help remains available.');
  if(response.status===401||response.status===403)return fail('Sign in with a verified FJ account and try again.');
  if(response.status===400)return fail('The request could not be accepted. Shorten it and remove private information.');
  if(!response.ok)return fail('Cloud AI is currently unavailable. Try again later or use Site help.');
  const result=await response.json();
  if(mode==='help'&&Array.isArray(result.items)){if(typeof result.answer!=='string'||result.items.length>24||result.items.some(x=>typeof x!=='string'||x.length>400))return fail('Cloud AI returned an invalid checklist.');result.answer+=(result.items.length?'\n\n'+result.items.map(x=>'- '+x).join('\n'):'');}
  if(deep&&result.deep!==true)return fail('Deep response unavailable. Turn Deep off to use standard Chat.');
  if(!['workers-ai','openrouter','local'].includes(result.source)||typeof result.answer!=='string'||result.answer.length>20000||!result.answer.trim())return fail('Cloud AI returned an invalid answer. Try again.');
  return {ok:true,result};
 }catch{return fail(signal?.aborted?'Response stopped.':'Cloud AI is currently unavailable. Try again later or use Site help.')}
}
export async function askRemote(args){
 const result=await askRemoteDetailed(args);return result.ok?result.result:null;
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
 detail.textContent='Cloud AI consent: Cloudflare processes your question and recent chat context. Do not send private information.';
 label.append(checkbox,detail);
 return {element:label,checkbox,enabled:()=>!label.hidden&&checkbox.checked,reset:()=>{checkbox.checked=false}};
}
