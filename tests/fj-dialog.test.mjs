import assert from 'node:assert/strict';
import {resultFor,confirmInPage,promptInPage,alertInPage,notifyInPage} from '../fj-dialog.mjs';
assert.equal(resultFor('confirm',false),false);assert.equal(resultFor('prompt',false),null);assert.equal(resultFor('prompt',true,'abc'),'abc');
assert.equal(await confirmInPage('No DOM available'),false);
const all=[];
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.handlers={};this.classList={add:()=>{}};this.isConnected=true;all.push(this)}
 setAttribute(name,value){this[name]=value}
 append(...nodes){this.children.push(...nodes)}
 addEventListener(name,fn){this.handlers[name]=fn}
 fire(name,event={preventDefault(){}}){this.handlers[name]?.(event)}
 showModal(){this.open=true}
 close(){this.open=false;this.fire('close')}
 remove(){this.isConnected=false}
 focus(){document.activeElement=this}
}
const old=new E('button'),body=new E('body'),head=new E('head'),css=new E('link');css.sheet={};
globalThis.document={activeElement:old,body,head,createElement:t=>new E(t),querySelector:()=>css,getElementById:id=>all.find(e=>e.id===id&&e.isConnected)};
const micro=()=>new Promise(resolve=>setImmediate(resolve));
let p=confirmInPage('<script>Danger</script>',{destructive:true});await micro();
let dialogs=all.filter(x=>x.tagName==='dialog'&&x.open);assert.equal(dialogs.length,1);let dlg=dialogs[0];assert.equal(dlg.children[1].textContent,'<script>Danger</script>');
assert.equal(document.activeElement.textContent,'Cancel');assert.equal(await confirmInPage('Second'),false);
dlg.fire('cancel');assert.equal(await p,false);assert.equal(document.activeElement,old);
p=confirmInPage('Confirm');await micro();dlg=all.find(x=>x.tagName==='dialog'&&x.open);dlg.children.at(-1).children.at(-1).onclick();assert.equal(await p,true);
p=promptInPage('Input',{defaultValue:'abc'});await micro();dlg=all.find(x=>x.tagName==='dialog'&&x.open);let input=dlg.children.find(x=>x.tagName==='input');assert.equal(input.value,'abc');input.value='answer';input.fire('keydown',{key:'Enter',preventDefault(){}});assert.equal(await p,'answer');
p=alertInPage('Notice');await micro();dlg=all.find(x=>x.tagName==='dialog'&&x.open);assert.equal(dlg.children.at(-1).children.length,1);dlg.children.at(-1).children[0].onclick();assert.equal(await p,undefined);
await notifyInPage('Failure',{error:true});assert.equal(all.find(x=>x.className==='fj-toast fj-toast-error').role,'alert');
console.log('PASS page dialog result, cancel focus, Escape, concurrent fail-closed, prompt input, notice, toast.');
import {readFileSync} from 'node:fs';
for(const path of ['app.js','notes.js','pip.js','ground-zero.js','jim-yass-06.js','equb-08.js','equb-planner.mjs','vip-09/index.html','studio/studio.js']){
 const source=readFileSync(new URL('../'+path,import.meta.url),'utf8');
 assert.doesNotMatch(source,/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/,path);
}
console.log('PASS no native browser dialog calls in active interaction modules.');
