import test from 'node:test';
import assert from 'node:assert/strict';
import {validDraftId,draftStorageKey,draftUrl} from './asset-overrides/studio/studio.js';
import {safeSignInNext} from './asset-overrides/sign-in-next.mjs';
test('draft IDs are isolated and only cryptographically-shaped IDs are admitted',()=>{
 const id='a'.repeat(32);
 assert(validDraftId(id));
 assert.equal(draftStorageKey(id),'fj.studio.v1.draft.'+id);
 assert.equal(draftStorageKey(''),'fj.studio.v1');
 for(const bad of ['default','../x','x','A'.repeat(32),'a'.repeat(31),'a'.repeat(33),'a'.repeat(32)+'&host=drop',null])assert(!validDraftId(bad));
 assert.equal(draftUrl(id),'/'+'studio/?draft='+id);
 assert.equal(draftUrl(id,'publish','github'),'/studio/?step=publish&host=github&draft='+id);
 assert.equal(draftUrl('bad','javascript:','https://evil.invalid'),'/studio/');
});
test('sign-in accepts only normalized draft-preserving Studio URLs',()=>{
 const id='b'.repeat(32),good='/studio/?step=publish&host=pages&draft='+id;
 assert.equal(safeSignInNext(good),good);
 assert.equal(safeSignInNext('/studio/?step=publish&draft='+id),'/studio/?step=publish&draft='+id);
 assert.equal(safeSignInNext('/studio/?step=publish&host=fj'),'/studio/?step=publish&host=fj');
 for(const bad of [good+'&redirect=https://evil.invalid','//evil.invalid/'+id,'/studio/?step=publish&draft=../x','/studio/?step=publish&draft='+id+'&host=github','/studio/?step=publish&draft='+id+'%26host=drop'])assert.equal(safeSignInNext(bad),'/studio/');
});
