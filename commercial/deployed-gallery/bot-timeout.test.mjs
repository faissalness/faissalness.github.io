import assert from 'node:assert/strict';
import {askFreeProviders,DEEP_MODEL,OPENROUTER_MODEL,OPENROUTER_TIMEOUT_MS} from './bot.mjs';
import {askRemoteDetailed,STANDARD_AI_TIMEOUT_MS,NEMOTRON_AI_TIMEOUT_MS} from './asset-overrides/bot/client.mjs';
const messages=[{role:'user',content:'Explain a molecule'}];
let upstreamCalls=0,fallbackCalls=0;
const env={BOT_OPENROUTER_FREE_REVIEWED:'true',OPENROUTER_API_KEY:'synthetic-example-not-a-credential',AI:{async run(m){assert.equal(m,DEEP_MODEL);fallbackCalls++;return {response:'fallback'}}}};
const origTimeout=AbortSignal.timeout,times=[];AbortSignal.timeout=(ms)=>{times.push(ms);return origTimeout(ms)};
try{
 const deep={deep:true,nemotronConsent:true,maxTokens:700};
 const disconnect=new AbortController();disconnect.abort();
 assert.equal(await askFreeProviders(env,messages,{...deep,signal:disconnect.signal,fetcher:async()=>{upstreamCalls++;throw Error('must not fetch')}}),null);assert.equal(upstreamCalls,0);assert.equal(fallbackCalls,0);
 const running=new AbortController();
 assert.equal(await askFreeProviders(env,messages,{...deep,signal:running.signal,fetcher:async(url,input)=>{upstreamCalls++;assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');running.abort();assert.equal(input.signal.aborted,true);throw new DOMException('Client disconnected','AbortError')}}),null);assert.deepEqual(times,[OPENROUTER_TIMEOUT_MS]);assert.equal(upstreamCalls,1);assert.equal(fallbackCalls,0);assert.equal(OPENROUTER_TIMEOUT_MS,60000);
 const available=new AbortController();
 const result=await askFreeProviders(env,messages,{...deep,signal:available.signal,fetcher:async()=>{upstreamCalls++;throw new DOMException('Upstream timed out','TimeoutError')}});assert.equal(result.source,'workers-ai');assert.equal(upstreamCalls,2);assert.equal(fallbackCalls,1);assert.equal(available.signal.aborted,false);
 const origin='https://fj-example.workers.dev',base={question:'Explain atoms',mode:'chat',consent:true,user:{emailVerified:true,getIdToken:async()=>'synthetic'},origin,expectedOrigin:origin};
 for(const c of [{deep:false,nemotronConsent:false,configured:true,deadline:25000},{deep:true,nemotronConsent:false,configured:true,deadline:25000},{deep:true,nemotronConsent:true,configured:false,deadline:25000},{deep:true,nemotronConsent:true,configured:true,deadline:90000}]){
  const start=times.length;let calls=0;
  const r=await askRemoteDetailed({...base,deep:c.deep,nemotronConsent:c.nemotronConsent,fetcher:async(url,input)=>{calls++;if(url.endsWith('/status'))return Response.json({ready:true,deep:true,deepOpenRouterConfigured:c.configured});const payload=JSON.parse(input.body);assert.equal(payload.nemotronConsent,c.deep&&c.nemotronConsent&&c.configured?true:undefined);return Response.json({answer:'A valid answer',source:'workers-ai',...(c.deep?{deep:true,model:DEEP_MODEL}:{})})}});assert.equal(r.ok,true);assert.equal(calls,2);assert.deepEqual(times.slice(start),[3000,c.deadline]);
 }
 assert.equal(STANDARD_AI_TIMEOUT_MS,25000);assert.equal(NEMOTRON_AI_TIMEOUT_MS,90000);
 const browserStop=new AbortController();let browserCalls=0;
 const cancelled=await askRemoteDetailed({...base,deep:true,nemotronConsent:true,signal:browserStop.signal,fetcher:async(url,input)=>{browserCalls++;if(url.endsWith('/status'))return Response.json({ready:true,deep:true,deepOpenRouterConfigured:true});browserStop.abort();assert.equal(input.signal.aborted,true);throw new DOMException('Cancelled','AbortError')}});assert.equal(cancelled.ok,false);assert.equal(cancelled.error,'Response stopped.');assert.equal(browserCalls,2);
}finally{AbortSignal.timeout=origTimeout}
console.log('PASS 60s upstream timeout, 90s separately opted-in Deep deadline, 25s ordinary deadline, client cancellation without fallback and exactly one fallback after upstream timeout');
