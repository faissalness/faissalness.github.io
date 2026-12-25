import {proofOptions} from './site-message-links.mjs';
import {settleVerification} from './external-verification.mjs';
import {pageHTML,tagged} from './external-hosts.mjs';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const API='https://api.github.com',enc=new TextEncoder();
const loginOK=s=>typeof s==='string'&&/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(s);
const idOK=n=>Number.isSafeInteger(n)&&n>0;
const shaOK=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const branchOK=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(s);
const tokenOK=t=>typeof t==='string'&&t.length>=16&&t.length<=8192&&!/[\s\x00-\x1f\x7f]/.test(t);
const b64=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
const url64=bytes=>b64(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
async function gh(fetcher,path,method,token,body,authorization){
 let r;try{r=await fetcher(API+path,{method,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10','User-Agent':'FJ-Studio',Authorization:authorization||'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(8000)})}catch{throw fail(503,'GitHub unavailable. Check your new repository before retrying.');}
 let json={};try{json=await r.json()}catch{}
 if(r.status===429)throw fail(429,'GitHub is rate limiting publishing. Try later.');
 return {ok:r.ok,status:r.status,json};
}
export function githubConfig(e){
 const id=e.STUDIO_GITHUB_OAUTH_CLIENT_ID,secret=e.STUDIO_GITHUB_OAUTH_CLIENT_SECRET,appSlug=e.STUDIO_GITHUB_APP_SLUG,pem=e.STUDIO_GITHUB_APP_PRIVATE_KEY;
 if(e.STUDIO_GITHUB_OAUTH_READY!=='true'||typeof id!=='string'||!/^[a-zA-Z0-9._-]{8,128}$/.test(id)||!tokenOK(secret)||typeof appSlug!=='string'||!/^[a-z0-9][a-z0-9-]{1,63}$/.test(appSlug)||typeof pem!=='string'||!pem.includes('-----BEGIN PRIVATE KEY-----'))return null;
 return {id,secret,appSlug,pem,scope:'',pkce:true,auth:'https://github.com/login/oauth/authorize',exchange:'https://github.com/login/oauth/access_token',callback:e.COMMERCE_ORIGIN+'/studio/external/callback/github'};
}
async function appJWT(c){try{
 const raw=Uint8Array.from(atob(c.pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'')),ch=>ch.charCodeAt(0));
 const key=await crypto.subtle.importKey('pkcs8',raw,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const now=Math.floor(Date.now()/1000),body=url64(enc.encode(JSON.stringify({alg:'RS256',typ:'JWT'})))+'.'+url64(enc.encode(JSON.stringify({iat:now-30,exp:now+300,iss:c.id})));
 return body+'.'+url64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(body))));
 }catch{throw fail(503,'GitHub App signing is not configured.');}}
