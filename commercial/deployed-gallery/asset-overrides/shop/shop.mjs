export const offers=Object.freeze([
 {id:'studio',title:'Publish your own website',kind:'Digital service',art:'studio',mark:'WEB',price:'First eligible page free · extra $10/year',description:'Build and publish a mobile-ready page. Free pilot lasts 30 days; additional pages renew annually until cancelled.',link:'/studio/',cta:'Build & publish'},
 {id:'custom',title:'A website built for you',kind:'Design service',art:'custom',mark:'FJ',price:'750 SEK/page',description:'Request bespoke design, one revision included. Domain and hosting are quoted separately. No purchase until an offer is agreed.',link:'/custom-sites/',cta:'Request quote'},
 {id:'museum',title:'Display your work in Museum MEME',kind:'Creative space',art:'gallery',mark:'MEME',price:'$5 / 30 days',description:'Reserve a guest slot, submit an image you have rights to use and pay only after approval. One-time rental.',link:'/museum/',cta:'View available slots'}
]);
export function filtered(query,view,liked,basket,history){const ids={liked,basket,history}[view];const q=String(query||'').trim().toLowerCase();return offers.filter(x=>(!ids||ids.includes(x.id))&&(!q||[x.title,x.kind,x.description,x.price].join(' ').toLowerCase().includes(q)))}
const $=id=>document.getElementById(id);
function load(key){try{let v=JSON.parse(localStorage.getItem('fj.shop.'+key)||'[]');return Array.isArray(v)?v.slice(0,30):[]}catch{return []}}
function put(key,value){try{localStorage.setItem('fj.shop.'+key,JSON.stringify(value.slice(0,30)))}catch{}}
function button(text,on,pressed){let b=document.createElement('button');b.textContent=text;b.onclick=on;if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));return b}
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n}
if(typeof document!=='undefined'){
let view='discover',index=0,liked=load('liked'),basket=load('basket'),history=load('history'),designs=load('designs'),timer=null;
function toggle(arr,id){return arr.includes(id)?arr.filter(x=>x!==id):[id,...arr]}
function render(){
 const list=filtered($('search').value,view,liked,basket,history);if(index>=list.length)index=0;
 const card=$('card');card.replaceChildren();$('counter').textContent=list.length?(index+1)+' / '+list.length:'0 / 0';$('prev').disabled=$('next').disabled=list.length<2;
 if(!list.length){const p=node('p','No offers match. Try Discover or clear search.');p.className='empty';card.append(p);return}
 const offer=list[index];history=[offer.id,...history.filter(x=>x!==offer.id)].slice(0,30);put('history',history);
 let art=node('div',offer.mark);art.className='art';art.dataset.art=offer.art;art.setAttribute('aria-hidden','true');
 const body=node('div');body.className='item';
 body.append(node('h2',offer.title),node('p',offer.kind));let price=node('p',offer.price);price.className='price';body.append(price,node('p',offer.description));
 const actions=node('div');actions.className='actions';const a=node('a',offer.cta);a.className='primary';a.href=offer.link;
 actions.append(button(liked.includes(offer.id)?'♥ Liked':'♡ Like',()=>{liked=toggle(liked,offer.id);put('liked',liked);render()},liked.includes(offer.id)),button(basket.includes(offer.id)?'Saved':'Save',()=>{basket=toggle(basket,offer.id);put('basket',basket);render()},basket.includes(offer.id)),button('Share',async()=>{let url=location.origin+'/shop/?offer='+offer.id;try{if(navigator.share)await navigator.share({title:offer.title,url});else await navigator.clipboard.writeText(url);$('status').textContent='Share link ready.'}catch{$('status').textContent=url}}),a);
 body.append(actions);card.append(art,body);
}
function move(delta){const n=filtered($('search').value,view,liked,basket,history).length;if(n){index=(index+delta+n)%n;render()}}
function stop(){if(timer)clearInterval(timer);timer=null;$('autoplay').setAttribute('aria-pressed','false');$('autoplay').textContent='Auto browse'}
function auto(){if(timer){stop();return}timer=setInterval(()=>move(1),Number($('speed').value));$('autoplay').setAttribute('aria-pressed','true');$('autoplay').textContent='Pause'}
$('autoplay').onclick=auto;$('speed').onchange=()=>{if(timer){stop();auto()}};document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('search').oninput=()=>{index=0;render()};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{stop();view=b.dataset.view;index=0;document.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('browse').hidden=view==='design';$('design').hidden=view!=='design';if(view!=='design')render();else draw()});
let startX=0;$('card').addEventListener('pointerdown',e=>startX=e.clientX);$('card').addEventListener('pointerup',e=>{if(Math.abs(e.clientX-startX)>70)move(e.clientX>startX?-1:1)});
let image=null,ctx=$('preview').getContext('2d');
function draw(){const shirt=$('shirt').value,ink=$('ink').value;ctx.clearRect(0,0,600,600);ctx.fillStyle='#18202a';ctx.fillRect(0,0,600,600);ctx.beginPath();[[206,85],[130,120],[53,240],[150,299],[167,260],[167,532],[433,532],[433,260],[450,299],[547,240],[470,120],[394,85],[350,101],[300,121],[250,101]].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=shirt;ctx.fill();ctx.strokeStyle='#ffffff44';ctx.lineWidth=3;ctx.stroke();if(image){let scale=Math.min(210/image.width,180/image.height);ctx.drawImage(image,300-image.width*scale/2,170,image.width*scale,image.height*scale)}ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;ctx.font='bold 34px system-ui';ctx.fillText($('slogan').value,300,image?390:290,225)}
for(const id of ['shirt','ink','slogan'])$(id).oninput=draw;
$('art').onchange=async()=>{const f=$('art').files[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5*1024*1024){$('design-status').textContent='Choose PNG, JPEG or WebP under 5 MB.';return}try{const next=await createImageBitmap(f);if(image)image.close();image=next;draw();$('design-status').textContent='Image added locally.'}catch{$('design-status').textContent='Could not decode image.'}};
$('clear-art').onclick=()=>{image?.close();image=null;$('art').value='';draw()};
$('download').onclick=()=>{$('preview').toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=node('a');a.href=u;a.download='fj-garment-design.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png')};
function showDesigns(){const box=$('designs');box.replaceChildren();for(const d of designs.filter(x=>x&&typeof x.text==='string'&&/^#[a-f0-9]{6}$/i.test(x.shirt)&&/^#[a-f0-9]{6}$/i.test(x.ink))){box.append(button(d.text||'Untitled',()=>{$('slogan').value=d.text;$('shirt').value=d.shirt;$('ink').value=d.ink;image?.close();image=null;draw()}),button('Remove '+(d.text||'Untitled'),()=>{designs=designs.filter(x=>x!==d);put('designs',designs);showDesigns()}))}}
$('save-design').onclick=()=>{designs=[{text:$('slogan').value,shirt:$('shirt').value,ink:$('ink').value},...designs].slice(0,30);put('designs',designs);showDesigns();$('design-status').textContent='Text and colours saved. Download PNG to keep image artwork.'};showDesigns();
const selected=new URLSearchParams(location.search).get('offer');const n=offers.findIndex(x=>x.id===selected);if(n>=0)index=n;render();
}
