export const byId=id=>document.getElementById(id);
export function node(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
export function read(key,fallback){try{const v=JSON.parse(localStorage.getItem('fj.ent.'+key));return v===null?fallback:v;}catch{return fallback}}
export function save(key,v){try{localStorage.setItem('fj.ent.'+key,JSON.stringify(v));return true}catch{return false}}
export function setText(el,txt){if(typeof el==='string')el=byId(el);el.textContent=txt}
export function status(txt){setText('status',txt)}
export function button(text,action,attrs={}){const b=node('button',text);b.type='button';b.addEventListener('click',action);for(const [k,v] of Object.entries(attrs))b.setAttribute(k,v);return b}
export function link(text,url){const a=node('a',text,'ent-button');a.href=url;if(/^https:\/\//.test(url)){a.target='_blank';a.rel='noopener noreferrer'}return a}
export function download(data,filename,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type}));const a=node('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
export async function copy(txt){try{await navigator.clipboard.writeText(txt);return true}catch{return false}}
export function cleanText(v,max=180){return typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):''}
export const randInt=n=>Math.floor(Math.random()*n);
export function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=randInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
export const timecode=s=>Number.isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
export function spotifyUrl(v){try{const u=new URL(String(v).trim());if(u.protocol!=='https:'||u.hostname!=='open.spotify.com'||u.username||u.password||u.port)return null;const p=u.pathname.match(/^\/playlist\/([A-Za-z0-9]{22})\/?$/);return p?'https://open.spotify.com/playlist/'+p[1]:null}catch{return null}}
export const spotifySearch=q=>'https://open.spotify.com/search/'+encodeURIComponent(String(q).trim())+'/playlists';
export function cycle(t,step,len){return len?((t+step)%len+len)%len:0}
export function solved(a){return a.every((v,i)=>v===(i+1)%a.length)}
export function slide(a,i){const j=a.indexOf(0),d=Math.abs(i-j);if(![1,3].includes(d)||(d===1&&Math.floor(i/3)!==Math.floor(j/3)))return false;[a[i],a[j]]=[a[j],a[i]];return true}
export function randomPuzzle(){let a=[1,2,3,4,5,6,7,8,0];for(let i=0;i<80;i++){let valid=a.map((_,j)=>j).filter(j=>{const b=[...a];return slide(b,j)});slide(a,valid[randInt(valid.length)])}if(solved(a))slide(a,7);return a}
export function validNotes(v){return Array.isArray(v)?[...new Set(v.filter(x=>Number.isInteger(x)&&x>=0&&x<12))]:[]}
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const noteNames=names;
export function recognizeChord(v){let pcs=validNotes(v);if(pcs.length<2)return pcs.length?names[pcs[0]]:'—';const types=[[0,4,7,' major'],[0,3,7,' minor'],[0,3,6,' diminished'],[0,4,8,' augmented'],[0,2,7,' suspended 2'],[0,5,7,' suspended 4'],[0,4,7,10,' dominant 7'],[0,4,7,11,' major 7'],[0,3,7,10,' minor 7']];for(const root of pcs)for(const t of types){const intervals=t.slice(0,-1).map(x=>(x+root)%12);if(intervals.length===pcs.length&&intervals.every(x=>pcs.includes(x)))return names[root]+t.at(-1)}return pcs.map(n=>names[n]).join(' · ')}
export function setupAbout(copyText){const b=byId('about-btn'),details=byId('about');setText('about-copy',copyText);b.onclick=()=>{details.hidden=!details.hidden;details.open=!details.hidden;b.setAttribute('aria-expanded',String(!details.hidden));if(!details.hidden)details.querySelector('summary').focus()};}
