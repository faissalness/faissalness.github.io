import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  COMMERCE_FJ_ORIGIN,
  LEGACY_FJ_ORIGIN,
  frequencyApiOrigin,
  firebaseContinueUrl
} from '../firebase-config.js';

const direct='https://fj-api.jimyass.workers.dev';
const unrelated=[
  'https://fj-studio-public.jimyass.workers.dev',
  'https://fj-studio-commerce.jimyass.workers.dev.evil.invalid',
  'http://fj-studio-commerce.jimyass.workers.dev',
  'https://fj-studio-commerce.jimyass.workers.dev:444',
  'https://evil.invalid',
  'http://127.0.0.1:8081',
  'null',
  undefined
];
assert.equal(frequencyApiOrigin(COMMERCE_FJ_ORIGIN),COMMERCE_FJ_ORIGIN);
assert.equal(frequencyApiOrigin(LEGACY_FJ_ORIGIN),direct);
assert.equal(firebaseContinueUrl(COMMERCE_FJ_ORIGIN),COMMERCE_FJ_ORIGIN+'/');
assert.equal(firebaseContinueUrl(LEGACY_FJ_ORIGIN),LEGACY_FJ_ORIGIN+'/');
for(const origin of unrelated){
  assert.equal(frequencyApiOrigin(origin),direct);
  assert.equal(firebaseContinueUrl(origin),LEGACY_FJ_ORIGIN+'/');
}
for(const file of ['app.js','pip.js','ground-zero.js','jim-yass-06.js','equb-08.js']){
  const source=await fs.readFile(new URL('../'+file,import.meta.url),'utf8');
  assert.match(source,/frequencyApiOrigin\(\)/,file+' uses the exact-origin helper');
  assert.doesNotMatch(source,/https:\/\/fj-api\.jimyass\.workers\.dev/,file+' cannot bypass canonical transport');
}
const main=await fs.readFile(new URL('../app.js',import.meta.url),'utf8');
assert.equal((main.match(/url: firebaseContinueUrl\(\)/g)||[]).length,3);
assert.doesNotMatch(main,/url:\s*["']https:\/\/faissalness\.github\.io/);
console.log('PASS exact frequency origins, legacy migration fallback, and Firebase action URL allowlist.');
