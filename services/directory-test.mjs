import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {categoryKeys,categoryLabels,languages,prepareEntries,findEntries,safeExternalUrl} from './directory-core.mjs';
import {tools} from './catalog.mjs';
import {toolboxTools,creativeTools} from './creative.mjs';
const web=JSON.parse(await fs.readFile(new URL('./web-index.json',import.meta.url),'utf8'));
const self=JSON.parse(await fs.readFile(new URL('./selfhosted-index.json',import.meta.url),'utf8'));
const entries=prepareEntries(web.entries,self.entries);
assert.equal(tools.length+toolboxTools.length+creativeTools.length,165,'Keep all built-in FJ tools intact');
assert.equal(entries.length,web.entries.length+self.entries.length);
assert.equal(new Set(entries.map(x=>x.id)).size,entries.length);
assert(web.entries.length>=70);
assert(self.entries.length>=1200);
assert.match(self.snapshot,/^[a-f0-9]{40}$/);
assert.equal(self.license,'CC BY-SA 3.0');
assert.match(self.authors,/\/AUTHORS$/);
assert.match(await fs.readFile(new URL('./selfhosted-LICENSE.txt',import.meta.url),'utf8'),/Creative Commons Attribution-ShareAlike 3.0 Unported/);
for(const [code,label] of Object.entries(languages)){
 assert(label&&Object.keys(categoryLabels[code]).length===categoryKeys.length,code);
 for(const cat of categoryKeys)assert(categoryLabels[code][cat],code+' '+cat);
}
for(const x of entries){assert(safeExternalUrl(x.url));assert(safeExternalUrl(x.source));assert(x.categories.every(c=>categoryKeys.includes(c)));}
for(const x of self.entries){
 assert.equal(x.kind,'software');assert(x.licenses.length>0);
 assert(!x.licenses.some(v=>/Proprietary|NonCommercial|Commons-Clause|BUSL|SSPL|CC-BY-NC/.test(v)));
 assert(!x.tags.includes('Video Surveillance'));
 assert(!/\b(torrent|torrents|bittorrent|usenet|nzb|phishing|credential theft|password cracking|spyware|surveillance|pornography|adult media|gambling|casino|youtube|yt-dlp|youtube-dl|location tracking|tracking devices)\b/i.test(x.title+' '+x.description));
}
for(const url of ['javascript:alert(1)','data:text/html,test','http://example.com','https://user:pass@example.com/','https://localhost','https://127.0.0.1/','https://0x7f000001/','https://[::1]/','https://test.internal/','https://x.example:8443/','https://foo.local/a','https://example.com/\\evil'])assert.equal(safeExternalUrl(url),null,url);
for(const [query,cat,kind] of [
 ['faktura','business',''],['bild','design','web'],['ፒዲኤፍ','documents','web'],['ትርጉም','language','web'],
 ['تحويل pdf','documents','web'],['خرائط','maps',''],['programación','development',''],['プログラミング','development',''],['数据','data',''],['भाषा','language','']
]){
 const found=findEntries(entries,{query,category:cat,kind});assert(found.length,query);assert(found.every(x=>x.categories.includes(cat)&&(!kind||x.kind===kind)));
}
assert.equal(findEntries(entries,{query:'zzzzznomatcheszzzzz'}).length,0);
assert.equal(findEntries(entries,{query:'Squoosh',kind:'web'})[0]?.title,'Squoosh');
assert.equal(findEntries(entries,{query:'PDF24',kind:'web'})[0]?.title,'PDF24 Tools');
const hostile={id:'bad',title:'bad',url:'javascript:alert(1)',categories:['web'],kind:'web'};
assert.equal(prepareEntries([hostile]).length,0);
console.log('PASS '+entries.length+' distinct entries, '+Object.keys(languages).length+' language labels, HTTPS-only public URLs, licensed attribution, category/search filters, exact-title ranking, unsafe/irrelevant filtering and unchanged 165 FJ tools.');
