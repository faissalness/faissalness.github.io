import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,project} from './studio-fixture.mjs';
import {render} from './asset-overrides/studio/hosted-view.mjs';
test('Hosted preview matches the real public response with raster-only CSP and safe actions',async()=>{
 const {approve,publish,view}=fixture();
 const draft={...project,name:'   Café <script>   ',action:'Request a quote',language:'ar',theme:'linen',phone:'+46 (70)-1234567',whatsapp:'+46701234567',contact:'hello+online@example.com',botName:'Mira'};
 assert.equal((await approve('one','cafe',{project:draft})).status,200);
 const r=await view('cafe'),html=await r.text();
 assert.equal(r.headers.get('Content-Security-Policy'),"default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 assert.equal(html,render(draft,'cafe'));
 assert.match(html,/dir="rtl"/);assert.match(html,/Café &lt;script&gt;/);
 assert.match(html,/mailto:hello\+online@example.com\?subject=Request%20a%20quote/);
 assert.match(html,/sms:\+46701234567/);assert.match(html,/tel:\+46701234567/);
 assert.doesNotMatch(html,/wa\.me|<script|<form|<iframe|<img/);
 assert.match(html,/Ask Mira/);
});
test('Reject actionable untrusted destinations and prototype keys',()=>{
 for(const contact of ['x%0a@example.com','x@example.com?cc=a','a@b..test','a.b.@a.net','a@-a.org','a@b.org\nCc:c@d.com','"><script>','x@domain.123']){
  const html=render({...project,contact,theme:'constructor',language:'__proto__',phone:'+10000000;12',botName:'Official',blocks:[{title:'"><style>',body:'<img src=a>'}]},'x"');
  assert.doesNotMatch(html,/href=|<script|<img|<style>.*<style>/);
 }
});
