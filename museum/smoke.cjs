const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
class El{constructor(){this.value='';this.checked=false;this.hidden=false;this.events={};this.attrs={};this.textContent='';}addEventListener(e,fn){this.events[e]=fn}setAttribute(k,v){this.attrs[k]=v}fire(e){this.events[e]()}focus(){}scrollIntoView(){}}
const cards=[...html.matchAll(/<article class="exhibit" id="([^"]+)" data-decade="([^"]+)" data-theme="([^"]+)">([\s\S]*?)<\/article>/g)].map(([,id,decade,theme,markup])=>{const card=new El(),button=new El(),title=new El(),details=new El();title.textContent=markup.match(/<h3>(.*?)<\/h3>/)[1];Object.assign(card,{id,dataset:{decade,theme},textContent:markup.replace(/<[^>]+>/g,' '),querySelector:s=>({'.save':button,h3:title,details})[s]});return card;});
const ids=Object.fromEntries(['query','decade','theme','savedOnly','count','empty','filters','surprise','reset'].map(x=>[x,new El()]));
let storage={},hash='';
const globals={document:{querySelectorAll:()=>cards,getElementById:x=>ids[x]},localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},history:{replaceState:(a,b,c)=>hash=c}};
vm.runInNewContext(fs.readFileSync(__dirname+'/museum.js','utf8'),globals);
const shown=()=>cards.filter(c=>!c.hidden);
assert.equal(cards.length,18);assert.equal(new Set(cards.map(c=>c.id)).size,18);assert.equal(shown().length,18);assert.equal((html.match(/class="source"/g)||[]).length,18);assert.equal((html.match(/href="https:\/\//g)||[]).length,18);
ids.decade.value='1990s';ids.decade.fire('change');assert.equal(shown().length,2);
ids.reset.fire('click');ids.theme.value='Animals';ids.theme.fire('change');assert.equal(shown().length,4);
ids.query.value='doge';ids.query.fire('input');assert.equal(shown().length,1);const doge=shown()[0];assert.equal(doge.id,'doge');doge.querySelector('.save').fire('click');assert.match(Object.values(storage)[0],/doge/);
ids.reset.fire('click');ids.savedOnly.checked=true;ids.savedOnly.fire('change');assert.equal(shown().length,1);ids.surprise.fire('click');assert.equal(hash,'#doge');assert.equal(doge.querySelector('details').open,true);
doge.querySelector('.save').fire('click');assert.equal(shown().length,0);assert.equal(ids.empty.hidden,false);
ids.reset.fire('click');assert.equal(shown().length,18);
console.log('PASS 18 sourced exhibits, decade search, theme search, text search, local save/unsave, saved-only, surprise, reset, no matches.');
