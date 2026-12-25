import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {render,renderExport,studioImage} from './asset-overrides/studio/hosted-view.mjs';
import {validate} from './studio.mjs';
import {fixture,project,owner} from './studio-fixture.mjs';

const rasters=JSON.parse(readFileSync(new URL('./tests/images.json',import.meta.url),'utf8'));
const urls=Object.fromEntries(Object.entries(rasters).map(([m,b64])=>[m,'data:image/'+m+';base64,'+b64]));
const trusted='data:image/svg+xml;base64,'+Buffer.from(readFileSync(new URL('../../favicon.svg',import.meta.url),'utf8').replace(/\r\n/g,'\n'),'utf8').toString('base64');
const icon=html=>html.match(/<link rel="icon" type="([^"]+)" href="([^"]+)">/);
const draft=p=>validate({slug:'test-page',pageCount:1,project:p});

test('Hosted and external renderers use exactly the independently validated raster logo as favicon; no logo, no favicon',()=>{
 for(const logo of Object.values(urls)){
  assert.equal(studioImage(logo,'logo'),logo);
  for(const html of [render({...project,logo},'test-page'),renderExport(draft({...project,logo}),false)]){
   assert.equal(icon(html)?.[2],logo);
   assert.equal(icon(html)?.[1],logo.slice(5,logo.indexOf(';')));
   assert.match(html,/img-src data:/);
  }
 }
 for(const logo of [undefined,'https://remote.example/icon.png',trusted,'data:image/png;base64,AA==',urls.png+'"><script>']){
  for(const html of [render({...project,logo},'test-page'),renderExport({...draft(project),logo},false)])assert.equal(icon(html),null);
 }
 assert.equal(icon(render(project,'jimyasset')),null);
 assert.equal(icon(render(project,'other-page',true)),null);
 assert.equal(icon(renderExport(draft(project),true)),null);
});

test('Actual hosted Worker uses FJ fallback solely for the immutable owner jimyasset row, and uploaded logo takes precedence',async()=>{
 const owned=fixture();
 for(const slug of ['jimyasset','other-page'])assert.equal((await owned.publish(owner,slug)).status,200);
 const fallback=await owned.view('jimyasset');
 assert.equal(fallback.status,200);assert.equal(icon(await fallback.text())?.[2],trusted);
 assert.equal(icon(await (await owned.view('other-page')).text()),null);
 // Use a separate real SQLite fixture for another tenant with identical slug and name.
 const tenant=fixture();
 assert.equal((await tenant.publish('synthetic-other','jimyasset',{project:{...project,name:'FJ'}})).status,200);
 assert.equal(icon(await(await tenant.view('jimyasset')).text()),null);
 const custom=fixture();
 assert.equal((await custom.publish(owner,'jimyasset',{project:{...project,logo:urls.jpeg}})).status,200);
 assert.equal(icon(await(await custom.view('jimyasset')).text())?.[2],urls.jpeg);
 assert.match(fallback.headers.get('Content-Security-Policy'),/img-src data:/);
 assert.doesNotMatch(fallback.headers.get('Content-Security-Policy'),/https:/);
});
