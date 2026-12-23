// Every poster is rendered from original typography, shapes and copy. No external images.
const works = [
 ["work","The silent keynote","MUTE","A flawless speech. Zero witnesses.","A meeting gets its most convincing argument in total silence.","#ff754d","#221d21"],
 ["daily","The long goodbye","1%","My battery and I have agreed to see other chargers.","The last percentage point makes optimists of us all.","#202827","#e3fa69"],
 ["work","Final, final","v27","The file called FINAL has grandchildren.","A family portrait of one document and its many descendants.","#bac3fa","#272448"],
 ["daily","One more minute","03:14","I opened the phone to check the time. Yesterday.","An entire evening slips through a thumb-sized window.","#331953","#ffcb8c"],
 ["work","Quick question","…","Three dots. Four minutes. A complete career review.","A typing indicator leaves room for the imagination.","#f4cd54","#212633"],
 ["daily","Almost there","99%","I packed for the trip while the last percent loaded.","The vast distance between nearly done and done.","#1d5147","#ffeed6"]
];
const $=id=>document.getElementById(id);
let filter="all",current=0,local=true,saved=new Set();
try{const ids=JSON.parse(localStorage.getItem("fj.museum.1")||"[]");if(Array.isArray(ids))saved=new Set(ids.filter(i=>Number.isInteger(i)&&works[i]));}catch{local=false;}
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
function draw(n,i,caption){
 const [,title,mark,, ,bg,ink]=works[i];
 n.width=840;n.height=960;n.setAttribute("role","img");n.setAttribute("aria-label",mark+". "+caption);
 const c=n.getContext("2d");c.fillStyle=bg;c.fillRect(0,0,n.width,n.height);
 c.fillStyle=c.strokeStyle=ink;c.lineWidth=5;c.font="bold 25px monospace";c.fillText("FJ  /  MUSEUM MEME",46,66);c.fillText("0"+(i+1),758,66);
 c.beginPath();c.moveTo(46,94);c.lineTo(794,94);c.stroke();
 c.save();c.translate(420,354);c.rotate([-.14,.12,-.18,.08,-.06,.08][i]);
 if(i%3===0){for(let j=0;j<7;j++){c.beginPath();c.ellipse(0,0,350-j*13,218-j*10,0,0,Math.PI*2);c.stroke();}}
 if(i%3===1){c.strokeRect(-302,-171,604,342);c.fillRect(310,-46,28,92);c.fillRect(-282,-151,30,302);}
 if(i%3===2){for(let j=0;j<5;j++){c.fillStyle=bg;c.fillRect(-305+j*19,-210+j*19,534,344);c.strokeRect(-305+j*19,-210+j*19,534,344);}}
 c.fillStyle=ink;c.font="900 190px system-ui";c.textAlign="center";c.fillText(mark,0,62,440);c.restore();
 c.font="bold 53px system-ui";let line="",y=690;
 for(const char of Array.from(caption)){if(c.measureText(line+char).width>735){const split=line.lastIndexOf(" ");const end=split>7?split:line.length;c.fillText(line.slice(0,end),46,y);line=line.slice(end).trimStart();y+=61;}line+=char;}
 c.fillText(line,46,y);c.font="24px monospace";c.fillText(title.toUpperCase()+"   /   FJ",46,920);
 return y<905;
}
function display(){
 $("gallery").replaceChildren();
 for(const button of document.querySelectorAll("[data-filter]"))button.setAttribute("aria-pressed",button.dataset.filter===filter);
 works.forEach(([kind,title,,caption,note],i)=>{
  if(filter!=="all"&&filter!==kind&&!(filter==="saved"&&saved.has(i)))return;
  const article=node("article"),num=node("div","0"+(i+1)+" / "+kind.toUpperCase()),poster=node("canvas"),controls=node("div");
  num.className="num";controls.className="controls";draw(poster,i,caption);
  const favorite=node("button",saved.has(i)?"♥ Saved":"♡ Save"),edit=node("button","Add caption");
  favorite.setAttribute("aria-label","Favorite "+title);favorite.setAttribute("aria-pressed",saved.has(i));
  favorite.onclick=()=>{if(saved.has(i))saved.delete(i);else saved.add(i);
   try{localStorage.setItem("fj.museum.1",JSON.stringify([...saved]));}catch{local=false;}
   display();(document.querySelector('[aria-label="Favorite '+title+'"]')||document.querySelector('[data-filter="saved"]')).focus({preventScroll:true});};
  edit.onclick=()=>{current=i;$("caption").value=caption;$("preview").replaceChildren(node("canvas"));update();$("edit").showModal();$("caption").focus();};
  const details=node("details"),summary=node("summary","ⓘ About");details.append(summary,node("p",note));controls.append(favorite,edit);article.append(num,poster,node("h3",title),controls,details);$("gallery").append(article);
 });
 $("status").textContent=(!$("gallery").children.length?"Save a poster to see it here. ":"")+(!local?"Favorites are available in this tab only.":"");
}
function update(){
 const s=$("caption").value.trim();
 const fits=draw($("preview").firstElementChild,current,s);
 $("save").disabled=!s||!fits;
 $("feedback").textContent=!fits?"Shorten the caption to fit the poster.":"";
}
$("caption").oninput=update;
$("save").onclick=()=>{$("preview").firstElementChild.toBlob(blob=>{
 if(!blob){$("feedback").textContent="Download unavailable in this browser.";return;}
 const a=node("a");a.href=URL.createObjectURL(blob);a.download="museum-meme-"+(current+1)+".png";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
});};
for(const button of document.querySelectorAll("[data-filter]"))button.onclick=()=>{filter=button.dataset.filter;display();};
display();
if(location.hash==="#silent")$("gallery").querySelector(".controls button:last-child")?.click();
