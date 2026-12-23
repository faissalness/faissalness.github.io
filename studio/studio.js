const themes={
 orbit:{bg:"#101321",fg:"#f3f5ff",sub:"#b8c2df",accent:"#a7ffc6",card:"#1d2337",font:"system-ui, sans-serif"},
 linen:{bg:"#f9f2e7",fg:"#2d2725",sub:"#625750",accent:"#804b37",card:"#eee4d6",font:"Georgia, serif"},
 forest:{bg:"#142a22",fg:"#f5f6e8",sub:"#bbd4c0",accent:"#d1ed92",card:"#203c31",font:"system-ui, sans-serif"},
 signal:{bg:"#191729",fg:"#fff9e8",sub:"#cdc5da",accent:"#ffdc53",card:"#302848",font:"system-ui, sans-serif"}
};
const preset=[
 {match:/bakery|cafe|coffee|restaurant|food|café|bageri|restaurang/i,theme:"linen",name:"The neighbourhood table",tagline:"Made with care. Shared with joy.",description:"Discover fresh favourites, seasonal specials and a place to feel at home.",blocks:[{title:"Our menu",body:"Tell visitors about your signature dishes, drinks and seasonal highlights."},{title:"Come visit",body:"Add your opening hours, location and how to get in touch."}]},
 {match:/portfolio|artist|design|photograph|creative|studio/i,theme:"orbit",name:"Independent Studio",tagline:"Ideas worth seeing.",description:"A little introduction to your work, what inspires it and what you can create together.",blocks:[{title:"Selected work",body:"Describe a recent project and the problem it solved."},{title:"Let's collaborate",body:"Tell people what kind of projects are a good fit."}]},
 {match:/garden|nature|wellness|yoga|eco|organic/i,theme:"forest",name:"Rooted",tagline:"Make room for what matters.",description:"A welcoming space for simple, thoughtful services and mindful living.",blocks:[{title:"What we offer",body:"Introduce your services and benefits."},{title:"Start here",body:"Explain how a visitor can take the next step."}]},
 {match:/sale|shop|event|launch|offer|advertis|service|business/i,theme:"signal",name:"Your next big thing",tagline:"Make your next move.",description:"Introduce your business, what you offer and why visitors should care.",blocks:[{title:"What we do",body:"Present the key offer in clear language."},{title:"Why choose us",body:"Explain what makes your work distinct and helpful."}]}
];
const defaults=()=>({version:1,theme:"orbit",name:"Your brand",tagline:"A new idea starts here.",description:"Write a short introduction to your business, project or personal page.",contact:"",notes:"",pages:0,blocks:[{title:"About",body:"Share your story and what makes your work different."},{title:"What we do",body:"Describe your services, interests or current project."}]});
const limit=(v,n)=>typeof v==="string"?v.slice(0,n):"";
export function clean(raw){
 const x=raw&&typeof raw==="object"?raw:{};
 const d=defaults();
 return {version:1,theme:Object.hasOwn(themes,x.theme)?x.theme:d.theme,name:limit(x.name,80),tagline:limit(x.tagline,160),description:limit(x.description,500),contact:limit(x.contact,254),notes:limit(x.notes,5000),pages:Math.min(1000,Math.max(0,Number.isFinite(Number(x.pages))?Math.floor(Number(x.pages)):0)),blocks:Array.isArray(x.blocks)?x.blocks.slice(0,40).map(b=>({title:limit(b?.title,100),body:limit(b?.body,1500)})):d.blocks};
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validEmail=s=>/^[^\s@<>:"'?&]+@[^\s@<>:"'?&]+\.[^\s@<>:"'?&]+$/.test(s);
export function createPage(input){
 const x=clean(input),t=themes[x.theme],mail=validEmail(x.contact)?x.contact:"";
 const blocks=x.blocks.map(b=>'<article><h2>'+escape(b.title)+'</h2><p>'+escape(b.body)+'</p></article>').join("");
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="description" content="'+escape(x.description)+'"><title>'+escape(x.name||"My website")+'</title><style>'+
 ':root{color-scheme:light dark;--bg:'+t.bg+';--fg:'+t.fg+';--sub:'+t.sub+';--a:'+t.accent+';--card:'+t.card+';font-family:'+t.font+'}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);line-height:1.55}header,main,footer{max-width:1120px;margin:auto;padding:24px clamp(20px,7vw,80px)}header,footer{overflow-wrap:anywhere}header{display:flex;align-items:center;justify-content:space-between;font-weight:800;border-bottom:1px solid var(--card);gap:10px}a{color:var(--a)}.hero{padding:clamp(35px,8vw,95px) 0}.badge{color:var(--a);font-size:.77rem;letter-spacing:.18em;text-transform:uppercase;font-weight:bold}h1{font-size:clamp(2.6rem,7vw,5.8rem);line-height:1.02;letter-spacing:-.055em;overflow-wrap:anywhere;white-space:pre-wrap;margin:12px 0 24px}p{color:var(--sub);white-space:pre-wrap;overflow-wrap:anywhere}.hero p:not(.badge){font-size:clamp(1rem,2.4vw,1.35rem);max-width:65ch}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px}article{padding:clamp(20px,4vw,32px);border-radius:16px;background:var(--card);overflow-wrap:anywhere}h2{font-size:1.4rem;margin:0 0 12px}.cta{display:inline-block;padding:12px 20px;background:var(--a);color:var(--bg);border-radius:10px;font-weight:bold;text-decoration:none;margin-top:8px}footer{font-size:.86rem;color:var(--sub);border-top:1px solid var(--card);margin-top:24px}</style></head><body><header><span>'+escape(x.name)+'</span>'+(mail?'<a href="mailto:'+escape(mail)+'">Contact</a>':'')+'</header><main><section class="hero"><p class="badge">'+escape(x.name)+'</p><h1>'+escape(x.tagline)+'</h1><p>'+escape(x.description)+'</p>'+(mail?'<a class="cta" href="mailto:'+escape(mail)+'">Get in touch</a>':'')+'</section><section class="cards" aria-label="More information">'+blocks+'</section></main><footer>'+escape(x.name)+(mail?' · <a href="mailto:'+escape(mail)+'">'+escape(mail)+'</a>':'')+'</footer></body></html>';
}
export function generate(brief){
 const p=preset.find(r=>r.match.test(brief));
 const d=defaults();
 return clean({...d,...(p||{}),description:brief?brief.trim():p?.description||d.description});
}
export function quote(n){return clean({pages:n}).pages*750;}
if(typeof document!=="undefined"){
 const $=s=>document.getElementById(s), key="fj.studio.v1";
 let model=defaults(), dragIndex=-1, timer;
 try{const saved=localStorage.getItem(key);if(saved)model=clean(JSON.parse(saved));}catch{}
 const updateStatus=s=>{$("save-status").textContent=s};
 function save(){try{localStorage.setItem(key,JSON.stringify(model));updateStatus("Draft saved locally");}catch{updateStatus("Local save unavailable. Back up your draft.");}}
 function renderPreview(){$("preview").srcdoc=createPage(model);$("estimate").textContent=new Intl.NumberFormat("sv-SE").format(quote(model.pages))+" SEK";}
 function update(){save();clearTimeout(timer);timer=setTimeout(renderPreview,100);}
 function sync(){for(const k of ["theme","name","tagline","description","contact","notes","pages"])$(k).value=model[k];renderBlocks();renderPreview();save();}
 function move(from,to){if(to<0||to>=model.blocks.length||from===to||from<0)return;const [item]=model.blocks.splice(from,1);model.blocks.splice(to,0,item);renderBlocks();update();}
 function renderBlocks(){
 const parent=$("blocks");parent.replaceChildren();
 model.blocks.forEach((b,i)=>{
  const box=document.createElement("section");box.className="block";box.dataset.index=i;
  const heading=document.createElement("div");heading.className="block-heading";heading.draggable=true;
  const handle=document.createElement("span");handle.textContent="⠿ SECTION "+(i+1);heading.append(handle);
  for(const [caption,aria,action,disabled] of [["↑","Move section up",()=>move(i,i-1),i===0],["↓","Move section down",()=>move(i,i+1),i===model.blocks.length-1],["×","Remove section",()=>{model.blocks.splice(i,1);renderBlocks();update()},false]]){const button=document.createElement("button");button.textContent=caption;button.type="button";button.ariaLabel=aria;button.disabled=disabled;button.addEventListener("click",action);heading.append(button);}
  heading.addEventListener("dragstart",e=>{dragIndex=i;box.classList.add("dragging");e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",String(i));});
  heading.addEventListener("dragend",()=>{dragIndex=-1;box.classList.remove("dragging");});
  box.addEventListener("dragover",e=>{if(dragIndex>=0)e.preventDefault()});
  box.addEventListener("drop",e=>{if(dragIndex>=0){e.preventDefault();move(dragIndex,i);dragIndex=-1}});
  box.append(heading);
  for(const [k,label,tag,max] of [["title","Section heading","input",100],["body","Section text","textarea",1500]]){
   const el=document.createElement(tag),l=document.createElement("label");el.id="block-"+i+"-"+k;l.htmlFor=el.id;l.textContent=label;el.maxLength=max;el.value=b[k];if(tag==="textarea")el.rows=3;el.addEventListener("input",()=>{b[k]=el.value;update()});box.append(l,el);
  }
  parent.append(box);
 });
 $("add-block").disabled=model.blocks.length>=40;
 }
 for(const k of ["theme","name","tagline","description","contact","notes","pages"])$(k).addEventListener("input",()=>{model[k]=k==="pages"?clean({pages:$(k).value}).pages:$(k).value;update();});
 $("pages").addEventListener("change",()=>{$("pages").value=model.pages});
 $("generate").addEventListener("click",()=>{if(!confirm("Replace the current content with a template matched to your brief? Your private notes will be kept."))return;model={...generate($("prompt").value),notes:model.notes,pages:model.pages};sync();});
 $("reset").addEventListener("click",()=>{if(confirm("Clear this local project and start again?")){model=defaults();$("prompt").value="";sync();}});
 $("add-block").addEventListener("click",()=>{if(model.blocks.length<40){model.blocks.push({title:"New section",body:""});renderBlocks();update();$("blocks").lastElementChild.querySelector("input").focus();}});
 function device(mobile){$("preview").parentElement.classList.toggle("mobile",mobile);$("mobile").setAttribute("aria-pressed",String(mobile));$("desktop").setAttribute("aria-pressed",String(!mobile));}
 $("mobile").addEventListener("click",()=>device(true));$("desktop").addEventListener("click",()=>device(false));
 function download(filename,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 for(const id of ["export","export2"])$(id).addEventListener("click",()=>download("index.html",createPage(model),"text/html;charset=utf-8"));
 $("download-project").addEventListener("click",()=>download("fj-project.json",JSON.stringify(model,null,2),"application/json"));
 $("restore-project").addEventListener("click",()=>$("import-project").click());
 $("import-project").addEventListener("change",async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>300000)throw Error();const x=JSON.parse(await file.text());if(x.version!==1||!Array.isArray(x.blocks))throw Error();if(!confirm("Replace this draft with the selected backup, including notes?"))return;model=clean(x);sync();}catch{alert("Could not restore a valid FJ project file.")}finally{e.target.value="";}});
 $("brief").addEventListener("click",()=>download("fj-project-brief.txt","Project: "+model.name+"\nHeadline: "+model.tagline+"\nDescription: "+model.description+"\nAdditional pages: "+model.pages+"\nIndicative design estimate: "+quote(model.pages)+" SEK\nNo service has been ordered. Hosting, payment and project scope require separate agreement.","text/plain;charset=utf-8"));
 sync();
}
