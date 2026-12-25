// Shared safe public links and a minimal durable external readback proof registry.
export const MESSAGE_HOST='https://fj-studio-commerce.jimyass.workers.dev';
export const messageScope=s=>typeof s==='string'&&(/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-')||/^x_[a-f0-9]{32}$/.test(s));
export const externalScope=s=>typeof s==='string'&&/^x_[a-f0-9]{32}$/.test(s);
export const safeMessageLink=scope=>messageScope(scope)?MESSAGE_HOST+'/site-message/?site='+scope:'';
export const messageRateKey=e=>typeof e.SITE_MESSAGES_RATE_KEY==='string'&&e.SITE_MESSAGES_RATE_KEY.length>=32?e.SITE_MESSAGES_RATE_KEY:typeof e.STUDIO_OAUTH_SEAL_KEY==='string'&&e.STUDIO_OAUTH_SEAL_KEY.length>=43?e.STUDIO_OAUTH_SEAL_KEY:null;
export async function messageLinkFor(db,uid,scope,ref=scope){
 if(!db||!messageScope(scope))return '';
 try{const r=await db.prepare('SELECT enabled FROM studio_site_message_settings WHERE scope=? AND owner_uid=? AND site_ref=?').bind(scope,uid,ref).first();return r?.enabled===1?safeMessageLink(scope):'';}catch{return '';}
}
const label=s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s);
export function externalProofTarget(provider,slug,url,marker){
 if(!messageScope(slug)||externalScope(slug)||typeof marker!=='string'||!/^[a-f0-9]{64}$/.test(marker)||typeof url!=='string'||url.length>512)return false;
 try{const u=new URL(url),h=u.hostname;if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||u.href!==url)return false;
  if(provider==='pages'){const n=h.slice(0,-10);return h.endsWith('.pages.dev')&&label(n)&&(n===slug||n.startsWith(slug+'-'))&&u.pathname==='/';}
  if(provider==='github'){const n=h.slice(0,-10);return h.endsWith('.github.io')&&label(n)&&u.pathname==='/'+slug+'/';}
  if(provider==='netlify')return h===slug+'.netlify.app'&&u.pathname==='/';
  if(provider==='boomurl')return h===slug+'.boomurl.me'&&u.pathname==='/'||h==='boomurl.me'&&['/'+slug,'/'+slug+'/'].includes(u.pathname);
 }catch{}return false;
}
const publicText=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]|https?:\/\/|www\.|javascript:|data:|\b(?:sk_live_|sk_test_|ghp_|github_pat_)/i.test(v)?v.trim():'';
export function proofOptions(d){return {scope:externalScope(d?.bot)?d.bot:null,shareEnabled:d?.project?.utilities?.sharePage===true,directionsEnabled:d?.project?.utilities?.directions===true,publicTitle:publicText(d?.project?.name,80),publicLocation:d?.project?.utilities?.directions===true?publicText(d?.project?.location,160):''};}
export async function recordExternalPublication(db,uid,scope,provider,slug,url,marker,shareEnabled=false,directionsEnabled=false,publicTitle='',publicLocation=''){
 if(!db||!externalScope(scope)||!externalProofTarget(provider,slug,url,marker)||typeof uid!=='string'||!uid)return false;
 try{
  const profile=await db.prepare('SELECT uid,site_key FROM studio_export_bot_sites WHERE public_id=? AND uid=? AND snapshot IS NOT NULL').bind(scope,uid).first();
  if(!profile||profile.site_key!==provider+'-'+slug)return false;
  const setting=await db.prepare('SELECT enabled FROM studio_site_message_settings WHERE scope=? AND owner_uid=? AND site_ref=?').bind(scope,uid,scope).first();
  if(!setting?.enabled&&shareEnabled!==true&&directionsEnabled!==true){await db.prepare('DELETE FROM studio_external_publications WHERE scope=? AND owner_uid=?').bind(scope,uid).run();return false;}
  const r=await db.prepare(`INSERT INTO studio_external_publications(scope,owner_uid,provider,slug,url,marker,share_enabled,directions_enabled,public_title,public_location,verified_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM studio_external_publications)<100 OR EXISTS(SELECT 1 FROM studio_external_publications WHERE scope=?)
   ON CONFLICT(scope) DO UPDATE SET url=excluded.url,marker=excluded.marker,share_enabled=excluded.share_enabled,directions_enabled=excluded.directions_enabled,public_title=excluded.public_title,public_location=excluded.public_location,verified_at=excluded.verified_at WHERE studio_external_publications.owner_uid=excluded.owner_uid AND studio_external_publications.provider=excluded.provider AND studio_external_publications.slug=excluded.slug`).bind(scope,uid,provider,slug,url,marker,shareEnabled===true?1:0,directionsEnabled===true?1:0,publicText(publicTitle,80),directionsEnabled===true?publicText(publicLocation,160):'',Math.floor(Date.now()/1000),scope).run();
  return r.meta?.changes===1;
 }catch{return false;}
}
export async function readExternalPublication(db,scope){
 if(!db||!externalScope(scope))return null;
 try{const p=await db.prepare(`SELECT p.* FROM studio_external_publications p JOIN studio_export_bot_sites s ON s.public_id=p.scope AND s.uid=p.owner_uid AND s.site_key=p.provider||'-'||p.slug WHERE p.scope=? AND s.snapshot IS NOT NULL`).bind(scope).first();return p&&externalProofTarget(p.provider,p.slug,p.url,p.marker)?p:null;}catch{return null;}
}
export async function verifyExternalPublication(fetcher,proof){
 if(!proof||!externalProofTarget(proof.provider,proof.slug,proof.url,proof.marker))return false;
 // Request.cache requires a newer Workers compatibility date. Request revalidation and disable
 // this Worker's caching without relying on that optional runtime API. No provider credentials.
 try{const r=await fetcher(proof.url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(7000),credentials:'omit',headers:{'Cache-Control':'no-cache, no-store, max-age=0','Pragma':'no-cache'},cf:{cacheTtlByStatus:{'100-599':-1}}});if(!r.ok||!r.headers.get('Content-Type')?.toLowerCase().includes('text/html')||!r.body)return false;const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,all='';while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return false;}all+=decoder.decode(value,{stream:true});}all+=decoder.decode();return all.includes('name="fj-publication" content="'+proof.marker+'"');}catch{return false;}
}
