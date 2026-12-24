import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {directory,routes,findGuide,canonicalProjectHref} from '../guide/guide.mjs';
import {tools} from '../services/catalog.mjs';
import {creativeTools,toolboxTools} from '../services/creative.mjs';
const all=[...tools,...creativeTools,...toolboxTools];
assert.equal(tools.length,104);assert.equal(creativeTools.length,55);assert.equal(toolboxTools.length,6);assert.equal(all.length,165);
assert.equal(new Set(all.map(x=>x.id)).size,all.length);
const mapped=routes(all);
for(const t of all){let path='/services/#'+t.id;assert(mapped.some(x=>x[2]===path&&x[1]===t.title&&x[4].includes(t.desc)),t.id);const matches=findGuide(t.title,mapped);assert(matches.some(x=>x.item[2]===path),t.id);}
const host='https://fj-studio-commerce.jimyass.workers.dev',pages='https://faissalness.github.io';
for(const route of ['/games/','/walk-11/','/debate-12/','/dj-10/','/playlist/','/piano-16/','/tv-17/','/bored/','/thinkgame-13/','/school/','/help-18/']){
 assert(existsSync(new URL('..'+route+'index.html',import.meta.url)));assert(directory.some(x=>x[2]===route));assert.equal(canonicalProjectHref(route,host),pages+route);assert.equal(canonicalProjectHref(route,pages),route);
}
for(const [query,target] of [['task breakdown','/help-18/#todo'],['tone editor','/help-18/#formal'],['roll run','/games/#roll'],['cognitive benchmark','/games/#benchmark'],['image resizer','/services/#image-resizer'],['website to PDF','/services/#website-pdf'],['url to pdf','/services/#website-pdf'],['shop',host+'/shop/']])assert(findGuide(query,mapped).some(x=>x.item[2]===target),query);
assert.equal(findGuide('convert website to PDF',mapped)[0].item[2],'/services/#website-pdf');
const {catalog}=await import('../commercial/deployed-gallery/public-catalog.mjs');const client=(await import('../commercial/deployed-gallery/asset-overrides/bot/public-catalog.mjs')).catalog;
assert.deepEqual(catalog,client);for(const t of all)assert(catalog.some(e=>e.path==='/services/#'+t.id),t.id);
assert(catalog.every(e=>new URL(e.path,pages).protocol==='https:'));
console.log(`FJ expansion guide: ${all.length} verified service IDs, ${catalog.length} public routes, all 11 new route destinations covered.`);
