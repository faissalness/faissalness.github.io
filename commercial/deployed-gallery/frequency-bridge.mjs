const upstream='https://fj-api.jimyass.workers.dev';
const namespace=new Set(['admin','users','profiles','pals','posts','notes','invitations','jimyass','equb']);
const methods=new Set(['GET','HEAD','POST','PATCH','PUT','DELETE','OPTIONS']);
const fail=(status,error)=>Response.json({error},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function isFrequencyPath(path){
 if(typeof path!=='string'||path.length>2048||!path.startsWith('/api/'))return false;
 const parts=path.slice(5).split('/');
 if(!namespace.has(parts[0])||parts.length>12)return false;
 try{return parts.every((p,i)=>{if(!p)return i===parts.length-1;const d=decodeURIComponent(p);return d!=='.'&&d!=='..'&&!/[\/\\\\\x00-\x1f\x7f]/.test(d)})}catch{return false}
}
export async function frequencyBridge(req,env){
 const url=new URL(req.url),origin=req.headers.get('Origin');
 if(url.origin!==env.COMMERCE_ORIGIN||(origin&&origin!==env.COMMERCE_ORIGIN))return fail(403,'Origin not allowed');
 if(!isFrequencyPath(url.pathname))return fail(404,'Not found');
 if(!methods.has(req.method))return fail(405,'Method not allowed');
 if(!env.FREQUENCY_API?.fetch)return fail(503,'Frequency service unavailable');
 const headers=new Headers();
 for(const h of ['Authorization','Content-Type','Accept','Origin','If-None-Match','Range'])if(req.headers.has(h))headers.set(h,req.headers.get(h));
 const target=new URL(upstream);target.pathname=url.pathname;target.search=url.search;
 try{
  const result=await env.FREQUENCY_API.fetch(new Request(target,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:req.body,redirect:'manual',duplex:'half'}));
  // No upstream redirects or cookies on the FJ storefront.
  if(result.status>=300&&result.status<400&&result.status!==304)return fail(502,'Unexpected frequency response');
  const out=new Headers();
  for(const h of ['Content-Type','Content-Disposition','Retry-After','Accept-Ranges','Content-Range','ETag'])if(result.headers.has(h))out.set(h,result.headers.get(h));
  out.set('Cache-Control','private, no-store');out.set('X-Content-Type-Options','nosniff');out.set('Vary','Origin');
  return new Response(result.body,{status:result.status,headers:out});
 }catch{return fail(503,'Frequency service unavailable')}
}