export async function githubAccounts(fetcher,token,expires){
 if(!token.startsWith('ghu_')||!Number.isSafeInteger(expires)||expires<=0||expires>28800)throw fail(403,'GitHub must authorize an expiring GitHub App user token.');
 const r=await gh(fetcher,'/user','GET',token);const login=r.json?.login;if(!r.ok||r.json?.type!=='User'||!loginOK(login)||!idOK(r.json.id))throw fail(403,'GitHub personal account could not be verified.');
 return [{id:login,name:login}];
}
export async function revokeGitHub(fetcher,c,token){try{return (await gh(fetcher,'/applications/'+encodeURIComponent(c.id)+'/token','DELETE',null,{access_token:token},'Basic '+btoa(c.id+':'+c.secret))).ok;}catch{return false;}}
export async function prepareGitHub(fetcher,e,user,d,ticket){
 if(d.personalUse!==true)throw fail(400,'GitHub Pages is for personal, noncommercial sites only.');
 const login=d.accountId;if(!loginOK(login)||!ticket.accounts.includes(login))throw fail(400,'Choose your personal GitHub account.');
 const {html,marker}=await tagged(await pageHTML(e.COMMERCE_DB,user,d,'github'));
 if(d.reconnectExisting===true){
  const repository=await resolveGuidedRepository(fetcher,ticket.token,{guided:true,reconnect:true,owner:login,name:d.slug,marker,createdAfter:Math.floor(Date.now()/1000)-86400});
  if(!repository)throw fail(409,'The exact newly created repository was not found. No repository was created or changed.');
  return {repository,html};
 }
 // Only create a new public project owned by the authenticated user. Never list or inspect other repositories.
 const r=await gh(fetcher,'/user/repos','POST',ticket.token,{name:d.slug,private:false,auto_init:true,description:'Created with FJ Studio',has_issues:false,has_projects:false,has_wiki:false});
 const x=r.json;if(!r.ok){if(r.status===422||r.status===409)throw fail(409,'Repository name unavailable. Choose a new name.');if(r.status===403)return {repository:{guided:true,owner:login,name:d.slug,marker,createdAfter:Math.floor(Date.now()/1000)},html};throw fail(502,'GitHub did not create the repository.');}
 if(!idOK(x.id)||x.name!==d.slug||x.private!==false||x.fork!==false||x.owner?.type!=='User'||x.owner.login?.toLowerCase()!==login.toLowerCase()||!branchOK(x.default_branch))throw fail(502,'GitHub returned an unexpected repository. Check your account.');
 return {repository:{id:x.id,owner:x.owner.login,name:x.name,branch:x.default_branch,marker},html};
}
// Creation may be denied to an uninstalled App. The owner creates an exact
// new public README-only repo and installs on only that repo, never all repos.
export function guidedRepositoryURL(repo){
 const u=new URL('https://github.com/new');u.searchParams.set('name',repo.name);u.searchParams.set('visibility','public');return u.href;
}
export async function resolveGuidedRepository(fetcher,token,repo){
 if(repo.guided!==true||!loginOK(repo.owner)||!(/^[a-z0-9][a-z0-9-]{1,39}$/.test(repo.name))||!Number.isSafeInteger(repo.createdAfter))throw fail(409,'Reconnect to create a new repository.');
 const r=await gh(fetcher,'/repos/'+repo.owner+'/'+repo.name,'GET',token);
 if(r.status===404)return null;
 if(!r.ok)throw fail(403,'The new repository is not accessible. Confirm your GitHub account and selected repository.');
 const x=r.json,t=Math.floor(Date.parse(x.created_at)/1000);
 if(!idOK(x.id)||x.name!==repo.name||x.private!==false||x.fork!==false||x.owner?.type!=='User'||x.owner.login?.toLowerCase()!==repo.owner.toLowerCase()||x.archived!==false||x.disabled!==false||x.is_template!==false||!branchOK(x.default_branch)||!Number.isSafeInteger(t)||t<repo.createdAfter||t>Math.floor(Date.now()/1000))throw fail(409,'Use the newly created public personal repository. Existing repositories are never modified.');
 return {...repo,id:x.id,owner:x.owner.login,branch:x.default_branch};
}
export async function selectedInstallation(fetcher,c,token,repo){
 const jwt=await appJWT(c),path='/repos/'+repo.owner+'/'+repo.name+'/installation',r=await gh(fetcher,path,'GET',jwt);
 if(r.status===404)return null;
 if(!r.ok||!idOK(r.json.id)||r.json.account?.login?.toLowerCase()!==repo.owner.toLowerCase()||r.json.account?.type!=='User'||r.json.app_slug!==c.appSlug||r.json.suspended_at)return null;
 if(r.json.repository_selection!=='selected')return null;
 const installations=await gh(fetcher,'/user/installations?per_page=100','GET',token);
 if(!installations.ok||!Array.isArray(installations.json.installations)||!installations.json.installations.some(i=>i.id===r.json.id&&i.account?.login?.toLowerCase()===repo.owner.toLowerCase()&&i.repository_selection==='selected'))return null;
 if(repo.reconnect===true){
  const selected=await gh(fetcher,'/user/installations/'+r.json.id+'/repositories?per_page=2','GET',token);
  if(!selected.ok||selected.json.total_count!==1||!Array.isArray(selected.json.repositories)||selected.json.repositories.length!==1||selected.json.repositories[0].id!==repo.id||selected.json.repositories[0].full_name?.toLowerCase()!==(repo.owner+'/'+repo.name).toLowerCase())return null;
 }
 return {id:r.json.id,jwt};
}
export function installURL(c){return 'https://github.com/apps/'+c.appSlug+'/installations/new';}
export async function deployGitHub(fetcher,c,repo,html,installation,e,user,d){
 const path='/repos/'+repo.owner+'/'+repo.name;
 const r=await gh(fetcher,'/app/installations/'+installation.id+'/access_tokens','POST',installation.jwt,{repository_ids:[repo.id],permissions:{contents:'write',pages:'write',administration:'write',metadata:'read'}});
 const token=r.json?.token;
 if(!r.ok||!tokenOK(token)||!Array.isArray(r.json.repositories)||r.json.repositories.length!==1||r.json.repositories[0].id!==repo.id||r.json.permissions?.contents!=='write'||r.json.permissions?.pages!=='write'||r.json.permissions?.administration!=='write'||repo.reconnect===true&&(r.json.permissions?.metadata!=='read'||Object.keys(r.json.permissions||{}).some(p=>!['contents','pages','administration','metadata'].includes(p)))){
  if(r.ok&&tokenOK(token))try{await gh(fetcher,'/installation/token','DELETE',token)}catch{}
  throw fail(403,'GitHub did not grant access limited to your new repository.');
 }
 let result,revoked=false;
 try{
  let snapshot;
  if(repo.guided===true){
   // Verify the exact selected repository is still pristine before any write.
   if(repo.reconnect===true){
    const exact=await resolveGuidedRepository(fetcher,token,repo);
    if(!exact||exact.id!==repo.id||exact.branch!==repo.branch)throw fail(409,'Repository identity changed. No repository content was overwritten.');
   }
   const branch=encodeURIComponent(repo.branch);
   const contents=await gh(fetcher,path+'/contents?ref='+branch,'GET',token);
   const branches=await gh(fetcher,path+'/branches?per_page=2','GET',token);
   const commits=await gh(fetcher,path+'/commits?sha='+branch+'&per_page=2','GET',token);
   const pages=await gh(fetcher,path+'/pages','GET',token);
   if(!contents.ok||!Array.isArray(contents.json)||contents.json.length!==1||contents.json[0]?.name!=='README.md'||contents.json[0]?.path!=='README.md'||contents.json[0]?.type!=='file'||!branches.ok||!Array.isArray(branches.json)||branches.json.length!==1||branches.json[0]?.name!==repo.branch||!commits.ok||!Array.isArray(commits.json)||commits.json.length!==1||!Array.isArray(commits.json[0]?.parents)||commits.json[0].parents.length!==0||pages.status!==404)throw fail(409,'Choose a fresh README-only repository without Pages. No content was overwritten.');
   if(repo.reconnect===true){
    const commit=commits.json[0],head=branches.json[0].commit?.sha,entry=contents.json[0];
    if(!shaOK(head)||commit.sha!==head||!shaOK(commit.commit?.tree?.sha)||commit.commit?.message!=='Initial commit'||!shaOK(entry.sha))throw fail(409,'Repository is not the untouched initial README. No content was overwritten.');
    const readme=await gh(fetcher,path+'/contents/README.md?ref='+head,'GET',token);
    let decoded='';try{if(readme.json.encoding==='base64'&&typeof readme.json.content==='string'&&readme.json.content.length<512)decoded=atob(readme.json.content.replace(/\s/g,''));}catch{}
    if(!readme.ok||readme.json.sha!==entry.sha||readme.json.type!=='file'||readme.json.path!=='README.md'||!['# '+repo.name,'# '+repo.name+'\n','# '+repo.name+'\r\n'].includes(decoded))throw fail(409,'The README must be the untouched GitHub default. No content was overwritten.');
    snapshot={head,tree:commit.commit.tree.sha};
   }
  }
  if(snapshot){
   // Build immutable objects, then update the branch once, without force. A
   // concurrent commit makes the fast-forward fail; neither file is partial.
   const tree=await gh(fetcher,path+'/git/trees','POST',token,{base_tree:snapshot.tree,tree:[{path:'index.html',mode:'100644',type:'blob',content:html},{path:'.nojekyll',mode:'100644',type:'blob',content:'\n'}]});
   if(!tree.ok||!shaOK(tree.json.sha))throw fail(502,'GitHub did not prepare the new page. No repository content changed.');
   const commit=await gh(fetcher,path+'/git/commits','POST',token,{message:'Publish website from FJ Studio',tree:tree.json.sha,parents:[snapshot.head]});
   if(!commit.ok||!shaOK(commit.json.sha))throw fail(502,'GitHub did not prepare the publication commit. No repository content changed.');
   const ref='/git/ref/heads/'+encodeURIComponent(repo.branch),latest=await gh(fetcher,path+ref,'GET',token);
   if(!latest.ok||latest.json.object?.sha!==snapshot.head)throw fail(409,'Repository changed during publishing. No repository content was overwritten.');
   const updated=await gh(fetcher,path+'/git/refs/heads/'+encodeURIComponent(repo.branch),'PATCH',token,{sha:commit.json.sha,force:false});
   if(!updated.ok||updated.json.object?.sha!==commit.json.sha)throw fail(409,'GitHub did not confirm the branch update. Check your repository before retrying.');
  }else{
  // Use only the freshly created repo's token. Omitting SHA prevents overwriting any preexisting file.
  const put=await gh(fetcher,path+'/contents/index.html','PUT',token,{message:'Publish website from FJ Studio',content:b64(enc.encode(html)),branch:repo.branch});
  if(!put.ok)throw fail(502,'GitHub did not accept the new page. Check your new repository.');
  const nojekyll=await gh(fetcher,path+'/contents/.nojekyll','PUT',token,{message:'Serve static HTML',content:'Cg==',branch:repo.branch});
  if(!nojekyll.ok)throw fail(502,'GitHub did not finish static publishing setup. Check your new repository.');
  }
  const pages=await gh(fetcher,path+'/pages','POST',token,{source:{branch:repo.branch,path:'/'}});
  if(!pages.ok)throw fail(502,'The website files were committed, but GitHub did not enable Pages. Check your repository settings; do not retry as a pristine repository.');
  const expected='https://'+repo.owner.toLowerCase()+'.github.io/'+repo.name+'/';
  let canonical=pages.json?.html_url;if(!canonical){const check=await gh(fetcher,path+'/pages','GET',token);canonical=check.ok?check.json?.html_url:null;}
  if(canonical!==expected&&canonical!==expected.slice(0,-1))throw fail(502,'GitHub accepted setup but did not confirm the expected Pages address. Check your new repository.');
  result=await settleVerification(e,user,fetcher,{provider:'github',slug:repo.name,url:expected,marker:repo.marker,...proofOptions(d)});
 }finally{try{revoked=(await gh(fetcher,'/installation/token','DELETE',token)).ok;}catch{}}
 return {...result,repositoryTokenRevoked:revoked};
}
