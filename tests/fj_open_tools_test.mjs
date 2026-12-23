import assert from 'node:assert/strict';
import {buildPlan,makeCsv} from '../equb-planner.mjs';
import {findGuide} from '../guide/guide.mjs';
const plan=buildPlan({members:'A\nB\nC',amount:1000,currency:'ETB',start:'2027-01-31',frequency:'monthly'});
assert.deepEqual(plan.rounds.map(r=>r.date),['2027-01-31','2027-02-28','2027-03-31']);
assert.equal(plan.rounds[0].pool,3000);
assert.deepEqual(plan.rounds[0].payers,['B','C']);
assert.throws(()=>buildPlan({members:'A\na',amount:2,currency:'ETB',start:'2027-01-31',frequency:'weekly'}));
assert.throws(()=>buildPlan({members:'A\nB',amount:2,currency:'ETB',start:'2027-02-31',frequency:'weekly'}));
assert.throws(()=>buildPlan({members:'A\nB',amount:-1,currency:'ETB',start:'2027-01-31',frequency:'weekly'}));
assert.match(makeCsv(plan,{1:['B']}),/"B","yes"/);
const formula=buildPlan({members:'=A\nB',amount:1,currency:'ETB',start:'2027-01-31',frequency:'daily'});
assert.match(makeCsv(formula),/"'=A"/);
assert.equal(findGuide('convert image pdf')[0].item[1],'Toolbox');
assert.equal(findGuide('create website')[0].item[1],'Studio');
assert.equal(findGuide('equb contribution')[0].item[1],'Equb');
assert.equal(findGuide('unrelated nonsense').length,0);
console.log('FJ open tools tests: 12 passed');

import {routes,localChoice} from '../guide/guide.mjs';
import {tools} from '../services/catalog.mjs';
const all=routes(tools);
for(const t of tools)assert.equal(findGuide(t.title,all)[0].item[2],'/services/#'+t.id,t.title);
for(const [q,link] of Object.entries({'launch my store':'/studio/','make an invoice':'/services/#invoice','price a menu':'/services/#food-cost','QR code':'/toolbox/'}))assert.equal(findGuide(q,all)[0].item[2],link);
const mock=reply=>({availability:async()=>'available',create:async()=>({prompt:async()=>reply})});
assert.equal(await localChoice(mock('2'),'build',all),all[1]);
assert.equal(await localChoice(mock('a link'),'build',all),null);
assert.equal(await localChoice({availability:async()=>'downloadable'},'build',all),null);
console.log('FJ Bot routes',tools.length,'titles, four natural tasks and optional model validation PASS');

assert.equal(findGuide("publish website",all)[0].item[2],"https://fj-studio-commerce.jimyass.workers.dev/studio/");
assert.equal(findGuide("build a website",all)[0].item[2],"/studio/");
console.log("Hosted publishing navigation and local Studio guide distinction PASS");

import {canonicalProjectHref} from '../guide/guide.mjs';
const hosted='https://fj-studio-commerce.jimyass.workers.dev',pages='https://faissalness.github.io';
for(const path of ['/equb-08/','/equb-08','/services/#x','/toolbox/','/guide/','/meet/','/gods/','/notes/','/pip/','/qr/','/jim-yass-06/','/coin-toss-07/','/vip-09/','/ground-zero/','/museum/posters.html','/#fj-project']){
 assert.equal(canonicalProjectHref(path,hosted),pages+path);assert.equal(canonicalProjectHref(path,pages),path);
}
for(const path of ['/museum/','/studio/','/','/#account-access','/order/','/bot/','/custom-sites/','https://example.test/','//example.test'])assert.equal(canonicalProjectHref(path,hosted),path);
console.log('Canonical project links PASS');
