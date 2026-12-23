import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clean,createPage,generate,quote} from './studio.js';
test('template matcher and defaults',()=>{assert.equal(generate('a cafe').theme,'linen');assert.equal(generate('design portfolio').theme,'orbit');assert.equal(generate('yoga garden').theme,'forest');assert.equal(generate('launch sale').theme,'signal');assert.equal(generate('').name,'Your brand')});
test('quote is bounded and deterministic',()=>{assert.equal(quote(0),0);assert.equal(quote(3),2250);assert.equal(quote(-10),0);assert.equal(quote(2.8),1500);assert.equal(quote(100000),750000);assert.equal(quote('not numeric'),0)});
test('export escapes HTML and disallows active content',()=>{const html=createPage({theme:'<script>',name:'<script>alert(1)</script>',tagline:'<img src=x onerror=alert(1)>',contact:'a@example.org?body=<script>',description:'" onclick="alert(1)',notes:'PRIVATE_SENTINEL',blocks:[{title:'<iframe>',body:'hello & world'}]});assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img src=x'));assert.ok(!html.includes('<iframe>'));assert.ok(!html.includes('mailto:'));assert.ok(!html.includes('PRIVATE_SENTINEL'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('hello &amp; world'));assert.ok(html.includes('&quot; onclick=&quot;'))});
test('valid public contact links, export is standalone',()=>{const html=createPage({contact:'hello@example.org',name:'A brand',tagline:'A headline'});assert.ok(html.includes('mailto:hello@example.org'));assert.ok(!html.includes('<script'));assert.ok(html.includes('<style>'));assert.ok(html.includes('A headline'));});
test('import validation bounds text and rejects theme pollution',()=>{const data=clean({theme:'__proto__',blocks:Array.from({length:50},()=>({title:'x'.repeat(1000),body:null})),name:'a'.repeat(900)});assert.equal(data.theme,'orbit');assert.equal(data.blocks.length,40);assert.equal(data.name.length,80);assert.equal(data.blocks[0].title.length,100);assert.equal(data.blocks[0].body,'')});
test('industry choice overrides brief matching and covers eleven categories',()=>{
  const ids=['food','retail','services','artisan','professional','nonprofit','event','logistics','nature','personal','general'];
  for(const id of ids){const data=generate('coffee',id);assert.equal(data.industry,id);assert.ok(data.blocks.length>=2)}
  assert.equal(generate('hair salon').industry,'services');
  assert.equal(generate('courier cargo').industry,'logistics');
  assert.equal(generate('ምግብ').industry,'food');
});
test('international contact links safe, display currency optional and localized labels',()=>{
 const html=createPage({language:'ar',contact:'hello@example.org',phone:'+251 91 234 5678',whatsapp:'+254 700 123 456',currency:'ETB',location:'Addis Ababa',hours:'9–17',blocks:[{title:'Coffee',body:'Fresh',price:'80'}]});
 assert.ok(html.includes('lang="ar" dir="rtl"'));
 assert.ok(html.includes('href="tel:+251912345678"'));
 assert.ok(html.includes('href="https://wa.me/254700123456"'));
 assert.ok(html.includes('80 ETB'));
 assert.ok(html.includes('Addis Ababa'));
 assert.ok(html.includes('اتصل'));
 assert.ok(!html.includes('<script'));
});
test('reject malformed messaging destinations and escape unsafe price fields',()=>{
 const html=createPage({language:'__proto__',phone:'javascript:alert(1)',whatsapp:'+251<script>456789',currency:'<img src=x>',blocks:[{title:'x',body:'y',price:'<script>'}]});
 assert.ok(!html.includes('href="tel:'));
 assert.ok(!html.includes('wa.me'));
 assert.ok(!html.includes('<script>'));
 assert.ok(!html.includes('<img src=x>'));
 assert.ok(html.includes('&lt;script&gt; &lt;img src=x&gt;'));
});
import {publicProject,normalizeSlug,commerceOrigin,publicationReady} from './studio.js';
test('public publication strips private notes and planning',()=>{
 const project=publicProject({name:"A",notes:"PRIVATE",pages:99,blocks:[{title:"Hi",body:"Test"}],theme:"neon"});
 assert.ok(!Object.hasOwn(project,"notes"));assert.ok(!Object.hasOwn(project,"pages"));assert.equal(project.theme,"neon");assert.ok(!JSON.stringify(project).includes("PRIVATE"));
});
test('slug and commercial origin are fail closed',()=>{
 assert.equal(normalizeSlug(' My-Shop '),'my-shop');assert.equal(normalizeSlug('a-'),'');assert.equal(normalizeSlug('a/b'),'');
 assert.equal(commerceOrigin('https://my-site.example','https://my-site.example'),'https://my-site.example');
 assert.equal(commerceOrigin('https://faissalness.github.io','https://faissalness.github.io'),'');
 assert.equal(commerceOrigin('https://other.example','https://my-site.example'),'');
 assert.equal(commerceOrigin('http://my-site.example','http://my-site.example'),'');
});
test('publish readiness requires backend status and terms and paid provider confirmation',()=>{
 const base={publicationReady:true,termsVersion:"v1",termsText:"Public terms"};
 assert.equal(!!publicationReady({...base,firstPageFree:true}),true);
 assert.equal(!!publicationReady({...base,firstPageFree:false}),false);
 assert.equal(!!publicationReady({...base,firstPageFree:false,checkoutReady:true,additionalPagePrice:{amount:1000,currency:"USD"}}),true);
 assert.equal(!!publicationReady({...base,firstPageFree:false,checkoutReady:true,additionalPagePrice:{amount:1,currency:"USD"}}),false);
 assert.equal(!!publicationReady({publicationReady:true,firstPageFree:true}),false);
 assert.equal(!!publicationReady({...base,publicationReady:false,firstPageFree:true}),false);
});
test('four additional dark themes export standalone',()=>{
 for(const theme of ['neon','obsidian','lunar','ember']){assert.equal(clean({theme}).theme,theme);assert.ok(createPage({theme,name:'Test'}).includes('radial-gradient'))}
});
