import assert from 'node:assert/strict';
import {spotifyUrl,spotifySearch,cycle,slide,solved,randomPuzzle,recognizeChord,validNotes,cleanText} from '../entertainment/core.mjs';
let n=0;function check(fn){fn();n++}
const U='https://open.spotify.com/playlist/6OdfmXujWBZLqo7UYmrmiy';
check(()=>assert.equal(spotifyUrl(U+'?si=remove-me'),U));
for(const bad of ['http://open.spotify.com/playlist/6OdfmXujWBZLqo7UYmrmiy','https://open.spotify.com.evil.example/playlist/6OdfmXujWBZLqo7UYmrmiy','https://user@open.spotify.com/playlist/6OdfmXujWBZLqo7UYmrmiy','https://open.spotify.com/album/6OdfmXujWBZLqo7UYmrmiy','javascript:alert(0)','https://open.spotify.com/playlist/abc','https://open.spotify.com:123/playlist/6OdfmXujWBZLqo7UYmrmiy'])check(()=>assert.equal(spotifyUrl(bad),null));
check(()=>assert.equal(spotifySearch('jazz & focus'),'https://open.spotify.com/search/jazz%20%26%20focus/playlists'));
check(()=>assert.equal(cycle(0,-1,3),2));check(()=>assert.equal(cycle(2,1,3),0));check(()=>assert.equal(cycle(1,1,0),0));
for(const [notes,name] of [[[0,4,7],'C major'],[[4,7,0],'C major'],[[2,5,9],'D minor'],[[6,9,0],'F♯ diminished'],[[11,3,6,9],'B dominant 7'],[[0,5,7],'C suspended 4'],[[0,4,7,11],'C major 7'],[[],'—']])check(()=>assert.equal(recognizeChord(notes),name));
check(()=>assert.deepEqual(validNotes([2,2,12,-2,'4',4]),[2,4]));check(()=>assert.equal(cleanText('a\nb',10),'a b'));
check(()=>{const a=[1,2,3,4,5,6,7,8,0];assert(solved(a));assert(!slide(a,6));assert(slide(a,7));assert(!solved(a));assert(slide(a,8));assert(solved(a))});
for(let i=0;i<100;i++)check(()=>{const a=randomPuzzle();assert(!solved(a));assert.deepEqual([...a].sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8]);const b=a.filter(x=>x);let inversions=0;for(let j=0;j<b.length;j++)for(let k=j+1;k<b.length;k++)if(b[j]>b[k])inversions++;assert.equal(inversions%2,0)});
console.log(n+' entertainment unit checks passed');
