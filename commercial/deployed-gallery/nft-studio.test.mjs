import test from 'node:test';
import assert from 'node:assert/strict';
import {LIMITS,inspectImage,fitDimensions,createMetadata,downloadName} from './asset-overrides/museum/nft-studio/nft-core.mjs';
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0ZkAAAAASUVORK5CYII=';
const bytes=new Uint8Array(Buffer.from(png,'base64'));
const uri='data:image/png;base64,'+png;
test('static PNG signatures and bounded dimensions; reject malformed and animated files',()=>{
 assert.equal(inspectImage(bytes,'image/png'),true);
 assert.equal(inspectImage(bytes.slice(0,20),'image/png'),false);
 assert.equal(inspectImage(bytes,'image/svg+xml'),false);
 const huge=bytes.slice();new DataView(huge.buffer).setUint32(16,100_000);assert.equal(inspectImage(huge,'image/png'),false);
 const animated=bytes.slice();const chunk=Buffer.from(animated).indexOf('IDAT');animated.set([97,99,84,76],chunk);assert.equal(inspectImage(animated,'image/png'),false);
 assert.equal(inspectImage(new Uint8Array(LIMITS.inputBytes+1),'image/png'),false);
 assert.deepEqual(fitDimensions(2400,1600),[1080,720]);assert.deepEqual(fitDimensions(100,50),[100,50]);assert.throws(()=>fitDimensions(10000,10000));
});
test('metadata has only ERC-721 preview fields, actual data URI, explicit rights, bounded sanitized text',()=>{
 const meta=createMetadata(' Original ','Story',uri,true);assert.deepEqual(meta,{name:'Original',description:'Story',image:uri});
 assert.throws(()=>createMetadata('Original','Story',uri,false));assert.throws(()=>createMetadata('','Story',uri,true));
 assert.throws(()=>createMetadata('Meme','', 'https://other.invalid/image.png',true));assert.throws(()=>createMetadata('Meme','','data:image/png;base64,AAAA',true));
 assert.equal(createMetadata('a'.repeat(100),'b'.repeat(700),uri,true).name.length,80);
 assert.equal(createMetadata('a'.repeat(100),'b'.repeat(700),uri,true).description.length,500);
 assert.equal(downloadName('../My art: 01'),'my-art-01');assert.equal(downloadName('😇'),'collectible-preview');
});
