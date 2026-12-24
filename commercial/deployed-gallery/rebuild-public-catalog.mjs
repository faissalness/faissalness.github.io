// Run from any location: node commercial/deployed-gallery/rebuild-public-catalog.mjs .
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(process.argv[2]||resolve(here,'../..'));
const {directory,routes}=await import(pathToFileURL(resolve(root,'guide/guide.mjs')));
const {tools}=await import(pathToFileURL(resolve(root,'services/catalog.mjs')));
const {creativeTools,toolboxTools}=await import(pathToFileURL(resolve(root,'services/creative.mjs')));
const allTools=[...tools,...creativeTools,...toolboxTools];
const entries=routes(allTools);
const explicit=[
 ['Shop','Shop','https://fj-studio-commerce.jimyass.workers.dev/shop/','shop browse offers like save basket history design garment mockup','Browse FJ service offers, like or save them, switch to Create to design a mock-up, or open the listed service to use its existing checkout. No physical garments are sold.'],
 ['Help','FJ general AI','https://fj-studio-commerce.jimyass.workers.dev/bot/','general ai multi turn chat conversation deep gpt oss reasoning wikipedia research sources nemotron openrouter workers cloud answer','Select Chat or General AI, sign in with a verified email and consent to send the prompt. Chat uses bounded recent context, grounded public FJ catalog entries, and optional Wikipedia source research. Deep Chat uses two free quota units and a shorter context. Site help works locally without AI. Free quota is shared; no private account access, arbitrary website browsing or external actions.'],
 ['Help','Orders','https://fj-studio-commerce.jimyass.workers.dev/order/','orders stripe payment renewal cancel receipt status studio museum','Find your FJ Studio and Museum orders after signing in. Manage annual renewal and see payment status here. VIP is managed separately.'],
];
const seen=new Set(),out=[];
for(const e of [...entries,...explicit]){
 if(!Array.isArray(e)||e.length!==5||e.some(x=>typeof x!=='string'))throw Error('Invalid public guide entry');
 const [category,title,path,keywords,help]=e,u=new URL(path,'https://faissalness.github.io');
 if(!['https://faissalness.github.io','https://fj-studio-commerce.jimyass.workers.dev','https://fj-studio-public.jimyass.workers.dev'].includes(u.origin)||u.username||u.password)throw Error('Unexpected public route '+path);
 if(seen.has(path))continue;seen.add(path);out.push({category,title,path,keywords,help});
}
const text='// Generated from public FJ guide and services registry. Regenerate on catalog changes.\nexport const catalog = '+JSON.stringify(out,null,2)+';\n';
for(const path of ['public-catalog.mjs','asset-overrides/bot/public-catalog.mjs'])writeFileSync(resolve(here,path),text);
console.log('Public catalog:',out.length,'entries from',directory.length,'guide destinations and',allTools.length,'tools.');
