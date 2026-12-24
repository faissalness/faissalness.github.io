import assert from 'node:assert/strict';
import {tools} from './catalog.mjs';
import {creativeTools,toolboxTools,creativeCategories} from './creative.mjs';
import {categories} from './catalog.mjs';
class El{constructor(tag='div'){this.tagName=tag;this.children=[];this.handlers={};this.textContent='';this.value='';this.hidden=false;this.dataset={};this.attrs={};this.classList={toggle:()=>{}}}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}addEventListener(e,fn){this.handlers[e]=fn}setAttribute(k,v){this.attrs[k]=v}fire(e){this.handlers[e]({preventDefault(){}})}focus(){}scrollIntoView(){}}
const ids=Object.fromEntries(['search','tool-count','categories','count','tools','workspace','title','category','desc','fields','form','status','output','result','example','copy','download','print'].map(x=>[x,new El()]));
let hash='';globalThis.document={getElementById:x=>ids[x],createElement:t=>new El(t)};globalThis.window={innerWidth:1000};globalThis.history={replaceState:(a,b,c)=>{hash=c}};globalThis.location={hash:''};
await import('./services.mjs');assert.equal(ids.tools.children.length,tools.length+creativeTools.length+toolboxTools.length);assert.equal(ids.categories.children.length,1+new Set([...categories,...creativeCategories,...toolboxTools.map(t=>t.category)]).size);assert.equal(ids.title.textContent,'Profit margin');
ids.form.fire('submit');assert.equal(ids.result.hidden,false);assert(ids.output.textContent.includes('Margin: 30%'));
ids.search.value='invoice';ids.search.fire('input');assert.equal(ids.tools.children.length,1);ids.tools.children[0].fire('click');assert.equal(hash,'#invoice');assert.equal(ids.fields.children.length,9);ids.form.fire('submit');assert.match(ids.output.textContent,/Total: 1875\.00 SEK/);
ids.example.fire('click');assert.equal(ids.result.hidden,true);ids.search.value='';ids.search.fire('input');ids.categories.children[1].fire('click');assert(ids.tools.children.length>0&&ids.tools.children.length<tools.length);console.log('PASS rendered registry, search, category, input form, calculate, invoice draft, example reset and direct tool hash');
