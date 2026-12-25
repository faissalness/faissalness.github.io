import {askConfirm,askReason,informPanel} from '../inline-dialog.mjs';
const themes={
 orbit:{bg:"#101321",fg:"#f3f5ff",sub:"#b8c2df",accent:"#a7ffc6",card:"#1d2337",font:"system-ui, sans-serif"},
 linen:{bg:"#191614",fg:"#faefe3",sub:"#cdbfb4",accent:"#ffbe86",card:"#2f2622",font:"Georgia, serif"},
 forest:{bg:"#142a22",fg:"#f5f6e8",sub:"#bbd4c0",accent:"#d1ed92",card:"#203c31",font:"system-ui, sans-serif"},
 signal:{bg:"#191729",fg:"#fff9e8",sub:"#cdc5da",accent:"#ffdc53",card:"#302848",font:"system-ui, sans-serif"},
 neon:{bg:"#100c22",fg:"#f9f2ff",sub:"#cdc0f2",accent:"#dba3ff",card:"#221a40",font:"system-ui, sans-serif"},
 obsidian:{bg:"#0b1013",fg:"#f5f4ec",sub:"#b9c3c4",accent:"#e7c787",card:"#171e22",font:"Georgia, serif"},
 lunar:{bg:"#061b30",fg:"#eff8ff",sub:"#b5d1ef",accent:"#81dfff",card:"#142e4a",font:"system-ui, sans-serif"},
 ember:{bg:"#1a1016",fg:"#fff0eb",sub:"#e9bdbb",accent:"#ff996d",card:"#341f2a",font:"system-ui, sans-serif"}
};
const item=(title,body,price="")=>({title,body,price});
const preset=[
 {id:"food",match:/bakery|cafe|coffee|restaurant|food|café|bageri|restaurang|catering|injera|ምግብ|مطعم/i,theme:"linen",name:"Your restaurant",tagline:"Good food. A warm welcome.",description:"Introduce your kitchen, your neighbourhood and what makes your food special.",blocks:[item("Signature dish","Add your dish, ingredients and allergy information if available."),item("Drinks & sides","Add your favourites and prices."),item("Visit or ask about takeaway","Describe dine-in, takeaway and delivery availability. Ask us directly before ordering.")]},
 {id:"retail",match:/shop|retail|store|clothes|boutique|market|catalog|ሱቅ|duka|magasin/i,theme:"signal",name:"Your shop",tagline:"Discover something you'll love.",description:"Introduce your products and let customers check availability directly.",blocks:[item("Featured product","Add a description, size or colour."),item("New arrivals","Describe the latest items."),item("Pickup or delivery","Explain delivery areas, availability and return terms. Inquiries do not place orders.")]},
 {id:"services",match:/salon|hair|barber|beauty|appointment|clinic|tutor|cleaning|fitness|spa/i,theme:"linen",name:"Your service",tagline:"Make time for what matters.",description:"Describe the service and who it helps.",blocks:[item("Popular service","Describe what's included and how long it takes."),item("Other services","List options and any requirements."),item("Request an appointment","Contact us to ask for a time. An inquiry is not a confirmed booking.")]},
 {id:"artisan",match:/artisan|craft|repair|plumb|electrician|mechanic|carpenter|tailor|construction|handmade/i,theme:"forest",name:"Your workshop",tagline:"Skilled work. Thoughtful results.",description:"Show people your craft and the problems you solve.",blocks:[item("Our specialities","Describe the projects you take on."),item("Examples of work","Describe completed projects; only share content you have permission to publish."),item("Request a quote","Tell customers what to include in a quote inquiry.")]},
 {id:"professional",match:/portfolio|artist|design|photograph|creative|studio|consult|professional|freelanc|lawyer|accountant/i,theme:"orbit",name:"Your name or studio",tagline:"Ideas worth seeing.",description:"Introduce your expertise, experience and the projects you can create together.",blocks:[item("Expertise","Describe your specialisms and qualifications."),item("Selected work","Describe a recent project and the problem it solved."),item("Let's collaborate","Explain how prospective clients can get in touch.")]},
 {id:"nonprofit",match:/nonprofit|charity|association|community|ngo|volunteer/i,theme:"forest",name:"Your community",tagline:"Together, we make a difference.",description:"Explain your mission and the community you serve.",blocks:[item("Our mission","Describe the problem and how you help."),item("Our activities","Share current programmes and volunteer opportunities."),item("Get involved","Invite people to contact you; no donation collection is enabled here.")]},
 {id:"event",match:/event|venue|wedding|concert|conference|festival/i,theme:"signal",name:"Your event",tagline:"Something worth showing up for.",description:"Introduce your event, who it's for and why it matters.",blocks:[item("When and where","Add the date, time and location."),item("Programme","Describe what attendees can expect."),item("Ask about attendance","Tell visitors how to inquire. This page does not issue tickets or reservations.")]},
 {id:"logistics",match:/transport|logistic|delivery|courier|shipping|trucking|taxi|cargo/i,theme:"orbit",name:"Your transport service",tagline:"Getting things where they need to be.",description:"Describe routes, coverage and what you transport.",blocks:[item("Our routes","Describe the areas you serve."),item("What we transport","Add package sizes, restrictions or vehicle types."),item("Request a quote","Ask customers for origin, destination, size and timing; confirm rates directly.")]},
 {id:"nature",match:/garden|nature|wellness|yoga|eco|organic/i,theme:"forest",name:"Your wellbeing space",tagline:"Make room for what matters.",description:"A welcoming space for simple, thoughtful services and mindful living.",blocks:[item("What we offer","Introduce your services."),item("Start here","Explain how a visitor can take the next step.")]},
 {id:"personal",match:/personal|individual|resume|cv|biography|about me/i,theme:"orbit",name:"Your name",tagline:"A little about me.",description:"Tell visitors who you are and what you do.",blocks:[item("About me","Share your story and interests."),item("My projects","Describe something you are proud of."),item("Keep in touch","Share ways you want visitors to contact you.")]},
 {id:"general",match:/sale|launch|offer|advertis|service|business/i,theme:"signal",name:"Your business",tagline:"Make your next move.",description:"Introduce your business, what you offer and why visitors should care.",blocks:[item("What we do","Present the key offer in clear language."),item("Why choose us","Explain what makes your work distinct and helpful.")] }
];
const translations={en:["Email","Call","WhatsApp","Location","Hours"],am:["ኢሜይል","ይደውሉ","ዋትሳፕ","አድራሻ","የስራ ሰዓት"],ar:["البريد الإلكتروني","اتصل","واتساب","الموقع","ساعات العمل"],fr:["E-mail","Appeler","WhatsApp","Lieu","Horaires"],sw:["Barua pepe","Piga simu","WhatsApp","Mahali","Saa za kazi"],sv:["E-post","Ring","WhatsApp","Plats","Öppettider"],so:["Iimayl","Wac","WhatsApp","Goobta","Saacadaha"],om:["Imeelii","Bilbili","WhatsApp","Bakka","Sa'aatii hojii"],ti:["ኢመይል","ደውሉ","ዋትሳፕ","ኣድራሻ","ሰዓት ስራሕ"]};
const defaults=()=>({version:1,industry:"auto",action:"",language:"en",theme:"orbit",name:"Your brand",tagline:"A new idea starts here.",description:"Write a short introduction to your business, project or personal page.",contact:"",phone:"",whatsapp:"",location:"",hours:"",currency:"",notes:"",pages:0,blocks:[item("About","Share your story and what makes your work different."),item("What we do","Describe your services, interests or current project.")]});
const limit=(v,n)=>typeof v==="string"?v.slice(0,n):"";
export function clean(raw){
 const x=raw&&typeof raw==="object"?raw:{};
 const d=defaults();
 return {version:1,action:["Request a booking","Ask about an order","Request a quote","RSVP"].includes(x.action)?x.action:"",industry:preset.some(p=>p.id===x.industry)?x.industry:"auto",language:Object.hasOwn(translations,x.language)?x.language:"en",phone:limit(x.phone,32),whatsapp:limit(x.whatsapp,32),location:limit(x.location,160),hours:limit(x.hours,160),currency:limit(x.currency,12),theme:Object.hasOwn(themes,x.theme)?x.theme:d.theme,name:limit(x.name,80),tagline:limit(x.tagline,160),description:limit(x.description,500),contact:limit(x.contact,254),notes:limit(x.notes,5000),pages:Math.min(1000,Math.max(0,Number.isFinite(Number(x.pages))?Math.floor(Number(x.pages)):0)),blocks:Array.isArray(x.blocks)?x.blocks.slice(0,40).map(b=>({title:limit(b?.title,100),body:limit(b?.body,1500),price:limit(b?.price,40)})):d.blocks};
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validEmail=s=>/^[^\s@<>:"'?&]+@[^\s@<>:"'?&]+\.[^\s@<>:"'?&]+$/.test(s);
export function internationalNumber(value){const raw=String(value||"").trim();if(!/^\+[0-9 ()-]+$/.test(raw))return "";const digits=raw.replace(/\D/g,"");return /^[1-9][0-9]{6,14}$/.test(digits)?digits:"";}
export function createPage(input,includeBot=false){
 const x=clean(input),t=themes[x.theme],mail=validEmail(x.contact)?x.contact:"";
 const words=translations[x.language],phone=internationalNumber(x.phone),wa=internationalNumber(x.whatsapp);
 const link=(href,label)=>'<a class="cta" href="'+escape(href)+'">'+escape(label)+'</a>';
 const contacts=[mail&&link("mailto:"+mail+(x.action?"?subject="+encodeURIComponent(x.action):""),words[0]),phone&&link("tel:+"+phone,words[1]),phone&&link("sms:+"+phone,"SMS"),wa&&link("https://wa.me/"+wa,words[2])].filter(Boolean).join("");
 const details=(x.location?'<p><strong>'+words[3]+'</strong> · '+escape(x.location)+'</p>':'')+(x.hours?'<p><strong>'+words[4]+'</strong> · '+escape(x.hours)+'</p>':'');
 const blocks=x.blocks.map(b=>'<article><h2>'+escape(b.title)+'</h2><p>'+escape(b.body)+'</p>'+(b.price?'<p class="price">'+escape(b.price)+(x.currency?' '+escape(x.currency):'')+'</p>':'')+'</article>').join("");
 return '<!doctype html><html lang="'+x.language+'" dir="'+(x.language==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="description" content="'+escape(x.description)+'"><title>'+escape(x.name||"My website")+'</title><style>'+
 ':root{color-scheme:dark;--bg:'+t.bg+';--fg:'+t.fg+';--sub:'+t.sub+';--a:'+t.accent+';--card:'+t.card+';font-family:'+t.font+'}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 75% 0%,var(--card) 0%,transparent 55%),var(--bg);color:var(--fg);line-height:1.55}header,main,footer{max-width:1120px;margin:auto;padding:24px clamp(20px,7vw,80px)}header,footer{overflow-wrap:anywhere}header{display:flex;align-items:center;justify-content:space-between;font-weight:800;border-bottom:1px solid var(--card);gap:10px}a{color:var(--a)}.hero{padding:clamp(35px,8vw,95px) 0}.badge{color:var(--a);font-size:.77rem;letter-spacing:.18em;text-transform:uppercase;font-weight:bold}h1{font-size:clamp(2.6rem,7vw,5.8rem);line-height:1.02;letter-spacing:-.055em;overflow-wrap:anywhere;white-space:pre-wrap;margin:12px 0 24px}p{color:var(--sub);white-space:pre-wrap;overflow-wrap:anywhere}.hero p:not(.badge){font-size:clamp(1rem,2.4vw,1.35rem);max-width:65ch}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px}article{padding:clamp(20px,4vw,32px);border:1px solid color-mix(in srgb,var(--a) 18%,transparent);border-radius:16px;background:var(--card);overflow-wrap:anywhere}h2{font-size:1.4rem;margin:0 0 12px}.price{font-weight:bold;color:var(--a);font-size:1.15rem}.contact-links{display:flex;flex-wrap:wrap;gap:8px}.cta{display:inline-block;padding:12px 20px;background:var(--a);color:var(--bg);border-radius:10px;font-weight:bold;text-decoration:none;margin-top:8px}footer{font-size:.86rem;color:var(--sub);border-top:1px solid var(--card);margin-top:24px}</style></head><body><header><span>'+escape(x.name)+'</span>'+''+'</header><main><section class="hero"><p class="badge">'+escape(x.name)+'</p><h1>'+escape(x.tagline)+'</h1><p>'+escape(x.description)+'</p>'+details+'<div class="contact-links">'+contacts+'</div>'+'</section><section class="cards" aria-label="More information">'+blocks+'</section></main><footer>'+(includeBot===true?'<a target="_blank" rel="noopener noreferrer" href="https://fj-studio-commerce.jimyass.workers.dev/bot/">FJ Bot · General help</a> · ':'')+escape(x.name)+(mail?' · <a href="mailto:'+escape(mail)+'">'+escape(mail)+'</a>':'')+'</footer></body></html>';
}
// One stored ZIP entry. Use exactly the same UTF-8 bytes as Download index.html.
export function sitePackage(input,includeBot=false){
 const encoder=new TextEncoder(),name=encoder.encode("index.html"),data=encoder.encode(createPage(input,includeBot));
 let crc=0xffffffff;
 for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 crc=(crc^0xffffffff)>>>0;
 const central=30+name.length+data.length,end=central+46+name.length;
 const zip=new Uint8Array(end+22),v=new DataView(zip.buffer);
 const short=(i,n)=>v.setUint16(i,n,true),word=(i,n)=>v.setUint32(i,n,true);
 word(0,0x04034b50);short(4,20);short(12,33);word(14,crc);
 word(18,data.length);word(22,data.length);short(26,name.length);
 zip.set(name,30);zip.set(data,30+name.length);
 word(central,0x02014b50);short(central+4,20);zip.set(zip.subarray(4,30),central+6);zip.set(name,central+46);
 word(end,0x06054b50);short(end+8,1);short(end+10,1);word(end+12,end-central);word(end+16,central);
 return zip;
}
export function generate(brief,industry="auto"){
 const p=preset.find(r=>r.id===industry)||preset.find(r=>r.match.test(brief));
 const d=defaults();
 return clean({...d,...(p||{}),industry:p?.id||"auto",description:brief?brief.trim():p?.description||d.description});
}
export function quote(n){return clean({pages:n}).pages*750;}
export function publicProject(input){
 const {notes,pages,...publicFields}=clean(input);return publicFields;
}
export function normalizeSlug(raw){const slug=String(raw||"").trim().toLowerCase();return /^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)&&!slug.endsWith("-")?slug:"";}
export function commerceOrigin(configured,actual){
 try{const u=new URL(configured);return u.protocol==="https:"&&u.origin===actual&&!/(^|\.)github\.io\.?$/i.test(u.hostname)?u.origin:"";}catch{return "";}
}
export function publicationReady(status){
 return status?.publicationReady===true&&!status.capacityFull&&typeof status.termsVersion==="string"&&status.termsVersion.length>0&&typeof status.termsText==="string"&&status.termsText.length>0&&(status.firstPageFree===true||(status.firstPageFree===false&&status.additionalPagePrice?.amount===1000&&status.additionalPagePrice?.currency==="USD"&&status.checkoutReady===true));
}
if(typeof document!=="undefined"){
 const $=s=>document.getElementById(s), key="fj.studio.v1";
 let model=defaults(), dragIndex=-1, timer;
 try{const saved=localStorage.getItem(key);if(saved)model=clean(JSON.parse(saved));}catch{}
 const updateStatus=s=>{$("save-status").textContent=s};
 function save(){try{localStorage.setItem(key,JSON.stringify(model));updateStatus("Draft saved locally");}catch{updateStatus("Local save unavailable. Back up your draft.");}}
 function renderPreview(){const page=createPage(model);$("preview").srcdoc=page;
 $("weight").textContent=(new Blob([page]).size/1024).toFixed(1)+" KB · standalone HTML";
 $("contact-check").textContent=[model.phone&&!internationalNumber(model.phone)?"Check the country code for the public phone link.":"",
 model.whatsapp&&!internationalNumber(model.whatsapp)?"Check your WhatsApp number and country code.":"",
 model.contact&&!validEmail(model.contact)?"Enter a valid contact email.":""].filter(Boolean).join(" ");
 $("estimate").textContent=new Intl.NumberFormat("sv-SE").format(quote(model.pages))+" SEK";}
 function update(){save();clearTimeout(timer);timer=setTimeout(renderPreview,100);}
 function sync(){for(const k of ["industry","action","language","theme","name","tagline","description","contact","phone","whatsapp","location","hours","currency","notes","pages"])$(k).value=model[k];renderBlocks();renderPreview();renderThemes();renderIndustries();save();}
 function renderIndustries(){
  const gallery=$("industry-gallery");gallery.replaceChildren();
  for(const opt of $("industry").options){
    const button=document.createElement("button");button.type="button";button.textContent=opt.textContent.split(" / ")[0];button.setAttribute("aria-pressed",String(opt.value===model.industry));button.addEventListener("click",()=>{model.industry=opt.value;$("industry").value=opt.value;renderIndustries();save();});gallery.append(button);
  }
 }
 function renderThemes(){
 const gallery=$("theme-gallery");gallery.replaceChildren();
 for(const [key,theme] of Object.entries(themes)){
 const btn=document.createElement("button");btn.type="button";btn.className="theme-card";btn.setAttribute("aria-pressed",String(key===model.theme));
 const sw=document.createElement("span");sw.className="theme-swatch";sw.style.setProperty("--swatch-bg",theme.bg);sw.style.setProperty("--swatch-accent",theme.accent);
 const title=document.createElement("span");title.textContent=key[0].toUpperCase()+key.slice(1);btn.append(sw,title);btn.addEventListener("click",()=>{model.theme=key;$("theme").value=key;renderThemes();update();});gallery.append(btn);
 }
 }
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
  for(const [k,label,tag,max] of [["title","Section heading","input",100],["body","Section text","textarea",1500],["price","Display price (optional)","input",40]]){
   const el=document.createElement(tag),l=document.createElement("label");el.id="block-"+i+"-"+k;l.htmlFor=el.id;l.textContent=label;el.maxLength=max;el.value=b[k];if(tag==="textarea")el.rows=3;el.addEventListener("input",()=>{b[k]=el.value;update()});box.append(l,el);
  }
  parent.append(box);
 });
 $("add-block").disabled=model.blocks.length>=40;
 }
 for(const k of ["industry","action","language","theme","name","tagline","description","contact","phone","whatsapp","location","hours","currency","notes","pages"])$(k).addEventListener("input",()=>{model[k]=k==="pages"?clean({pages:$(k).value}).pages:$(k).value;if(k==="theme")renderThemes();if(k==="industry")renderIndustries();update();});
 $("pages").addEventListener("change",()=>{$("pages").value=model.pages});
 $("generate").addEventListener("click",async()=>{if(JSON.stringify({...model,industry:"auto"})!==JSON.stringify(defaults())&&!await askConfirm("Replace the name, headline and sections? Your contact details and private notes will be kept."))return;model={...generate($("prompt").value,$("industry").value),notes:model.notes,pages:model.pages,language:model.language,phone:model.phone,whatsapp:model.whatsapp,location:model.location,hours:model.hours,currency:model.currency,action:model.action,contact:model.contact};sync();});
 $("reset").addEventListener("click",async()=>{if(await askConfirm("Clear this local project and start again?")){model=defaults();$("prompt").value="";sync();}});
 $("add-block").addEventListener("click",()=>{if(model.blocks.length<40){model.blocks.push({title:"New section",body:""});renderBlocks();update();$("blocks").lastElementChild.querySelector("input").focus();}});
 function device(mobile){$("preview").parentElement.classList.toggle("mobile",mobile);$("mobile").setAttribute("aria-pressed",String(mobile));$("desktop").setAttribute("aria-pressed",String(!mobile));}
 $("mobile").addEventListener("click",()=>device(true));$("desktop").addEventListener("click",()=>device(false));
 function download(filename,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 $("site-package").onclick=()=>download("fj-website.zip",sitePackage(model,$("export-link").checked),"application/zip");
 for(const id of ["export","export2"])$(id).addEventListener("click",()=>download("index.html",createPage(model,$("export-link").checked),"text/html;charset=utf-8"));
 $("download-project").addEventListener("click",()=>download("fj-project.json",JSON.stringify(model,null,2),"application/json"));
 $("restore-project").addEventListener("click",()=>$("import-project").click());
 $("import-project").addEventListener("change",async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>300000)throw Error();const x=JSON.parse(await file.text());if(x.version!==1||!Array.isArray(x.blocks))throw Error();if(!await askConfirm("Replace this draft with the selected backup, including notes?"))return;model=clean(x);sync();}catch{await informPanel("Could not restore a valid FJ project file.")}finally{e.target.value="";}});
 $("publish-brief").addEventListener("click",()=>download("fj-publishing-request.txt","Project: "+model.name+"\nIndustry: "+model.industry+"\nOne eligible page free with no scheduled expiry or renewal. Additional pages: $10/year each, automatically renewing until cancelled.\nThis is a local planning document, not an order or payment.\nAttach your exported website when contacting a hosting provider.","text/plain;charset=utf-8"));
 $("brief").addEventListener("click",()=>download("fj-project-brief.txt","Project: "+model.name+"\nHeadline: "+model.tagline+"\nDescription: "+model.description+"\nAdditional pages: "+model.pages+"\nIndicative design estimate: "+quote(model.pages)+" SEK\nNo service has been ordered. Hosting, payment and project scope require separate agreement.","text/plain;charset=utf-8"));
 let publishState=null,publishUser=null,publishBusy=false,publishConfirming=false,authPromise=null;
 const assistantSlug=()=>normalizeSlug($("bot-target").value);
 function botSettings(slugs=[]){
  $("bot-target").replaceChildren();
  for(const slug of slugs.filter(s=>s&&normalizeSlug(s)===s))$("bot-target").add(new Option(slug,slug));
  $("bot-existing").hidden=!assistantSlug();
  $("assistant-options").hidden=!assistantSlug()&&publishState?.firstPageFree!==true;
 }
 $("update-bot").onclick=async()=>{
  const account=publishUser,slug=assistantSlug(),botName=$("bot-name").value.trim();
  if(!account||!slug||publishBusy||publishConfirming)return;
  if(!await askConfirm((botName?"Set assistant to "+botName:"Remove assistant")+" on "+slug+"?","Update"))return;
  if(account!==publishUser||publishBusy||publishConfirming)return;
  $("update-bot").disabled=true;
  try{
   const result=await request("/studio/publish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation:"assistant",confirm:true,slug,botName})});
   if(account===publishUser)renderPublish(result.status==="updated"?"Assistant updated.":"No change.");
  }catch(e){if(account===publishUser)renderPublish(e.message)}
  finally{$("update-bot").disabled=false}
 };
 const commercial=commerceOrigin(document.querySelector('meta[name="fj-commerce-origin"]')?.content,location.origin);
 function renderPublish(message){
   const ready=!!publishUser&&publicationReady(publishState)&&!!normalizeSlug($("publish-slug").value)&&$("accept-terms").checked&&(publishState.firstPageFree===true||($("accept-recurring").checked&&$("accept-territory").checked))&&!publishBusy&&!publishConfirming;
   $("publish").disabled=!ready;
   $("publish").textContent=publishState?.firstPageFree===false&&publishState?.checkoutReady?"Continue · $10/year":"Publish";
   $("extra-plan").hidden=!!publishState?.ownerPublishing;
   $("free-summary").textContent=publishState?.ownerPublishing?"Owner pages are free within capacity.":"One eligible page free. No scheduled expiry or renewal. Capacity and hosting rules apply.";
   $("publish-terms").textContent=publishState?.termsText||"";
   $("accept-terms-label").hidden=!publicationReady(publishState)||!publishUser;
   $("paid-consent").hidden=!publicationReady(publishState)||publishState?.firstPageFree!==false||!publishUser;
   $("signin").hidden=!!publishUser||!commercial||publishState?.publicationReady!==true;
   if(message)$("publish-status").textContent=message;
 }
 async function request(path,options={}){
   const headers={Accept:"application/json",...(options.headers||{})};
   const user=publishUser;
   if(user)headers.Authorization="Bearer "+await user.getIdToken();
   if(user!==publishUser)throw Error("Sign-in changed. Check availability again.");
   const response=await fetch(commercial+path,{...options,headers,cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(12000)});
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(typeof body.error==="string"?body.error:"Publishing service unavailable ("+response.status+").");
   if(user!==publishUser)throw Error("Sign-in changed; check availability again.");
   return body;
 }
 async function connectAuth(){
   if(!authPromise)authPromise=(async()=>{
    const [app,auth,cfg]=await Promise.all([import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),import("../firebase-config.js")]);
    const instance=app.getApps().length?app.getApp():app.initializeApp(cfg.firebaseConfig);
    const a=auth.getAuth(instance);
    await new Promise((resolve,reject)=>{let initial=true;auth.onAuthStateChanged(a,user=>{publishUser=user;if(!initial){publishState=null;$("bot-name").value="";botSettings();}lastRequest=null;$("published-link").hidden=true;$("copy-published").hidden=true;$("checkout-link").hidden=true;$("accept-terms").checked=false;$("accept-recurring").checked=false;$("accept-territory").checked=false;if(initial){initial=false;resolve();}else refreshPublish();},reject);});
   })();
   return authPromise;
 }
 async function refreshPublish(){
   if(publishBusy||publishConfirming)return;
   publishState=null;$("published-link").hidden=true;$("copy-published").hidden=true;$("checkout-link").hidden=true;
   $("accept-terms").checked=false;$("accept-recurring").checked=false;$("accept-territory").checked=false;
   botSettings();renderPublish("Checking availability...");
   if(!commercial){renderPublish("Publishing is unavailable on this host. You can still download your website for free.");return;}
   try{
    publishState=await request("/studio/status");
    if(publishState.publicationReady!==true){renderPublish(publishState.reason||"Verified publication capacity is not available.");return;}
    await connectAuth();
    if(!publishUser){renderPublish("Sign in to publish.");return;}
    publishState=await request("/studio/status");
    if(publishUser.emailVerified===false){renderPublish("Verify your FJ email before publishing.");return;}
    botSettings(publishState.assistantPages||[]);
    if(publishState.freePageURL){
     const link=new URL(publishState.freePageURL);
     if(link.origin===publishState.publicationOrigin&&link.protocol==="https:"&&/^\/s\/[a-z0-9][a-z0-9-]{1,39}$/.test(link.pathname)){
      $("published-link").href=link.href;$("published-link").textContent="Open your free page";$("published-link").hidden=false;$("copy-published").hidden=false;
     }
    }
    if(publishState.capacityFull){$("independent").open=true;renderPublish("FJ hosting is full. Try the free guide below.");return;}
    if(!publicationReady(publishState)){renderPublish(publishState.reason||"Publishing or additional-page checkout is not yet verified.");return;}
    if(publishState.firstPageFree&&!$("publish-slug").value)$("publish-slug").value="site-"+crypto.randomUUID().slice(0,8);
    renderPublish(publishState.firstPageFree?"Publish free with FJ. Edit your address below.":"Extra page · $10/year until cancelled.");
   }catch(e){publishState=null;renderPublish("Publishing unavailable. "+e.message);}
 }
 let lastRequest=null;
 async function publishPage(){
   if($("publish").disabled||publishBusy||publishConfirming)return;
   const makePayload=()=>({slug:normalizeSlug($("publish-slug").value),project:{...publicProject(model),...(publishState?.firstPageFree&&$("bot-name").value.trim()?{botName:$("bot-name").value.trim()}:{})},pageCount:1,acceptedTermsVersion:publishState?.termsVersion,territoryConfirmed:$("accept-territory").checked,recurringConfirmed:$("accept-recurring").checked});
   const userAtConfirm=publishUser,stateAtConfirm=publishState, fingerprint=JSON.stringify(makePayload());
   publishConfirming=true;renderPublish();let agreed=false;
   try{agreed=await askConfirm(publishState.firstPageFree?"Publish this page publicly?":"Continue to $10/year secure checkout? Renews until cancelled.",publishState.firstPageFree?"Publish":"Continue to checkout")}finally{publishConfirming=false;renderPublish()}
   if(!agreed)return;
   if(publishUser!==userAtConfirm||publishState!==stateAtConfirm||JSON.stringify(makePayload())!==fingerprint||$("publish").disabled){renderPublish("Your page or account changed. Review before publishing again.");return;}

   if(lastRequest?.fingerprint!==fingerprint)lastRequest={fingerprint,key:crypto.randomUUID()};
   publishBusy=true;$("published-link").hidden=true;$("copy-published").hidden=true;$("checkout-link").hidden=true;renderPublish("Publishing...");
   try{
    const result=await request("/studio/publish",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":lastRequest.key},body:fingerprint});
    if(result.status==="published"){
     const url=new URL(result.url);if(url.protocol!=="https:"||!publishState.publicationOrigin||url.origin!==publishState.publicationOrigin)throw Error("Published address could not be verified against the hosting service.");
     $("published-link").textContent="Open published website";$("published-link").href=url.href;$("published-link").hidden=false;$("copy-published").hidden=false;
     $("accept-terms").checked=false;
     if(publishState.firstPageFree)botSettings([...new Set([normalizeSlug($("publish-slug").value),...(publishState.assistantPages||[])])]);
     renderPublish("Published. Your link is ready.");
    }else if(result.status==="checkout_required"){
     const url=new URL(result.checkoutUrl);if(url.protocol!=="https:"||url.origin!=="https://checkout.stripe.com"||url.username||url.password)throw Error("Checkout destination was not recognized.");
     $("checkout-link").href=url.href;$("checkout-link").hidden=false;renderPublish("Checkout is ready. Review payment details before confirming; the page is not published yet.");
    }else renderPublish(typeof result.reason==="string"?result.reason:"Publication is pending, not yet verified.");
   }catch(e){if(/capacity/i.test(e.message))$("independent").open=true;renderPublish(e.message+" Your draft remains saved locally.");}
   finally{publishBusy=false;renderPublish();}
 }
 $("publish-refresh").addEventListener("click",refreshPublish);
 $("publish-slug").addEventListener("input",()=>renderPublish());
 $("accept-terms").addEventListener("change",()=>renderPublish());
 $("accept-recurring").addEventListener("change",()=>renderPublish());$("accept-territory").addEventListener("change",()=>renderPublish());
 function showStep(step,scroll=true){
  if(!['style','details','content','preview','publish'].includes(step))return;
  document.body.dataset.step=step;for(const tab of document.querySelectorAll('.steps [data-step]'))tab.setAttribute('aria-pressed',String(tab.dataset.step===step));
  for(const section of document.querySelectorAll('.editor-step'))section.hidden=section.id!=='step-'+step;
  if(scroll)document.querySelector('.steps').scrollIntoView({block:'start',behavior:'smooth'});
 }
 for(const tab of document.querySelectorAll('.steps [data-step]'))tab.addEventListener('click',()=>showStep(tab.dataset.step));
 $("publish").addEventListener("click",publishPage);$("publish-top").addEventListener("click",()=>showStep('publish'));const requestedStep=new URLSearchParams(location.search).get('step');showStep(['style','details','content','preview','publish'].includes(requestedStep)?requestedStep:'style',false);
 $("copy-published").addEventListener('click',async()=>{if($("published-link").hidden)return;try{await navigator.clipboard.writeText($("published-link").href);renderPublish('Public URL copied.')}catch{renderPublish('Copy the verified public URL using the link.')}});
 sync();refreshPublish();
}
