// Deploy this as a separate private Cloudflare Worker service binding, no public route.
// It fetches the actual expected public host; no arbitrary URLs or redirects.
export default {async fetch(req,e){
 try{
  if(req.method!=='POST'||new URL(req.url).pathname!=='/verify')return new Response('Not found',{status:404});
  const data=await req.json(),url=new URL(data.url);
  if(data.projectRevision!==undefined&&(typeof data.projectRevision!=='string'||!(/^[a-f0-9]{64}$/.test(data.projectRevision))))return new Response('Invalid probe',{status:400});
  if(url.origin!==e.PUBLICATION_ORIGIN||!/^\/s\/[a-z0-9][a-z0-9-]{1,39}$/.test(url.pathname)||url.search||url.hash||!/^[-a-f0-9]{36}$/.test(data.siteId))return new Response('Invalid probe',{status:400});
  const r=await fetch(url,{redirect:'manual',headers:{'Cache-Control':'no-cache'}});
  if(!r.ok||data.projectRevision!==undefined&&r.headers.get('X-FJ-Project-Revision')!==data.projectRevision||r.headers.get('X-FJ-Publication-ID')!==data.siteId||!r.headers.get('Content-Security-Policy')?.includes("form-action 'none'")||!r.headers.get('Content-Type')?.startsWith('text/html'))return new Response('Verification failed',{status:503});
  return Response.json({verified:true,url:data.url,siteId:data.siteId,...data.projectRevision!==undefined?{projectRevision:data.projectRevision}:{}});
 }catch{return new Response('Verification failed',{status:503});}
}};
