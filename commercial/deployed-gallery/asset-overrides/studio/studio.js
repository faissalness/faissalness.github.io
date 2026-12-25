import {UTILITY_KEYS,cleanUtilities,cleanCalendarEvent,eventDraft,calendarStamp} from "./site-utilities.mjs";
import {askConfirm,askReason,informPanel} from '../inline-dialog.mjs';
import {localMedia,compressMedia} from './studio-media.mjs';
import {themes,translations,internationalNumber,validEmail,render as renderHosted,renderExport} from "./hosted-view.mjs";
export {internationalNumber};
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
const defaults=()=>({version:1,industry:"auto",action:"",language:"en",theme:"orbit",name:"Your brand",tagline:"A new idea starts here.",description:"Write a short introduction to your business, project or personal page.",contact:"",phone:"",whatsapp:"",location:"",hours:"",currency:"",photo:"",logo:"",notes:"",pages:0,blocks:[item("About","Share your story and what makes your work different."),item("What we do","Describe your services, interests or current project.")]});
const limit=(v,n)=>typeof v==="string"?v.slice(0,n):"";
export function clean(raw){
 const x=raw&&typeof raw==="object"?raw:{};
 const d=defaults(),utilities=cleanUtilities(x.utilities),calendar=eventDraft(x.calendarEvent);
 return {version:1,...(Object.keys(utilities).length?{utilities}:{}),...(calendar?{calendarEvent:calendar}:{}),action:["Request a booking","Ask about an order","Request a quote","RSVP"].includes(x.action)?x.action:"",industry:preset.some(p=>p.id===x.industry)?x.industry:"auto",language:Object.hasOwn(translations,x.language)?x.language:"en",phone:limit(x.phone,32),whatsapp:limit(x.whatsapp,32),location:limit(x.location,160),hours:limit(x.hours,160),currency:limit(x.currency,12),theme:Object.hasOwn(themes,x.theme)?x.theme:d.theme,name:limit(x.name,80),tagline:limit(x.tagline,160),description:limit(x.description,500),contact:limit(x.contact,254),photo:localMedia(x.photo,"photo"),logo:localMedia(x.logo,"logo"),notes:limit(x.notes,5000),pages:Math.min(1000,Math.max(0,Number.isFinite(Number(x.pages))?Math.floor(Number(x.pages)):0)),blocks:Array.isArray(x.blocks)?x.blocks.slice(0,40).map(b=>({title:limit(b?.title,100),body:limit(b?.body,1500),price:limit(b?.price,40)})):d.blocks};
}
export function createPage(input,includeBot=false){
 return renderExport(clean(input),includeBot);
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
 const {notes,pages,photo,logo,calendarEvent,...publicFields}=clean(input);const event=cleanCalendarEvent(calendarEvent);return {...publicFields,...(event?{calendarEvent:event}:{}),...(photo?{photo}:{}),...(logo?{logo}:{})};
}
export function normalizeSlug(raw){const slug=String(raw||"").trim().toLowerCase();return /^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)&&!slug.endsWith("-")?slug:"";}
export function commerceOrigin(configured,actual){
 try{const u=new URL(configured);return u.protocol==="https:"&&u.origin===actual&&!/(^|\.)github\.io\.?$/i.test(u.hostname)?u.origin:"";}catch{return "";}
}
export function publicationReady(status){
 return status?.publicationReady===true&&!status.capacityFull&&typeof status.termsVersion==="string"&&status.termsVersion.length>0&&typeof status.termsText==="string"&&status.termsText.length>0&&(status.firstPageFree===true||(status.firstPageFree===false&&status.additionalPagePrice?.amount===1000&&status.additionalPagePrice?.currency==="USD"&&status.checkoutReady===true));
}
// Replace only the last template's unmodified samples. A custom block list is one unit.
export function chooseTemplate(draft,id){
 const before=generate("",draft.industry),sample=generate("",id);
 const result={...draft,industry:sample.industry};
 for(const key of ["name","tagline","description","blocks","theme"]){
  if(JSON.stringify(draft[key])===JSON.stringify(before[key]))result[key]=sample[key];
 }
 return result;
}
// Local draft IDs are deliberately opaque, never public site IDs or account credentials.
const DRAFT_BASE="fj.studio.v1",DRAFT_PREFIX=DRAFT_BASE+".draft.",PREF_PREFIX=DRAFT_BASE+".prefs.",EDIT_PREFIX=DRAFT_BASE+".edit.";
const DRAFT_HOSTS=["fj","drop","pages","boom","github","netlify","firebase","neocities","gitlab"];
export const validDraftId=id=>typeof id==="string"&&/^[a-f0-9]{32}$/.test(id);
export function draftStorageKey(id=""){return validDraftId(id)?DRAFT_PREFIX+id:DRAFT_BASE}
export function draftUrl(id="",step="style",host="fj",websites=false){
 const query=new URLSearchParams();
 if(step!=="style"&&["details","content","preview","publish"].includes(step))query.set("step",step);
 if(DRAFT_HOSTS.includes(host)&&(step==="publish"||host!=="fj"))query.set("host",host);
 if(validDraftId(id))query.set("draft",id);
 if(websites&&step==="publish")query.set("sites","1");
 const text=query.toString();return "/studio/"+(text?"?"+text:"");
}
function draftRecord(raw){try{const value=JSON.parse(raw);return value&&value.version===1&&Array.isArray(value.blocks)?value:null}catch{return null}}
if(typeof document!=="undefined"){
 const $=s=>document.getElementById(s),params=new URLSearchParams(location.search);
 let draftId="",badDraft=false,readFailed=false,rawAtLoad=null;
 const requestedDraft=params.get("draft");
 if(requestedDraft!==null){
  try{if(validDraftId(requestedDraft)&&draftRecord(localStorage.getItem(draftStorageKey(requestedDraft))))draftId=requestedDraft;else badDraft=true;}catch{badDraft=true;readFailed=true}
 }
 const key=draftStorageKey(draftId),prefsKey=PREF_PREFIX+(draftId||"default"),editKey=EDIT_PREFIX+draftId;
 function validEditMeta(value){return value&&typeof value.uid==="string"&&value.uid.length<=128&&value.uid.length>0&&normalizeSlug(value.slug)===value.slug&&/^[a-f0-9]{64}$/.test(value.projectRevision||"")&&Number.isSafeInteger(value.visibilityRevision)&&value.visibilityRevision>=0&&["public","hidden"].includes(value.visibility)&&typeof value.assistantEnabled==="boolean"}
 let editMeta=null,editRaw=null,editBroken=false,editReady=false,editReadGeneration=0,editPending=false,editStale=false;
 try{if(draftId){editRaw=localStorage.getItem(editKey);if(editRaw!==null){const value=JSON.parse(editRaw);if(validEditMeta(value))editMeta=value;else editBroken=true;}}}catch{editBroken=true}
 const editMode=()=>!!editMeta||editBroken;

 if(badDraft)try{const u=new URL(location.href);u.searchParams.delete("draft");history.replaceState(null,"",u.pathname+u.search+u.hash)}catch{}

 let model=defaults(), dragIndex=-1, timer;
 const mediaRun={photo:0,logo:0},mediaPending=new Set();
 try{rawAtLoad=localStorage.getItem(key);if(rawAtLoad!==null){const value=draftRecord(rawAtLoad);if(value)model=clean(value);else readFailed=true;}}catch{readFailed=true}
 let savedFingerprint=JSON.stringify(model);
 const updateStatus=s=>{$("save-status").textContent=s};
 const draftNotice=s=>{$("draft-status").textContent=s};
 function draftOptions(){
  const select=$("draft-select"),entries=[{id:"",title:"Original draft"}];
  try{
   const original=draftRecord(localStorage.getItem(DRAFT_BASE));
   if(original?.name&&original.name!=="Your brand")entries[0].title=original.name.slice(0,80)+" (original)";
   for(let i=0;i<localStorage.length;i++){
    const storageKey=localStorage.key(i);if(typeof storageKey!=="string"||!storageKey.startsWith(DRAFT_PREFIX))continue;
    const id=storageKey.slice(DRAFT_PREFIX.length);if(!validDraftId(id))continue;
    const value=draftRecord(localStorage.getItem(storageKey));if(!value)continue;
    const title=typeof value.name==="string"&&value.name.trim()&&value.name!=="Your brand"?value.name.slice(0,80):"Untitled draft";
    entries.push({id,title:localStorage.getItem(EDIT_PREFIX+id)?title+" (website edit)":title});
   }
  }catch{}
  const original=entries.shift(),sorted=entries.sort((a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
  const counts=new Map();
  select.replaceChildren(...[original,...sorted].map(entry=>{const n=(counts.get(entry.title)||0)+1;counts.set(entry.title,n);return new Option(entry.title+(n>1?" ("+n+")":""),entry.id)}));
  select.value=draftId;
 }
 function save(){
  const json=JSON.stringify(model);
  if(json===savedFingerprint){return true}
  try{
   if(readFailed||localStorage.getItem(key)!==rawAtLoad){updateStatus("Draft not saved");draftNotice("This draft changed in another tab or could not be opened. Back up this draft before reloading.");return false;}
   localStorage.setItem(key,json);rawAtLoad=json;savedFingerprint=json;
   updateStatus("Draft saved");draftOptions();return true;
  }catch{updateStatus("Draft not saved");draftNotice("Storage is full or unavailable. Keep this tab open or back up your draft.");return false;}
 }
 // Preferences exclude provider credentials, tickets, claim links, and private text.
 let prefs={};
 try{const p=JSON.parse(localStorage.getItem(prefsKey));if(p&&typeof p==="object"){
  if(DRAFT_HOSTS.includes(p.host))prefs.host=p.host;
  if(typeof p.botName==="string")prefs.botName=p.botName.slice(0,32);
  if(p.slugs&&typeof p.slugs==="object")prefs.slugs=Object.fromEntries(DRAFT_HOSTS.filter(h=>normalizeSlug(p.slugs[h])).map(h=>[h,normalizeSlug(p.slugs[h])]));
 }}catch{}
 const currentHost=()=>selectedHost==="more"?$("other-host").value:selectedHost;
 function savePrefs(){
  const host=currentHost();if(!DRAFT_HOSTS.includes(host))return;
  const slugInput={fj:"publish-slug",drop:"drop-slug",boom:"boom-slug",pages:"oauth-slug",github:"oauth-slug",netlify:"oauth-slug"}[host];
  const slug=slugInput?normalizeSlug($(slugInput).value):"";
  const slugs={...(prefs.slugs||{})};if(slugInput){if(slug)slugs[host]=slug;else delete slugs[host];}
  prefs={host,botName:$("bot-name").value.slice(0,32),slugs};
  try{localStorage.setItem(prefsKey,JSON.stringify(prefs))}catch{/* Draft content still saves independently. */}
 }
 function switchBlocked(){
  return verificationBusy||siteBusy||publishBusy||publishConfirming||externalBusy||mediaPending.size||dropWorker||selectedHost==="drop"&&$("drop-publish").disabled&&!verificationRecords.has("drop")||oauthChannel||oauthPopup&&!oauthPopup.closed;
 }
 function canLeave(){
  if(switchBlocked()){draftNotice("Finish or cancel the current publishing step first.");$("draft-select").value=draftId;return false}
  if(!save()){$("draft-select").value=draftId;return false}
  savePrefs();return true;
 }
 function newDraft(host){
  if(!canLeave())return;
  try{
   let id;
   for(let i=0;i<5;i++){const candidate=crypto.randomUUID().replaceAll("-","");if(validDraftId(candidate)&&localStorage.getItem(draftStorageKey(candidate))===null){id=candidate;break}}
   if(!id)throw Error();
   localStorage.setItem(draftStorageKey(id),JSON.stringify(defaults()));
   if(DRAFT_HOSTS.includes(host))localStorage.setItem(PREF_PREFIX+id,JSON.stringify({host}));
   location.assign(draftUrl(id));
  }catch{draftNotice("Could not create a new draft. Your current draft is safe.");}
 }
 function switchDraft(){
  const target=$("draft-select").value;if(target===draftId)return;
  try{if(target&&(!validDraftId(target)||!draftRecord(localStorage.getItem(draftStorageKey(target))))){draftOptions();draftNotice("That draft is not available in this browser.");return}}catch{draftNotice("Draft storage is unavailable.");$("draft-select").value=draftId;return}
  if(canLeave())location.assign(draftUrl(target));
 }
 $("new-draft").onclick=()=>newDraft();$("build-extra").onclick=()=>newDraft("fj");$("create-next-page").onclick=()=>newDraft("fj");$("draft-select").onchange=switchDraft;
 window.addEventListener("storage",event=>{if(editMode()&&event.storageArea===localStorage&&(event.key===editKey||event.key===null)&&event.newValue!==editRaw){editReady=false;editStale=true;draftNotice("This edit draft changed in another tab. Open the latest website version.");renderPublish()}if(event.storageArea===localStorage&&(event.key===key||event.key===null||event.key?.startsWith(DRAFT_PREFIX)||event.key===DRAFT_BASE)){draftOptions();if((event.key===key||event.key===null)&&event.newValue!==rawAtLoad)draftNotice("This draft changed in another tab. Reload before editing.");}});
 draftOptions();
 if(readFailed)draftNotice("Draft storage could not be read. You can try creating a new draft.");
 else if(badDraft)draftNotice("That draft is not available in this browser. Original draft opened.");

 let hosted=true;
 const hostedProject=()=>{const name=$("bot-name").value.trim();return {...publicProject(model),...(editMode()?name?{botName:name}:{}:{botName:name||"Site Assistant"})}};
 const withinPageBudget=project=>new TextEncoder().encode(JSON.stringify(project)).length<=65536;
 const pageTooLarge="Your page is too large. Remove an image or shorten some text.";

 function renderPreview(){
 const choice=exportChoice();
 const previewProject=hostedProject();if(editMeta?.assistantEnabled===false&&!previewProject.botName)previewProject.botChangedAt=1;
 const page=hosted?renderHosted(previewProject,normalizeSlug($("publish-slug").value)):createPage(model,choice);
 if($("preview").srcdoc!==page)$("preview").srcdoc=page;
 $("preview").title=hosted?"FJ page preview":"Other host preview";
 $("preview-note").hidden=!hosted||!internationalNumber(model.whatsapp);
 $("weight").textContent="Live preview";
 $("contact-check").textContent=[model.phone&&!internationalNumber(model.phone)?"Check the country code for the public phone link.":"",
 model.whatsapp&&!internationalNumber(model.whatsapp)?"Check your WhatsApp number and country code.":"",
 model.contact&&!validEmail(model.contact)?"Enter a valid contact email.":""].filter(Boolean).join(" ");
 $("estimate").textContent=new Intl.NumberFormat("sv-SE").format(quote(model.pages))+" SEK";}
 function update(){pendingFingerprint=null;forgetTemplate();save();clearTimeout(timer);timer=setTimeout(()=>{renderPreview();renderPublish()},100);}
 function sync(){for(const k of ["industry","action","language","theme","name","tagline","description","contact","phone","whatsapp","location","hours","currency","notes","pages"])$(k).value=model[k];for(const k of UTILITY_KEYS){const control=$("utility-"+k);if(control)control.checked=model.utilities?.[k]===true;}syncCalendar();renderBlocks();renderMedia();renderPreview();renderThemes();save();}
 const calendarIds={title:"calendar-title",date:"calendar-date",time:"calendar-time",timeZone:"calendar-zone",minutes:"calendar-minutes"};
 function syncCalendar(){
  const e=model.calendarEvent; $("calendar-enabled").checked=!!e;$("calendar-fields").hidden=!e;$("calendar-all-day").checked=e?.allDay===true;$("calendar-timed").hidden=e?.allDay===true;
  for(const [k,id] of Object.entries(calendarIds))$(id).value=e?.[k]??(k==="minutes"?60:"");
  calendarStatus();
 }
 function calendarStatus(){ $("calendar-status").textContent=model.calendarEvent?(cleanCalendarEvent(model.calendarEvent)?"Ready to publish.":"Complete event details to include it; choose an unambiguous date/time and time zone."):""; }
 function readCalendar(){
  if(!$("calendar-enabled").checked){delete model.calendarEvent;syncCalendar();update();return}
  model.calendarEvent={title:$("calendar-title").value,date:$("calendar-date").value,allDay:$("calendar-all-day").checked,time:$("calendar-time").value,timeZone:$("calendar-zone").value.trim(),minutes:Number($("calendar-minutes").value||60),stamp:calendarStamp()};
  $("calendar-timed").hidden=model.calendarEvent.allDay;calendarStatus();update();
 }
 $("calendar-enabled").addEventListener("change",()=>{if($("calendar-enabled").checked&&!model.calendarEvent){$("calendar-zone").value=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";$("calendar-minutes").value="60";$("calendar-fields").hidden=false;}readCalendar();});
 for(const id of Object.values(calendarIds))$(id).addEventListener("input",readCalendar);
 $("calendar-all-day").addEventListener("change",readCalendar);
 function renderMedia(){
  for(const kind of ["photo","logo"]){
   const image=model[kind],thumb=$(kind+"-thumb"),button=$(kind+"-select"),busy=mediaPending.has(kind);
   if(image){if(thumb.getAttribute("src")!==image)thumb.src=image;}else thumb.removeAttribute("src");
   thumb.hidden=!image;button.querySelector(".media-empty").hidden=!!image;
   $(kind+"-action").textContent=busy?"Preparing…":(image?"Replace ":"Add ")+kind;
   button.setAttribute("aria-label",(image?"Replace ":"Add ")+"website "+kind);
   button.disabled=busy;$(kind+"-remove").hidden=!image;$(kind+"-remove").disabled=busy;
  }
  const busy=mediaPending.size>0;
  $("publish-top").disabled=busy;
  document.querySelectorAll('[data-step="publish"],#preview-publish').forEach(button=>button.disabled=busy);
 }
 function invalidateMedia(){for(const kind of ["photo","logo"]){mediaRun[kind]++;$(kind+"-status").textContent=""}mediaPending.clear()}
 async function addMedia(kind,file){
  if(!file||mediaPending.has(kind))return;if(publishBusy||externalBusy){$(kind+"-status").textContent="Wait for publishing to finish.";return;}
  const run=++mediaRun[kind];mediaPending.add(kind);$(kind+"-status").textContent="Preparing image…";renderMedia();
  try{const value=await compressMedia(file,kind);if(run!==mediaRun[kind])return;if(!withinPageBudget({...publicProject({...model,[kind]:value}),botName:$("bot-name").value.trim()||"Site Assistant"}))throw Error(pageTooLarge);model[kind]=value;update();renderPreview();$(kind+"-status").textContent="";}catch(error){if(run===mediaRun[kind])$(kind+"-status").textContent=error.message||"Try another image."}
  finally{if(run===mediaRun[kind]){mediaPending.delete(kind);renderMedia();renderPublish()}}
 }
 for(const kind of ["photo","logo"]){
  const button=$(kind+"-select"),input=$(kind+"-file"),slot=button.closest(".media-slot");
  button.onclick=()=>input.click();
  input.onchange=()=>{const file=input.files[0];input.value="";if(file)addMedia(kind,file)};
  $(kind+"-remove").onclick=()=>{if(mediaPending.has(kind)||publishBusy||externalBusy)return;mediaRun[kind]++;model[kind]="";$(kind+"-status").textContent="Removed.";renderMedia();update();renderPreview();button.focus()};
  slot.addEventListener("dragover",event=>{if(Array.from(event.dataTransfer?.types||[]).includes("Files")){event.preventDefault();slot.classList.add("drag-over")}});
  slot.addEventListener("dragleave",()=>slot.classList.remove("drag-over"));
  slot.addEventListener("drop",event=>{event.preventDefault();slot.classList.remove("drag-over");const files=event.dataTransfer?.files;if(files?.length===1)addMedia(kind,files[0]);else $(kind+"-status").textContent="Choose one image at a time."});
 }
 let previousTemplate=null;
 function forgetTemplate(){
  previousTemplate=null;$("undo-template").hidden=true;$("style-note").textContent="";
 }
 $("industry").onchange=()=>{
  previousTemplate=model;model=chooseTemplate(model,$("industry").value);sync();
  $("style-note").textContent="Custom edits kept.";
  $("undo-template").hidden=false;
 };
 $("undo-template").onclick=()=>{
  if(previousTemplate){model=previousTemplate;forgetTemplate();sync();}
 };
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
 for(const k of ["action","language","theme","name","tagline","description","contact","phone","whatsapp","location","hours","currency","notes","pages"])$(k).addEventListener("input",()=>{model[k]=k==="pages"?clean({pages:$(k).value}).pages:$(k).value;if(k==="theme")renderThemes();update();});
 for(const k of UTILITY_KEYS){const control=$("utility-"+k);control?.addEventListener("change",()=>{const settings=cleanUtilities({...model.utilities,[k]:control.checked});if(Object.keys(settings).length)model.utilities=settings;else delete model.utilities;update();});}
 $("pages").addEventListener("change",()=>{$("pages").value=model.pages});
 $("reset").addEventListener("click",async()=>{if(await askConfirm("Clear this local project and start again?")){invalidateMedia();forgetTemplate();model=defaults();sync();}});
 $("add-block").addEventListener("click",()=>{if(model.blocks.length<40){model.blocks.push({title:"New section",body:""});renderBlocks();update();$("blocks").lastElementChild.querySelector("input").focus();}});
 function device(mobile){$("preview").parentElement.classList.toggle("mobile",mobile);$("mobile").setAttribute("aria-pressed",String(mobile));$("desktop").setAttribute("aria-pressed",String(!mobile));}
 function chooseView(value){
  hosted=value;
  $("hosted-view").setAttribute("aria-pressed",String(value));
  $("export-view").setAttribute("aria-pressed",String(!value));
  renderPreview();
 }
 $("hosted-view").onclick=()=>chooseView(true);
 $("export-view").onclick=()=>chooseView(false);
 $("review-hosted").onclick=()=>{
  chooseView(true);
  if(document.querySelector(".mobile-preview").getClientRects().length)showStep("preview");
  $("hosted-view").focus();
 };
 $("bot-name").oninput=()=>{pendingFingerprint=null;$("external-bot-name").value=$("bot-name").value;savePrefs();renderPreview()};$("external-bot-name").oninput=()=>{$("bot-name").value=$("external-bot-name").value;savePrefs();renderPreview()};
 $("mobile").addEventListener("click",()=>device(true));$("desktop").addEventListener("click",()=>device(false));
 function download(filename,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 $("site-package").onclick=()=>download("fj-website.zip",sitePackage(model,exportChoice()),"application/zip");
 for(const id of ["export","export2"])$(id).addEventListener("click",()=>download("index.html",createPage(model,exportChoice()),"text/html;charset=utf-8"));
 $("download-project").addEventListener("click",()=>download("fj-project.json",JSON.stringify(model,null,2),"application/json"));
 $("restore-project").addEventListener("click",()=>$("import-project").click());
 $("import-project").addEventListener("change",async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>300000)throw Error();const x=JSON.parse(await file.text());if(x.version!==1||!Array.isArray(x.blocks))throw Error();if(!await askConfirm("Replace this draft with the selected backup, including notes?"))return;invalidateMedia();forgetTemplate();model=clean(x);sync();}catch{await informPanel("Could not restore a valid FJ project file.")}finally{e.target.value="";}});
 $("publish-brief").addEventListener("click",()=>download("fj-publishing-request.txt","Project: "+model.name+"\nIndustry: "+model.industry+"\nFirst eligible page free. No scheduled expiry or renewal. Additional pages: $10/year each, automatically renewing until cancelled.\nThis is a local planning document, not an order or payment.\nAttach your exported website when contacting a hosting provider.","text/plain;charset=utf-8"));
 $("brief").addEventListener("click",()=>download("fj-project-brief.txt","Project: "+model.name+"\nHeadline: "+model.tagline+"\nDescription: "+model.description+"\nAdditional pages: "+model.pages+"\nIndicative design estimate: "+quote(model.pages)+" SEK\nNo service has been ordered. Hosting, payment and project scope require separate agreement.","text/plain;charset=utf-8"));
 let publishState=null,publishUser=null,publishBusy=false,publishConfirming=false,authPromise=null,pendingFingerprint=null;
 let siteBusy=false,siteGeneration=0,managedAssistant=null,assistantGeneration=0,currentSiteGeneration=0,currentSiteChecking=false;
 const managedVisibility=new Map();
 let verificationBusy=false,verificationTimer=null;const verificationRecords=new Map();
 const assistantSlug=()=>normalizeSlug($("bot-target").value);
 function botSettings(slugs=[]){
  $("bot-target").replaceChildren();
  for(const slug of slugs.filter(s=>s&&normalizeSlug(s)===s))$("bot-target").add(new Option(slug,slug));
  $("bot-existing").hidden=editMode()||!assistantSlug();
  $("assistant-options").hidden=false;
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
   addressHints();
   $("publish-refresh").textContent=!$("published-link").hidden&&!editPending&&!editStale?"Refresh":"Check again";
   if(hosted)renderPreview();
   const pending=publishState?.review?.state==="pending";
   const legacy=publishState?.legacyReview?.state==="pending";$("legacy-request").hidden=!(pending||legacy);$("withdraw-review").hidden=!(pending||legacy);
   $("owner-reviews").hidden=!publishState?.ownerPublishing;
   if(!publishState?.ownerPublishing){
    $("owner-reviews").open=false;$("review-list").replaceChildren();$("decision").textContent="";
   }
   const existing=managedVisibility.get(normalizeSlug($("publish-slug").value));
   const hidden=existing?.visibility==="hidden";
   const ready=!existing&&!currentSiteChecking&&!hidden&&!siteBusy&&!mediaPending.size&&withinPageBudget(hostedProject())&&!pending&&!!publishUser&&publicationReady(publishState)&&!!normalizeSlug($("publish-slug").value)&&$("accept-terms").checked&&(publishState.firstPageFree===true||($("accept-recurring").checked&&$("accept-territory").checked))&&!publishBusy&&!publishConfirming;
   $("publish").disabled=!ready;
   $("publish").textContent=hidden?"Site hidden":existing?"Choose another address":pending?"Awaiting approval":publishState?.requiresReview?"Request free hosting":publishState?.firstPageFree===false&&publishState?.checkoutReady?"Continue · $10/year":pendingFingerprint?"Check again":"Publish";
   $("extra-price").textContent=publishState?.ownerPublishing?"Additional owner page · Free":"Additional FJ page · $10/year";
   $("extra-note").textContent=publishState?.ownerPublishing?"Owner pages free within capacity.":"First eligible page free. Extras renew until cancelled.";
   $("free-summary").textContent=publishState?.ownerPublishing?"Owner pages are free within capacity.":"First eligible page free. No scheduled expiry. Capacity limits apply.";
   $("publish-terms").textContent=publishState?.termsText||"";
   $("accept-terms-label").hidden=pending||!publicationReady(publishState)||!publishUser;
   $("paid-consent").hidden=!publicationReady(publishState)||publishState?.firstPageFree!==false||!publishUser;
   $("signin").hidden=!!publishUser||!commercial||publishState?.publicationReady!==true;
   if(editMode()){
    $("publish").disabled=!editMeta||!editReady||editStale||publishBusy||publishConfirming||siteBusy||mediaPending.size>0||!withinPageBudget(hostedProject())||publishUser?.uid!==editMeta.uid;
    $("publish").textContent=editPending?"Check update":editMeta?.visibility==="hidden"?"Update hidden website":"Update website";
    $("accept-terms-label").hidden=true;$("paid-consent").hidden=true;$("free-summary").hidden=true;$("signin").hidden=!!publishUser||!commercial;$("edit-reload").hidden=!editStale;
    if(message)$("publish-status").textContent=message;
    return;
   }
   if(hidden)$("publish-status").textContent="Site hidden. Restore it in My websites.";else if(!withinPageBudget(hostedProject()))$("publish-status").textContent=pageTooLarge;else if(message)$("publish-status").textContent=message;else if($("publish-status").textContent===pageTooLarge)$("publish-status").textContent="Page size is ready. Review your hosting settings." ;
 }
 async function request(path,options={}){
   const headers={Accept:"application/json",...(options.headers||{})};
   const user=publishUser;
   if(user)headers.Authorization="Bearer "+await user.getIdToken();
   if(user!==publishUser)throw Error("Sign-in changed. Check availability again.");
   const response=await fetch(commercial+path,{...options,headers,cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(path==="/studio/external/verify"?15000:path.startsWith("/studio/external/")?90000:12000)});
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Object.assign(Error(typeof body.error==="string"?body.error:"Publishing service unavailable ("+response.status+")."),{status:response.status,retryAfter:Number(body.retryAfter??response.headers.get("Retry-After"))||0});
   if(user!==publishUser)throw Error("Sign-in changed; check availability again.");
   return body;
 }
 async function connectAuth(){
   if(!authPromise)authPromise=(async()=>{
    const [app,auth,cfg]=await Promise.all([import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),import("../firebase-config.js")]);
    const instance=app.getApps().length?app.getApp():app.initializeApp(cfg.firebaseConfig);
    const a=auth.getAuth(instance);
    await new Promise((resolve,reject)=>{let initial=true;auth.onAuthStateChanged(a,user=>{publishUser=user;verificationRecords.clear();renderExternalVerification();clearProfile();clearExternal();if(selectedHost==="boom")loadExternal();else if(selectedHost==="drop")loadDrop();else if(selectedHost==="pages"||selectedHost==="more")loadOAuth();if($("external-assistant").open)loadProfile();if(!initial){publishState=null;$("bot-name").value=$("external-bot-name").value=prefs.botName??"Site Assistant";botSettings();}lastRequest=null;clearPublishedLink();$("checkout-link").hidden=true;$("accept-terms").checked=false;$("accept-recurring").checked=false;$("accept-territory").checked=false;if(initial){initial=false;resolve();}else{refreshPublish();clearSiteManager();if($("my-websites").open)loadSites();}},reject);});
   })();
   return authPromise;
 }
 function siteNode(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);if(cls)node.className=cls;return node}
 function clearSiteManager(){managedVisibility.clear();currentSiteChecking=false;siteGeneration++;currentSiteGeneration++;assistantGeneration++;managedAssistant=null;$("sites-list").replaceChildren();$("assistant-disable").hidden=true;$("assistant-manager-status").textContent="";}
 function validSite(row){return row&&typeof row.slug==="string"&&normalizeSlug(row.slug)===row.slug&&typeof row.name==="string"&&row.name.length<=100&&["public","hidden"].includes(row.visibility)&&["published","suspended","expired"].includes(row.state)&&["free","annual","owner"].includes(row.billing)&&Number.isSafeInteger(row.visibilityRevision)&&row.visibilityRevision>=0}
 function publicSiteURL(row,origin){
  try{const u=new URL(row.url);return u.protocol==="https:"&&u.origin===origin&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==="/s/"+row.slug?u.href:null}catch{return null}
 }
 function clearPublishedLink(){
  $("published-link").hidden=true;$("published-link").removeAttribute("href");$("copy-published").hidden=true;$("create-next-page").hidden=true;
 }
 function displayedSiteSlug(){
  try{return new URL($("published-link").href).pathname.match(/^\/s\/([a-z0-9][a-z0-9-]{1,39})$/)?.[1]||null}catch{return null}
 }
 function knownCurrentSite(status,slug){
  if(!slug||!status)return false;
  return !!managedVisibility.get(slug)||Array.isArray(status.assistantPages)&&status.assistantPages.includes(slug)||!!publicSiteURL({slug,url:status.freePageURL},status.publicationOrigin);
 }
 async function checkCurrentSite(status){
  const slug=normalizeSlug($("publish-slug").value),serial=++currentSiteGeneration,who=publishUser;
  if(!who?.emailVerified||!knownCurrentSite(status,slug)||publishBusy||publishConfirming)return;
  currentSiteChecking=true;clearPublishedLink();renderPublish("Checking this website…");
  try{
   const result=await request("/studio/sites");
   if(serial!==currentSiteGeneration||who!==publishUser||status!==publishState||slug!==normalizeSlug($("publish-slug").value))return;
   if(!Array.isArray(result.sites))throw Error();
   const row=result.sites.find(r=>validSite(r)&&r.slug===slug);
   if(row)reconcileVisibility([row],status);
   else{managedVisibility.delete(slug);renderPublish("No published website found at this address. Check the name before publishing.")}
  }catch{if(serial===currentSiteGeneration&&who===publishUser&&status===publishState)renderPublish("Could not verify this address. Check My websites or try again.")}
  finally{if(serial===currentSiteGeneration){currentSiteChecking=false;renderPublish()}}
 }
 function reconcileVisibility(rows,status,readback=true){
  const current=normalizeSlug($("publish-slug").value),displayed=displayedSiteSlug();
  for(const row of rows){
   const previous=managedVisibility.get(row.slug);
   if(previous&&previous.visibilityRevision>row.visibilityRevision)continue;
   managedVisibility.set(row.slug,row);
   if(editMeta?.slug===row.slug&&row.visibilityRevision!==editMeta.visibilityRevision){editReady=false;editStale=true;clearPublishedLink();renderPublish("Website visibility changed. Open the latest version in a new draft.");}
   const live=row.visibility==="public"&&row.state==="published";
   if(!live){
    if(publishState?.freePageURL&&publicSiteURL({...row,url:publishState.freePageURL},publishState.publicationOrigin))publishState.freePageURL=null;
    if(row.slug===current||row.slug===displayed){
     clearPublishedLink();if(row.slug===current){pendingFingerprint=null;lastRequest=null;$("checkout-link").hidden=true;$("accept-terms").checked=false}
     if(!publishBusy&&!publishConfirming)renderPublish(row.visibility==="hidden"?"Site hidden. Restore it in My websites.":"Website unavailable. Check My websites.");
    }
   }else if(readback&&!editMode()&&row.slug===current&&!publishBusy&&!publishConfirming){
    const url=publicSiteURL(row,status.publicationOrigin);
    if(url){$("published-link").textContent="Open website";$("published-link").href=url;$("published-link").hidden=false;$("copy-published").hidden=false;$("create-next-page").hidden=false;renderPublish("Existing website. Your draft is separate.")}
   }
  }
 }
 async function loadSites(message=""){
  const serial=++siteGeneration,box=$("sites-list");box.replaceChildren();$("sites-signin").hidden=true;
  $("sites-status").textContent="Loading websites…";$("sites-refresh").disabled=true;
  try{
   if(!commercial)throw Error("Open Studio on FJ Hosting.");
   await connectAuth();const who=publishUser;if(serial!==siteGeneration)return;
   if(!who?.emailVerified){$("sites-status").textContent=who?"Verify your email, then sign in again.":"Sign in to see your websites.";$("sites-signin").href="/sign-in/?next="+encodeURIComponent(draftUrl(draftId,"publish",currentHost(),true));$("sites-signin").hidden=false;return}
   const [result,status]=await Promise.all([request("/studio/sites"),request("/studio/status")]);if(serial!==siteGeneration||who!==publishUser)return;
   if(!Array.isArray(result.sites))throw Error("Could not load your websites.");
   const rows=result.sites.filter(validSite).map(row=>{const newer=managedVisibility.get(row.slug);return newer&&newer.visibilityRevision>row.visibilityRevision?{...newer,url:null,canUnpublish:false,canRestore:false,awaitingReadback:true}:row});
   reconcileVisibility(result.sites.filter(validSite),status);
   for(const row of rows){
    const card=siteNode("article",undefined,"site-manager-card"),title=siteNode("div",undefined,"site-manager-title"),name=siteNode("strong",row.name||row.slug);
    const live=row.visibility==="public"&&row.state==="published",label=row.awaitingReadback?"Checking…":row.state==="expired"?"Expired":row.state==="suspended"?"Unavailable":live?"Live":"Hidden";
    title.append(name,siteNode("span",label,live?"site-badge live":"site-badge"));card.append(title);
    const url=live?publicSiteURL(row,status.publicationOrigin):null,actions=siteNode("div",undefined,"site-manager-actions");
    if(url){const open=siteNode("a","Open website");open.href=url;open.target="_blank";open.rel="noopener noreferrer";const copy=siteNode("button","Copy link");copy.type="button";copy.setAttribute("aria-label","Copy link for "+name.textContent);copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);$("sites-status").textContent="Link copied."}catch{$("sites-status").textContent="Open the website and copy its address."}};actions.append(open,copy)}
    if(row.canEdit===true){const edit=siteNode("button","Edit published page","site-edit");edit.type="button";edit.setAttribute("aria-label","Edit published page "+name.textContent);edit.onclick=()=>openSiteEdit(row.slug);actions.append(edit)}
    if(row.canUnpublish===true&&row.visibility==="public"){const button=siteNode("button","Unpublish","site-unpublish");button.type="button";button.setAttribute("aria-label","Unpublish "+name.textContent);button.onclick=()=>changeSite(row,"unpublish",button);actions.append(button)}
    if(row.canRestore===true&&row.visibility==="hidden"){const button=siteNode("button","Restore","site-restore");button.type="button";button.setAttribute("aria-label","Restore "+name.textContent);button.onclick=()=>changeSite(row,"restore",button);actions.append(button)}
    if(actions.childElementCount)card.append(actions);box.append(card);
   }
   $("sites-status").textContent=message||(!rows.length?"No published websites yet.":"");
  }catch(e){if(serial===siteGeneration)$("sites-status").textContent=e.message||"Could not load your websites."}
  finally{if(serial===siteGeneration)$("sites-refresh").disabled=false}
 }
 function siteDetailValid(result,slug){
  return validSite(result?.site)&&result.site.slug===slug&&result.project?.version===1&&Array.isArray(result.project.blocks)&&/^[a-f0-9]{64}$/.test(result.projectRevision||"")&&result.site.canEdit===true&&typeof result.assistantEnabled==="boolean";
 }
 async function openSiteEdit(slug){
  if(siteBusy||!publishUser?.emailVerified||!normalizeSlug(slug)||!canLeave())return;
  const who=publishUser;siteBusy=true;renderPublish();$("sites-status").textContent="Opening website editor…";
  try{
   const result=await request("/studio/sites/"+encodeURIComponent(slug));
   if(who!==publishUser||!siteDetailValid(result,slug))throw Error("Website cannot be edited right now.");
   let id;
   for(let i=0;i<5;i++){const candidate=crypto.randomUUID().replaceAll("-","");if(validDraftId(candidate)&&localStorage.getItem(draftStorageKey(candidate))===null){id=candidate;break}}
   if(!id)throw Error("Could not create an edit draft.");
   const metadata={uid:who.uid,slug,projectRevision:result.projectRevision,visibilityRevision:result.site.visibilityRevision,visibility:result.site.visibility,assistantEnabled:result.assistantEnabled};
   if(!validEditMeta(metadata))throw Error("Website details could not be verified.");
   localStorage.setItem(EDIT_PREFIX+id,JSON.stringify(metadata));
   localStorage.setItem(PREF_PREFIX+id,JSON.stringify({host:"fj",slugs:{fj:slug},botName:result.assistantEnabled?(typeof result.project.botName==="string"?result.project.botName:"Site Assistant"):""}));
   localStorage.setItem(draftStorageKey(id),JSON.stringify(clean({...result.project,notes:"",pages:0})));
   location.assign(draftUrl(id,"details","fj"));
  }catch(e){$("sites-status").textContent=e.message;draftNotice(e.message)}
  finally{siteBusy=false;renderPublish()}
 }
 function saveEditMeta(next){
  try{if(localStorage.getItem(editKey)!==editRaw)throw Error();const raw=JSON.stringify(next);localStorage.setItem(editKey,raw);editMeta=next;editRaw=raw;return true}catch{editReady=false;editStale=true;return false}
 }
 async function refreshEditStatus(){
  editReady=false;editStale=false;editPending=false;clearPublishedLink();const serial=++editReadGeneration;renderPublish("Checking your published website…");
  if(editBroken||!editMeta){renderPublish("Edit draft data is damaged. Open the website again in My websites.");return;}
  try{
   await connectAuth();const who=publishUser;
   if(serial!==editReadGeneration)return;
   if(!who?.emailVerified||who.uid!==editMeta.uid){renderPublish("Sign in with the account that owns this website.");return;}
   const [status,result]=await Promise.all([request("/studio/status"),request("/studio/sites/"+encodeURIComponent(editMeta.slug))]);
   if(serial!==editReadGeneration||who!==publishUser)return;
   publishState=status;
   if(!siteDetailValid(result,editMeta.slug))throw Error("Website cannot be edited right now.");
   if(result.projectRevision!==editMeta.projectRevision||result.site.visibilityRevision!==editMeta.visibilityRevision){editStale=true;renderPublish("Website changed. Open the latest version in a new draft.");return;}
   managedVisibility.set(result.site.slug,result.site);editReady=true;
   renderPublish(result.site.visibility==="hidden"?"Editing a hidden website. It stays hidden until restored.":"Editing your published website. Update keeps the same address.");
  }catch(e){if(serial===editReadGeneration)renderPublish(e.message)}
 }
 $("edit-reload").onclick=()=>{if(editMeta)openSiteEdit(editMeta.slug)};
 async function changeSite(row,operation,button){
  if(siteBusy||publishBusy||publishConfirming||!publishUser?.emailVerified)return;
  const who=publishUser,serial=siteGeneration,hide=operation==="unpublish";
  siteBusy=true;button.disabled=true;renderPublish();
  try{
   const prompt=hide?"Unpublish "+row.name+"? Visitors will no longer see the page or its assistant. Your draft stays safe."+(row.billing==="annual"?" This does not cancel your paid renewal.":""):"Restore "+row.name+"? Its existing address becomes public again.";
   if(!await askConfirm(prompt,hide?"Unpublish":"Restore")||who!==publishUser||serial!==siteGeneration)return;
   $("sites-status").textContent=hide?"Unpublishing…":"Restoring…";
   const result=await request("/studio/sites",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({slug:row.slug,operation,confirm:true,visibilityRevision:row.visibilityRevision})});
   if(who!==publishUser||serial!==siteGeneration)return;
   if(!validSite(result.site)||result.site.slug!==row.slug||result.site.visibility!==(hide?"hidden":"public")||!hide&&result.site.state!=="published")throw Error("Website status is not confirmed.");
   reconcileVisibility([result.site],publishState||{},false);
   if(!hide&&row.slug===normalizeSlug($("publish-slug").value))renderPublish("Restoring your public link…");
   await loadSites(hide?"Website hidden.":"Website restored.");
  }catch(e){if(who===publishUser&&serial===siteGeneration)await loadSites("Could not change the website. Refreshed its current status; try again.")}
  finally{siteBusy=false;if(button.isConnected)button.disabled=false;renderPublish()}
 }
 $("my-websites").ontoggle=()=>{if($("my-websites").open)loadSites()};
 $("sites-refresh").onclick=()=>{if(!siteBusy)loadSites()};
 function clearManagedAssistant(){assistantGeneration++;managedAssistant=null;$("assistant-disable").hidden=true;$("assistant-manager-status").textContent=""}
 for(const id of ["assistant-provider","assistant-site"])$(id).oninput=clearManagedAssistant;
 $("assistant-find").onclick=async()=>{
  if(siteBusy)return;clearManagedAssistant();const serial=assistantGeneration,slug=normalizeSlug($("assistant-site").value),provider=$("assistant-provider").value,who=publishUser;
  if(!slug||!["drop","pages","boomurl","github","netlify"].includes(provider)){$("assistant-manager-status").textContent="Choose a host and enter the site name.";return}
  if(!who?.emailVerified){$("assistant-manager-status").textContent="Sign in to manage your assistant.";return}
  const key=provider+"-"+slug,path="/studio/export-bot?siteKey="+encodeURIComponent(key);$("assistant-manager-status").textContent="Finding assistant…";
  try{const info=await request(path);if(serial!==assistantGeneration||who!==publishUser)return;
   if(!/^x_[a-f0-9]{32}$/.test(info.id||"")||!Number.isSafeInteger(info.revision)||info.revision<0){$("assistant-manager-status").textContent="No active FJ assistant found for this site.";return}
   managedAssistant={path,revision:info.revision,name:String(info.name||"Site Assistant").slice(0,32),who};$("assistant-disable").hidden=false;$("assistant-manager-status").textContent=managedAssistant.name+" is active.";
  }catch{$("assistant-manager-status").textContent="Could not find the assistant."}
 };
 $("assistant-disable").onclick=async()=>{
  const existing=managedAssistant;if(!existing||siteBusy||existing.who!==publishUser)return;
  siteBusy=true;$("assistant-disable").disabled=true;
  try{if(!await askConfirm("Disable "+existing.name+"? The external website stays online without this assistant.","Disable assistant")||managedAssistant!==existing||publishUser!==existing.who)return;
   const result=await request(existing.path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation:"disable",confirm:true,revision:existing.revision})});
   if(managedAssistant!==existing||publishUser!==existing.who)return;
   if(result.id)throw Error("Assistant status is not confirmed.");
   clearManagedAssistant();$("assistant-manager-status").textContent="Assistant disabled. The website itself is unchanged.";
  }catch{$("assistant-manager-status").textContent="Could not disable the assistant. Find it again to refresh its status.";clearManagedAssistant();$("assistant-manager-status").textContent="Could not disable the assistant. Find it again to refresh its status."}
  finally{siteBusy=false;$("assistant-disable").disabled=false}
 };
 async function refreshPublish(){
   if(publishBusy||publishConfirming)return;
   if(editMode()){await refreshEditStatus();return}
   currentSiteGeneration++;currentSiteChecking=false;publishState=null;pendingFingerprint=null;clearPublishedLink();$("checkout-link").hidden=true;
   $("accept-terms").checked=false;$("accept-recurring").checked=false;$("accept-territory").checked=false;
   botSettings();renderPublish("Getting hosting ready…");
   if(!commercial){renderPublish("FJ cannot publish from this address. Open Studio on FJ Hosting.");return;}
   try{
    publishState=await request("/studio/status");
    if(publishState.publicationReady!==true){renderPublish(publishState.reason||"FJ hosting is unavailable right now.");return;}
    await connectAuth();
    if(!publishUser){renderPublish("Sign in to publish.");return;}
    publishState=await request("/studio/status");
    if(publishUser.emailVerified===false){renderPublish("Verify your FJ email before publishing.");return;}
    botSettings(publishState.assistantPages||[]);
    if(publishState.review?.state==="pending"){
     $("publish-slug").value=publishState.review.slug;
     renderPublish("Pending FJ approval · "+publishState.review.slug+". Refresh for updates.");return;
    }
    if(knownCurrentSite(publishState,normalizeSlug($("publish-slug").value))){await checkCurrentSite(publishState);if(managedVisibility.has(normalizeSlug($("publish-slug").value)))return;}
    if(publishState.capacityFull){renderPublish("FJ hosting is full. Choose another host.");return;}
    if(!publicationReady(publishState)){renderPublish(publishState.reason||"Publishing is unavailable right now. Choose another host.");return;}
    if(publishState.firstPageFree&&!$("publish-slug").value)$("publish-slug").value="site-"+crypto.randomUUID().slice(0,8); if(currentHost()==="fj")savePrefs();
    renderPublish(publishState.review?.state==="declined"?"Declined. Edit and resubmit or choose another host.":publishState.requiresReview?"FJ publishes the submitted page after approval.":publishState.firstPageFree?(publishState.ownerPublishing?"Owner page · free.":"First page · free."):"Extra page · $10/year until cancelled.");
   }catch(e){publishState=null;renderPublish("Publishing unavailable. "+e.message);}
 }
 let profile=null,attached=null,profileBusy=false;
 const textProject=project=>{const {photo,logo,...text}=project;return text};
 const profileProject=()=>({...textProject(publicProject(model)),botName:$("profile-name").value.trim()});
 function exportChoice(){
  if(attached&&attached.key!==JSON.stringify(profileProject())){
   attached=null;$("profile-use").checked=false;$("profile-choice").hidden=true;
   $("profile-status").textContent="Draft changed. Update your assistant before including it.";
  }
  return attached&&$("profile-use").checked?attached:$("export-link").checked;
 }
 function clearProfile(){
  profile=null;attached=null;
  $("profile-name").value="";$("profile-status").textContent="";
  $("profile-controls").hidden=$("profile-login").hidden=$("profile-choice").hidden=true;
  $("profile-use").checked=false;
  if(!hosted)renderPreview();
 }
 function profileControls(data){
  profile=data;
  $("profile-controls").hidden=false;
  $("profile-disable").hidden=!data.id;
  $("profile-save").textContent=data.id?"Update and add to export":"Share and add to export";
 }
 async function loadProfile(){
  if(profileBusy||profile)return;
  $("profile-login").hidden=!!publishUser||!commercial;
  if(!publishUser?.emailVerified||!commercial){
   $("profile-status").textContent="Use a verified FJ email for a site assistant.";
   return;
  }
  const account=publishUser;
  try{
   const data=await request("/studio/export-bot");
   if(account!==publishUser||profile)return;
   profileControls(data);
   $("profile-name").value=data.name;
   $("profile-status").textContent=data.id?data.name+" · "+data.site+". Updates affect every copy of this link.":"Choose a name for this site.";
  }catch(e){if(account===publishUser)$("profile-status").textContent=e.message}
 }
 async function saveProfile(disable){
  if(profileBusy||!profile||!publishUser?.emailVerified)return;
  const account=publishUser,prior=profile,project=profileProject();
  profileBusy=true;$("profile-save").disabled=$("profile-disable").disabled=true;
  try{
   const prompt=disable?"Disable this link everywhere and remove its public details?":
    (prior.id?"Replace public text and contacts for everyone with this link?":"Share this page’s public text and contacts with anyone who has the link?")+" Only share authorized details. Private notes stay here.";
   if(!await askConfirm(prompt,disable?"Disable":"Share public details"))return;
   if(account!==publishUser||profile!==prior||(!disable&&JSON.stringify(project)!==JSON.stringify(profileProject())))return;
   const data=await request("/studio/export-bot",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({operation:disable?"disable":"save",confirm:true,revision:prior.revision,...(disable?{}:{project})})});
   if(account!==publishUser)return;
   profileControls(data);
   attached=disable?null:{id:data.id,name:data.name,key:JSON.stringify(project)};
   $("profile-choice").hidden=disable;$("profile-use").checked=!disable;
   $("export-link").checked=false;
   $("profile-status").textContent=disable?"Assistant disabled.":"Ready. Download your website with "+data.name+".";
   exportChoice();renderPreview();
  }catch(e){
   if(account===publishUser){
    attached=null;$("profile-choice").hidden=true;$("profile-use").checked=false;
    $("profile-status").textContent=e.message;renderPreview();
   }
  }finally{
   profileBusy=false;$("profile-save").disabled=$("profile-disable").disabled=false;
   if(account!==publishUser&&$("external-assistant").open)loadProfile();
  }
 }
 $("external-assistant").ontoggle=()=>{if($("external-assistant").open)loadProfile()};
 $("profile-name").oninput=()=>{exportChoice();renderPreview()};
 $("profile-save").onclick=()=>saveProfile(false);
 $("profile-disable").onclick=()=>saveProfile(true);
 $("profile-use").onchange=()=>{if($("profile-use").checked)$("export-link").checked=false;renderPreview()};
 $("export-link").onchange=()=>{if($("export-link").checked)$("profile-use").checked=false;renderPreview()};
 let lastRequest=null;
 async function updatePublishedPage(){
  if(!editMeta||!editReady||$("publish").disabled||publishBusy||publishConfirming)return;
  const who=publishUser,original=editMeta,project=hostedProject(),fingerprint=JSON.stringify(project);
  if(!save())return;
  try{if(localStorage.getItem(editKey)!==editRaw)throw Error()}catch{editReady=false;editStale=true;renderPublish("This edit draft changed in another tab. Open the latest version.");return}
  publishConfirming=true;renderPublish();
  let agreed=false;
  try{agreed=await askConfirm(original.visibility==="hidden"?"Update this hidden website? It stays hidden and its billing is unchanged.":"Update this published website at the same address? No new charge.","Update website")}
  finally{publishConfirming=false;renderPublish()}
  if(!agreed||who!==publishUser||editMeta!==original||JSON.stringify(hostedProject())!==fingerprint||!editReady)return;
  const path="/studio/sites/"+encodeURIComponent(original.slug),body=JSON.stringify({operation:"update",confirm:true,project,pageCount:1,projectRevision:original.projectRevision,visibilityRevision:original.visibilityRevision});
  publishBusy=true;clearPublishedLink();renderPublish("Updating website…");
  try{
   const attempt=()=>request(path,{method:"POST",headers:{"Content-Type":"application/json"},body});
   let result=await attempt();
   const applyResult=()=>{
    if(!validSite(result?.site)||result.site.slug!==original.slug||result.site.visibilityRevision!==original.visibilityRevision||result.site.visibility!==original.visibility||!/^[a-f0-9]{64}$/.test(result.projectRevision||"")||typeof result.assistantEnabled!=="boolean"||!["published","publication_pending","hidden"].includes(result.status))throw Error("Website update was not verified.");
    managedVisibility.set(original.slug,result.site);
    if(!saveEditMeta({...original,projectRevision:result.projectRevision,assistantEnabled:result.assistantEnabled}))throw Error("Changes may be saved. Open the latest version to continue.");
   };
   if(who!==publishUser)return;applyResult();
   for(const delay of [750,1500,3000]){
    if(result.status!=="publication_pending")break;
    editPending=true;renderPublish("Changes saved. Verifying public link…");
    await new Promise(resolve=>setTimeout(resolve,delay));
    if(who!==publishUser||JSON.stringify(hostedProject())!==fingerprint)return;
    result=await attempt();if(who!==publishUser)return;applyResult();
   }
   editPending=result.status==="publication_pending";
   if(result.status==="published"){
    const url=publicSiteURL({...result.site,url:result.url},publishState?.publicationOrigin);
    if(!url||result.site.visibility!=="public")throw Error("Changes saved, but the public link is not verified.");
    $("published-link").textContent="Open updated website";$("published-link").href=url;$("published-link").hidden=false;$("copy-published").hidden=false;
    renderPublish("Website updated. Same address.");
   }else if(result.status==="hidden"){renderPublish("Hidden website updated. Restore it in My websites.");}
   else renderPublish("Changes saved. Public link not verified yet. Check update.");
  }catch(e){if(who===publishUser){if(e.status===409){editReady=false;editStale=true;clearPublishedLink();renderPublish("Website changed. Open the latest version in a new draft.")}else renderPublish(e.message+" Your draft is saved.")}}
  finally{publishBusy=false;renderPublish()}
 }
 async function publishPage(){
   if(editMode()){await updatePublishedPage();return}
   if($("publish").disabled||publishBusy||publishConfirming)return;
   const review=publishState.requiresReview===true;
   const makePayload=()=>({...(review?{operation:"request",confirm:true}:{}),slug:normalizeSlug($("publish-slug").value),project:hostedProject(),pageCount:1,acceptedTermsVersion:publishState?.termsVersion,territoryConfirmed:$("accept-territory").checked,recurringConfirmed:$("accept-recurring").checked});
   const userAtConfirm=publishUser,stateAtConfirm=publishState, fingerprint=JSON.stringify(makePayload());
   publishConfirming=true;renderPublish();let agreed=pendingFingerprint===fingerprint;
   try{if(!agreed)agreed=await askConfirm(review?"Send these public details to FJ for review and publish automatically if approved within 7 days?":publishState.firstPageFree?"Publish this page publicly?":"Continue to $10/year secure checkout? Renews until cancelled.",review?"Send request":publishState.firstPageFree?"Publish":"Continue to checkout")}finally{publishConfirming=false;renderPublish()}
   if(!agreed)return;
   if(publishUser!==userAtConfirm||publishState!==stateAtConfirm||JSON.stringify(makePayload())!==fingerprint||$("publish").disabled){renderPublish("Your page or account changed. Review before publishing again.");return;}

   if(lastRequest?.fingerprint!==fingerprint)lastRequest={fingerprint,key:crypto.randomUUID()};
   publishBusy=true;clearPublishedLink();$("checkout-link").hidden=true;renderPublish(review?"Sending request…":"Publishing…");
   try{
    const attempt=()=>request(review?"/studio/reviews":"/studio/publish",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":lastRequest.key},body:fingerprint});
    let result=await attempt();
    for(const delay of [750,1500,3000]){
     if(result.status!=="publication_pending"||review||publishState?.firstPageFree!==true)break;
     pendingFingerprint=fingerprint;renderPublish("Publishing… finishing your public link.");
     await new Promise(resolve=>setTimeout(resolve,delay));
     if(publishUser!==userAtConfirm||publishState!==stateAtConfirm||JSON.stringify(makePayload())!==fingerprint){renderPublish("Your page changed. Review it before publishing again.");return}
     result=await attempt();
    }
    if(publishUser!==userAtConfirm)return;
    if(result.status!=="publication_pending")pendingFingerprint=null;
    if(review&&result.status==="pending"){
     publishState.review={...result,state:"pending",slug:JSON.parse(fingerprint).slug};
     $("accept-terms").checked=false;
     renderPublish("Pending FJ approval. Refresh for updates.");
    }else if(result.status==="published"){
     const url=new URL(result.url);if(url.protocol!=="https:"||!publishState.publicationOrigin||url.origin!==publishState.publicationOrigin||url.username||url.password||url.search||url.hash||url.pathname!=="/s/"+normalizeSlug($("publish-slug").value))throw Error("Your link is not ready yet. Try again.");
     $("published-link").textContent="Open website";$("published-link").href=url.href;$("published-link").hidden=false;$("copy-published").hidden=false;$("create-next-page").hidden=false;
     $("accept-terms").checked=false;
     if(publishState.firstPageFree)botSettings([...new Set([normalizeSlug($("publish-slug").value),...(publishState.assistantPages||[])])]);
     renderPublish("Published. Your link is ready.");
    }else if(result.status==="publication_pending"){
     pendingFingerprint=fingerprint;renderPublish("Your page is saved. Its link is not ready yet. Check again in a moment.");
    }else if(result.status==="checkout_required"){
     const url=new URL(result.checkoutUrl);if(url.protocol!=="https:"||url.origin!=="https://checkout.stripe.com"||url.username||url.password)throw Error("Checkout destination was not recognized.");
     $("checkout-link").href=url.href;$("checkout-link").hidden=false;renderPublish("Checkout is ready. Your page goes live after payment is confirmed.");
    }else renderPublish(typeof result.reason==="string"?result.reason:"Publication is pending, not yet verified.");
   }catch(e){renderPublish(e.message+" Your draft remains saved locally.");}
   finally{publishBusy=false;renderPublish();}
 }
 const reviewPost=(operation,id)=>request("/studio/reviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation,id,confirm:true})});
 $("withdraw-review").onclick=async()=>{
  const account=publishUser,id=(publishState?.legacyReview||publishState?.review)?.id;
  if(!id||!await askConfirm("Withdraw this unpublished page?","Withdraw")||account!==publishUser)return;
  try{await reviewPost("withdraw",id);await refreshPublish()}catch(e){if(account===publishUser)renderPublish(e.message)}
 };
 async function loadReviews(){
  const account=publishUser,list=$("review-list");
  if(!publishState?.ownerPublishing)return;
  list.replaceChildren();
  try{
   const result=await request("/studio/reviews");
   if(account!==publishUser||!publishState?.ownerPublishing)return;
   if(!result.requests.length)list.textContent="No pending pages.";
   for(const row of result.requests){
    const box=document.createElement("section"),read=document.createElement("button");
    read.textContent="Review /"+row.slug;
    box.append(read);list.append(box);
    read.onclick=async()=>{
     if(account!==publishUser||!publishState?.ownerPublishing)return;
     read.disabled=true;
     try{
      const item=await request("/studio/reviews?id="+encodeURIComponent(row.id));
      if(item.id!==row.id||account!==publishUser||!box.isConnected)return;
      const p=item.project,content=document.createElement("pre");
      content.textContent=[p.name,p.industry,p.tagline,p.description,p.location,p.hours,p.contact,p.phone,p.whatsapp,p.action,p.botName&&"Assistant · "+p.botName,...p.blocks.flatMap(b=>[b.title,b.body,b.price&&b.price+" "+p.currency])].filter(Boolean).join("\n");
      box.append(content);
      for(const [operation,label] of [["approve","Approve & publish"],["decline","Decline"]]){
       const button=document.createElement("button");button.textContent=label;
       button.dataset.decision=operation;box.append(button);
       button.onclick=async()=>{
        if(!await askConfirm(label+" /"+row.slug+"?",label)||account!==publishUser||!publishState?.ownerPublishing)return;
        button.disabled=true;
        try{
         const answer=await reviewPost(operation,row.id);
         if(account!==publishUser)return;
         $("decision").textContent=answer.status==="published"?"Published. Link verified.":answer.status==="declined"?"Request declined.":"Approved. Link not yet verified.";
         await loadReviews();
        }catch(e){if(account===publishUser)$("decision").textContent=e.message;button.disabled=false}
       };
      }
     }catch(e){if(account===publishUser)$("decision").textContent=e.message;read.disabled=false}
    };
   }
  }catch(e){if(account===publishUser)$("decision").textContent=e.message}
 }
 $("owner-reviews").ontoggle=()=>{if($("owner-reviews").open)loadReviews()};
 $("load-reviews").onclick=loadReviews;
 $("publish-refresh").addEventListener("click",refreshPublish);
 $("publish-slug").addEventListener("input",()=>{pendingFingerprint=null;currentSiteGeneration++;currentSiteChecking=false;savePrefs();const slug=normalizeSlug($("publish-slug").value);if(displayedSiteSlug()!==slug)clearPublishedLink();renderPublish("Review your website settings.");if(knownCurrentSite(publishState,slug))checkCurrentSite(publishState)});
 for(const id of ["drop-slug","boom-slug","oauth-slug"])$(id).addEventListener("input",()=>{savePrefs();addressHints()});
 $("oauth-account").addEventListener("change",addressHints);
 $("accept-terms").addEventListener("change",()=>renderPublish());
 $("accept-recurring").addEventListener("change",()=>renderPublish());$("accept-territory").addEventListener("change",()=>renderPublish());
 const extraHosts={github:{url:"https://github.com/new",name:"GitHub Pages",summary:"Personal or noncommercial only. Your repository and page are public.",steps:["Create a public repository and upload index.html (Files below).","In Settings → Pages, publish from main / root.","Open the github.io address when deployment finishes."]},netlify:{url:"https://app.netlify.com/drop",name:"Netlify",summary:"Commercial sites allowed. Free monthly credits; sites pause at the limit.",steps:["Sign in to Netlify on Free.","Drop your website ZIP into Netlify Drop.","Open your published netlify.app address. Leave paid options off."]},firebase:{url:"https://console.firebase.google.com/",name:"Firebase Hosting",summary:"Spark plan · static site. Free quota; no paid billing link.",steps:["Create your own Spark Firebase project, then open Hosting.","Follow Firebase Hosting setup and deploy the exported index.html with their CLI.","Open the assigned web.app address. Do not select Blaze."]},neocities:{url:"https://neocities.org/",name:"Neocities",summary:"Ad-free static site on a free subdomain; external features may be limited.",steps:["Create a free Neocities site.","Upload index.html from Files below in the site editor.","Open your neocities.org address. No paid custom domain needed."]},gitlab:{url:"https://gitlab.com/projects/new",name:"GitLab Pages",summary:"Static website on GitLab Free. CI or identity verification may be required.",steps:["Create a GitLab Pages project using its HTML template.","Replace public/index.html with your exported file. Commit the change.","When the Pages pipeline succeeds, open the GitLab Pages URL."]}};
 let selectedHost="fj",lastChosenHost=null,externalChallenge=null,externalBusy=false;
 const externalSiteKey=(provider,slug)=>provider+"-"+slug;
 function externalProject(){return {...publicProject(model),botName:$("external-bot-name").value.trim()||"Site Assistant"}}
 async function prepareAssistant(provider,slug,project,who){
  const enableMessages=$("external-messages-consent").checked;
  if(who!==publishUser||!who?.emailVerified)throw Error("Sign in to add the site assistant.");
  if(!withinPageBudget(project))throw Error(pageTooLarge);
  const key=await externalSiteKey(provider,slug),url="/studio/export-bot?siteKey="+encodeURIComponent(key),data=await request(url);
  if(who!==publishUser||JSON.stringify(project)!==JSON.stringify(externalProject()))throw Error("Your page changed. Try again.");
  const saved=await request(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation:"save",confirm:true,revision:data.revision,project:textProject(project)})});
  if(who!==publishUser||JSON.stringify(project)!==JSON.stringify(externalProject()))throw Error("Your page changed. Try again.");
  if(!/^x_[a-f0-9]{32}$/.test(saved.id)||typeof saved.name!=="string")throw Error("Your site assistant could not be created. Try again.");
  if(enableMessages){
   const still=()=>who===publishUser&&verificationHost()===provider&&$("external-messages-consent").checked&&JSON.stringify(project)===JSON.stringify(externalProject());
   try{
    if(!still())throw Error();
    const settings=await request("/studio/messages");
    const site=Array.isArray(settings.sites)&&settings.sites.find(x=>x.scope===saved.id);
    if(!still()||!settings.ready||!site||!site.canEnable||!Number.isSafeInteger(site.revision)||site.revision<0)throw Error();
    if(!site.enabled){
     const result=await request("/studio/messages/settings?site="+encodeURIComponent(saved.id),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:true,confirm:true,revision:site.revision})});
     if(!still()||result.enabled!==true)throw Error();
    }
   }catch{throw Error("Visitor messages could not be enabled. Try again, or uncheck the option to publish without enabling messages.")}
  }
  return {id:saved.id,name:saved.name};
 }

 // Provider writes are never retried here. Only the authenticated readback ticket is polled.
 const VERIFICATION_WINDOW=42_000,VERIFICATION_ATTEMPTS=8;
 const verificationOutput={drop:"drop-result",pages:"oauth-result",github:"oauth-result",netlify:"oauth-result",boomurl:"boom-result"};
 const verificationState={drop:"drop-state",pages:"oauth-state",github:"oauth-state",netlify:"oauth-state",boomurl:"external-state"};
 const verificationHost=()=>currentHost()==="boom"?"boomurl":currentHost();
 const externalBlocked=provider=>{const r=verificationRecords.get(provider);return !!r&&r.phase!=="verified"};
 function validExternalResult(record,result){
  const u=new URL(result.url);if(u.protocol!=="https:"||u.username||u.password||u.port||u.search||u.hash)throw Error("Website address was not verified.");
  const {provider,slug,account}=record;
  let ok=false;
  if(provider==="drop")ok=result.status==="preview"&&u.pathname==="/"&&new RegExp("^"+slug+"\\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.workers\\.dev$").test(u.hostname);
  else if(provider==="pages")ok=result.status==="published"&&u.pathname==="/"&&(u.hostname===slug+".pages.dev"||u.hostname.startsWith(slug+"-")&&/^[a-z0-9-]+\.pages\.dev$/.test(u.hostname));
  else if(provider==="netlify")ok=result.status==="published"&&u.pathname==="/"&&u.hostname===slug+".netlify.app";
  else if(provider==="github")ok=result.status==="published"&&u.hostname===account.toLowerCase()+".github.io"&&u.pathname==="/"+slug+"/";
  else if(provider==="boomurl")ok=result.status==="published"&&(u.hostname===slug+".boomurl.me"&&u.pathname==="/"||u.hostname==="boomurl.me"&&["/"+slug,"/"+slug+"/"].includes(u.pathname));
  if(!ok)throw Error("Website address was not verified.");
  if(provider==="drop"){const claim=new URL(result.claimUrl);if(claim.origin!=="https://dash.cloudflare.com"||claim.pathname!=="/claim-preview"||claim.username||claim.password||claim.hash||[...claim.searchParams.keys()].length!==1||!claim.searchParams.get("claimToken")||!Number.isFinite(result.expires)||result.expires<=Date.now()/1000)throw Error("Preview address was not verified.");return {url:u.href,claim:claim.href,claimExpires:result.expires}}
  return {url:u.href};
 }
 function renderExternalVerification(){
  clearTimeout(verificationTimer);verificationTimer=null;
  const panel=$("external-verification"),r=verificationRecords.get(verificationHost());
  for(const id of ["drop-result","drop-claim","oauth-result","boom-result","cf-result","netlify-make-public"]){$(id).hidden=true;$(id).removeAttribute("href")}
  $("drop-expiry").hidden=$("external-copy-link").hidden=$("external-check-again").hidden=true;
  panel.hidden=!r;
  if(!r){if(!externalBusy&&!verificationBusy)for(const id of ["drop-publish","oauth-connect","oauth-publish","boom-code-request","boom-send","cf-send"])$(id).disabled=false;return}
  if(r.phase==="pending"&&Date.now()/1000>=r.expires){r.phase="expired";r.ticket=null;r.message="Verification expired. Sign in to your host and check the existing website.";}
  if(r.phase==="verified"&&r.claimExpires&&Date.now()/1000>=r.claimExpires){r.phase="expired";r.url=null;r.claim=null;r.message="The preview expired. Check your Cloudflare account if you claimed it."}
  $("external-verification-status").textContent=r.message;
  $(verificationState[r.provider]).textContent=r.message;
  if(r.accessRequired&&r.provider==="netlify"&&r.phase!=="verified"&&r.managementUrl){$("netlify-make-public").href=r.managementUrl;$("netlify-make-public").hidden=false;}
  if(r.phase==="verified"){
   const link=$(r.output||verificationOutput[r.provider]);link.href=r.url;link.hidden=false;$("external-copy-link").hidden=false;
   if(r.claim){$("drop-claim").href=r.claim;$("drop-claim").hidden=false;$("drop-expiry").textContent="Claim the site before the preview expires. Your claim link is private.";$("drop-expiry").hidden=false;verificationTimer=setTimeout(renderExternalVerification,Math.max(1000,(r.claimExpires-Date.now()/1000)*1000))}
  }else if(r.phase==="pending"){
   $("external-check-again").hidden=verificationBusy;$("external-check-again").disabled=verificationBusy;
   if(!verificationBusy)verificationTimer=setTimeout(renderExternalVerification,Math.max(1000,(r.expires-Date.now()/1000)*1000));
  }
  addressHints();
   const blocked=r.phase!=="verified";
  for(const id of ["drop-publish","oauth-connect","oauth-publish","boom-code-request","boom-send","cf-send"])$(id).disabled=blocked||verificationBusy;
 }
 function pendingRecord(r,result){
  if(result.accessRequired===true&&r.provider==="netlify"){
   const expected="https://app.netlify.com/projects/"+r.slug+"/configuration/general/#project-visibility";
   if(result.managementUrl!==expected)throw Error("Unexpected Netlify management address.");
   r.accessRequired=true;r.managementUrl=expected;
  }
  const ticket=result.verificationTicket,expiry=result.verificationExpiresAt;
  if(typeof ticket!=="string"||!ticket.length||ticket.length>32768||!Number.isFinite(expiry)||expiry<=Date.now()/1000){
   r.phase="expired";r.ticket=null;r.message="The host accepted your website, but verification is not available. Check the existing site at your host.";return false;
  }
  r.ticket=ticket;r.expires=expiry;r.nextAt=Date.now()+1000*Math.max(1,Math.min(600,Number(result.retryAfter)||5));
  r.phase="pending";r.message=r.accessRequired?"Netlify requires sign-in. Make production public (keep previews private), then Check again.":"Verifying your website…";return true;
 }
 function acceptExternalResult(r,result){
  if(result.status==="provider_accepted")return pendingRecord(r,result);
  const links=validExternalResult(r,result);Object.assign(r,links,{phase:"verified",ticket:null,accessRequired:false,managementUrl:null,message:r.provider==="drop"?"Preview is ready. Claim it to keep it.":"Published. Your website is ready."});return false;
 }
 async function pollExternal(r,automatic=true){
  if(verificationBusy||r.phase!=="pending"||r.who!==publishUser)return;
  verificationBusy=true;const stop=Date.now()+VERIFICATION_WINDOW;
  r.message="Verifying your website…";renderExternalVerification();
  for(const btn of document.querySelectorAll(".host-choice"))btn.disabled=true;
  try{
   for(let i=0;i<(automatic?VERIFICATION_ATTEMPTS:1);i++){
    if(r.who!==publishUser||verificationRecords.get(r.provider)!==r)return;
    const wait=Math.max(0,r.nextAt-Date.now());
    if(Date.now()+wait>=stop||Date.now()+wait>=r.expires*1000)break;
    if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
    if(r.who!==publishUser||verificationRecords.get(r.provider)!==r)return;
    if(Date.now()/1000>=r.expires)break;
    try{
     const result=await request("/studio/external/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ticket:r.ticket})});
     if(r.who!==publishUser||verificationRecords.get(r.provider)!==r)return;
     if(!acceptExternalResult(r,result)||r.accessRequired)break;
    }catch(error){
     if(r.who!==publishUser||verificationRecords.get(r.provider)!==r)return;
     if(error.status===409){r.phase="expired";r.ticket=null;r.message="Verification expired. Sign in to your host and check the existing website.";break}
     if(error.status===429){r.nextAt=Date.now()+1000*Math.max(1,Number(error.retryAfter)||5);if(automatic)continue;}
     else r.nextAt=Date.now()+5000;
     break;
    }
   }
   if(r.phase==="pending"){if(Date.now()/1000>=r.expires){r.phase="expired";r.ticket=null;r.message="Verification expired. Sign in to your host and check the existing website."}else r.message=r.accessRequired?"Netlify requires sign-in. Make production public (keep previews private), then Check again.":"Your host accepted the website. Its public link is not ready yet. Check again.";}
  }finally{verificationBusy=false;for(const btn of document.querySelectorAll(".host-choice"))btn.disabled=false;renderExternalVerification()}
 }
 async function finishExternal(provider,slug,account,result,output){
  const r={provider,slug,account:account||"",output,who:publishUser,phase:"pending",message:"Verifying your website…",ticket:null};
  verificationRecords.set(provider,r);
  try{const pending=acceptExternalResult(r,result);renderExternalVerification();if(pending&&!r.accessRequired)await pollExternal(r);}
  catch{r.phase="expired";r.ticket=null;r.message="Your host accepted the request, but the public link was not verified. Check your existing website at the host.";renderExternalVerification()}
 }
 $("external-check-again").onclick=()=>{const r=verificationRecords.get(verificationHost());if(r)pollExternal(r,false)};
 $("external-copy-link").onclick=async()=>{const r=verificationRecords.get(verificationHost());if(r?.phase!=="verified"||!r.url)return;try{await navigator.clipboard.writeText(r.url);$("external-verification-status").textContent="Link copied."}catch{$("external-verification-status").textContent="Open your website to copy its address."}};
 let dropWorker=null,dropRun=0,dropReject=null;
 function stopDrop(message=""){dropRun++;if(dropWorker){dropWorker.terminate();dropWorker=null} if(dropReject){dropReject(Error("Cancelled."));dropReject=null} $("drop-cancel").hidden=true;$("drop-progress").hidden=true;$("drop-publish").disabled=false;if(message)$("drop-state").textContent=message}
 function clearDrop(){stopDrop();$("drop-controls").hidden=true;$("drop-signin").hidden=true;$("drop-consent").checked=false;$("drop-result").hidden=true;$("drop-claim").hidden=true;$("drop-expiry").hidden=true;$("drop-claim").removeAttribute("href");$("drop-result").removeAttribute("href")}
 async function loadDrop(){
  $("drop-panel").hidden=false;$("drop-state").textContent="Checking Cloudflare Drop…";$("provider-state").hidden=true;
  const fail=()=>{$("drop-state").textContent="Cloudflare Drop cannot publish directly from FJ right now. Choose another host."};
  if(!commercial){fail();return}
  try{await connectAuth();const status=await request("/studio/external/status");if(selectedHost!=="drop")return;
   if(!status.connections?.drop){fail();return}
   if(!status.verified){$("drop-state").textContent="Sign in to create a preview.";$("drop-signin").hidden=false;return}
   $("drop-controls").hidden=false;$("drop-state").textContent="Create a free preview, then claim it on Cloudflare.";if(!$("drop-slug").value)$("drop-slug").value="site-"+crypto.randomUUID().slice(0,8);savePrefs();addressHints();
  }catch{if(selectedHost==="drop")fail()}
 }
 $("drop-cancel").onclick=()=>stopDrop("Cancelled. You can try again.");
 $("drop-publish").onclick=async()=>{
  if(!commercial||!publishUser?.emailVerified||!$("drop-consent").checked||dropWorker||externalBlocked("drop"))return;
  const slug=normalizeSlug($("drop-slug").value),who=publishUser,project=externalProject();
  if(!slug){$("drop-state").textContent="Choose a site name.";return}
  let payload=null;
  const run=++dropRun,still=()=>run===dropRun&&selectedHost==="drop"&&who===publishUser;
  const inspect=()=>JSON.stringify({accepted:true,pageCount:1,slug:normalizeSlug($("drop-slug").value),project:externalProject(),bot:payload?.bot});
  $("drop-publish").disabled=true;$("drop-cancel").hidden=false;$("drop-result").hidden=$("drop-claim").hidden=$("drop-expiry").hidden=true;
  $("drop-state").textContent="Starting preview…";
  try{
   const send=(action,body)=>request("/studio/external/oauth/drop/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const assistant=await prepareAssistant("drop",slug,project,who);if(!still())return;payload={accepted:true,pageCount:1,slug,project,bot:assistant.id};
   const challenge=await send("start",payload);
   if(!still())return;
   if(challenge.status!=="challenge"||typeof challenge.ticket!=="string"||typeof challenge.seed!=="string"||!Number.isSafeInteger(challenge.k)||!Number.isSafeInteger(challenge.g)||challenge.k<1||challenge.g<1||challenge.k>11000||challenge.k*challenge.g>64000000||!/^[-_A-Za-z0-9]{43}=?$/.test(challenge.seed)||!Number.isFinite(challenge.expires)||challenge.expires<=Date.now()/1000||challenge.expires>Date.now()/1000+660)throw Error("Cloudflare security check unavailable.");
   $("drop-progress").hidden=false;$("drop-progress").value=0;$("drop-state").textContent="Checking this device…";
   const checkpoints=await new Promise((resolve,reject)=>{
    const worker=new Worker("/studio/drop-pow-worker.js");dropWorker=worker;dropReject=reject;
    worker.onmessage=({data})=>{if(!still()){worker.terminate();reject(Error("Cancelled."));return}if(data?.type==="progress"&&Number.isFinite(data.completed)&&Number.isFinite(data.total)&&data.total>0)$("drop-progress").value=Math.min(100,100*data.completed/data.total);else if(data?.type==="done"){worker.terminate();dropWorker=null;dropReject=null;resolve(data.checkpoints)}else if(data?.type==="error"){worker.terminate();dropWorker=null;dropReject=null;reject(Error("Security check failed. Try again."))}};
    worker.onerror=()=>{worker.terminate();dropWorker=null;dropReject=null;reject(Error("Security check unavailable."))};
    worker.postMessage({seed:challenge.seed,k:challenge.k,g:challenge.g});
   });
   if(!still())return;
   if(inspect()!==JSON.stringify(payload)||!$("drop-consent").checked)throw Error("Your draft changed. Create the preview again.");
   $("drop-state").textContent="Creating preview…";$("drop-cancel").hidden=true;for(const btn of document.querySelectorAll(".host-choice"))btn.disabled=true;
   const result=await send("publish",{...payload,ticket:challenge.ticket,checkpoints});
   if(!still())return;
   await finishExternal("drop",slug,"",result);
  }catch(e){if(still())$("drop-state").textContent=e.message}
  finally{for(const btn of document.querySelectorAll(".host-choice"))btn.disabled=false;if(still())stopDrop();renderExternalVerification()}
 };

 function clearExternal(){$("external-messages-consent").checked=false;$("external-messages-consent").disabled=false;clearDrop();externalChallenge=null;$("boom-code").value="";$("boom-verify").hidden=true;$("boom-result").hidden=true;$("boom-consent").checked=false;$("cf-token").value="";$("cf-account").value="";$("cf-consent").checked=false;$("cf-result").hidden=true;clearOAuth();}
 async function loadExternal(){
  $("boom-controls").hidden=true;$("external-signin").hidden=true;
  if(!commercial){$("external-state").textContent="This host cannot publish directly from FJ yet.";return;}
  try{const first=await request("/studio/external/status");if(!first.boomurl){$("external-state").textContent="BoomURL cannot publish directly from FJ right now.";return;}
   await connectAuth(); const status=await request("/studio/external/status");if(selectedHost!=="boom")return;
   if(!status.verified){$("external-state").textContent="Sign in with a verified email.";$("external-signin").hidden=false;return;}
   $("boom-controls").hidden=false;$("external-state").textContent="We'll send a code to your verified email.";
   if(!$("boom-slug").value)$("boom-slug").value="site-"+crypto.randomUUID().slice(0,8);savePrefs();addressHints();
  }catch{$("external-state").textContent="BoomURL cannot publish directly from FJ right now.";}
 }
 async function loadPages(){
  $("cf-controls").hidden=true;$("cf-signin").hidden=true;
  if(!commercial){$("cf-state").textContent="This host cannot publish directly from FJ yet.";return;}
  try{const first=await request("/studio/external/status");if(!first.pages){$("cf-state").textContent="Direct connection unavailable.";return;}
   await connectAuth();const status=await request("/studio/external/status");if(selectedHost!=="pages")return;
   if(!status.verified){$("cf-state").textContent="Sign in with a verified email.";$("cf-signin").hidden=false;return;}
   $("cf-controls").hidden=false;$("cf-state").textContent="Create a narrowly scoped temporary token.";
   if(!$("cf-slug").value)$("cf-slug").value="site-"+crypto.randomUUID().slice(0,8);
  }catch{$("cf-state").textContent="Direct connection unavailable.";}
 }
 async function pagesAction(){
  if(externalBusy||!publishUser?.emailVerified||externalBlocked("pages"))return;
  const slug=normalizeSlug($("cf-slug").value),accountId=$("cf-account").value.trim(),token=$("cf-token").value.trim(),bot=exportChoice(),who=publishUser;
  if(!slug||!/^[a-f0-9]{32}$/i.test(accountId)||!token||!$("cf-consent").checked){$("cf-state").textContent="Complete the address, account, token and terms.";return;}
  externalBusy=true;$("cf-send").disabled=true;$("cf-token").value="";$("cf-result").hidden=true;$("cf-state").textContent="Publishing…";
  try{const r=await request("/studio/external/pages/publish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accepted:true,pageCount:1,slug,accountId,token,project:publicProject(model),bot:typeof bot==="object"?bot.id:!!bot})});if(who!==publishUser||selectedHost!=="pages")return;
  await finishExternal("pages",slug,"",r,"cf-result");
  }catch(e){if(who===publishUser&&selectedHost==="pages")$("cf-state").textContent=e.message+" Revoke the temporary token after checking Cloudflare.";}
  finally{externalBusy=false;$("cf-send").disabled=false;renderExternalVerification()}
 }
 $("cf-send").onclick=pagesAction;
 let oauthConnection=null,oauthChannel=null,oauthPopup=null,oauthTimeout=null,oauthGeneration=0;
 function currentProvider(){return selectedHost==="pages"?"pages":selectedHost==="more"?$("other-host").value:null;}
 function clearGitHubGuide(){$("github-install").hidden=true;$("github-create").hidden=true;$("github-create-note").hidden=true;$("github-create").removeAttribute("href");$("github-approve").removeAttribute("href")}
 function clearOAuth(){clearGitHubGuide();$("external-messages-consent").disabled=false;oauthGeneration++;oauthConnection=null;if(oauthChannel)oauthChannel.close();oauthChannel=null;clearTimeout(oauthTimeout);oauthTimeout=null;if(oauthPopup&&!oauthPopup.closed)try{oauthPopup.close()}catch{}oauthPopup=null;$("oauth-ready").hidden=true;$("oauth-result").hidden=true;$("oauth-consent").checked=false;$("oauth-connect").disabled=false;$("oauth-personal").checked=false;$("oauth-reconnect").checked=false;$("github-install").hidden=true;$("oauth-slug").readOnly=false;$("oauth-reconnect").disabled=false;$("oauth-account").disabled=false;$("oauth-publish").textContent="Publish";}
 async function loadOAuth(){
  const provider=currentProvider(),generation=oauthGeneration;
  $("oauth-panel").hidden=true;$("oauth-connect").hidden=true;$("oauth-signin").hidden=true;$("oauth-state").textContent="";
  if(!["pages","netlify","github"].includes(provider)||!commercial)return;
  try{const first=await request("/studio/external/status");if(provider!==currentProvider()||generation!==oauthGeneration||!first.connections?.[provider])return;
   await connectAuth();const status=await request("/studio/external/status");if(provider!==currentProvider()||generation!==oauthGeneration||!status.connections?.[provider])return;
   $("provider-state").hidden=true;$("oauth-panel").hidden=false;
   if(!status.verified){$("oauth-signin").hidden=false;$("oauth-state").textContent="Sign in with a verified email.";return;}
   $("oauth-connect").hidden=false;$("oauth-state").textContent="Connect your account securely.";$("oauth-personal-label").hidden=provider!=="github";$("oauth-reconnect-label").hidden=provider!=="github";
   if(!$("oauth-slug").value)$("oauth-slug").value="site-"+crypto.randomUUID().slice(0,8);savePrefs();addressHints();
  }catch{if(generation===oauthGeneration&&provider===currentProvider())$("oauth-state").textContent="Connection unavailable.";}
 }
 function oauthRequest(provider,action,d){return request("/studio/external/oauth/"+provider+"/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)});}
 $("oauth-connect").onclick=async()=>{
  const provider=currentProvider(),who=publishUser;if(!["pages","netlify","github"].includes(provider)||!who?.emailVerified||externalBusy||externalBlocked(provider))return;
  clearOAuth();const generation=oauthGeneration;
  let popup;try{popup=window.open("about:blank","_blank");if(!popup)throw Error();popup.opener=null;}catch{$("oauth-state").textContent="Allow the sign-in tab and try again.";return;}oauthPopup=popup;
  externalBusy=true;$("oauth-connect").disabled=true;$("oauth-state").textContent="Opening provider sign-in…";
  try{const s=await oauthRequest(provider,"start",{consent:true});if(who!==publishUser||generation!==oauthGeneration||provider!==currentProvider())return;
   const u=new URL(s.authorizationUrl);if(u.protocol!=="https:"||u.username||u.password||u.hostname!==(provider==="pages"?"dash.cloudflare.com":provider==="github"?"github.com":"app.netlify.com")||u.pathname!==(provider==="pages"?"/oauth2/auth":provider==="github"?"/login/oauth/authorize":"/authorize")||!/^([a-f0-9]{64})$/.test(s.state))throw Error("Unexpected sign-in address.");
   oauthChannel=new BroadcastChannel("fj-host-"+s.state);oauthChannel.onmessage=async({data})=>{
    if(generation!==oauthGeneration||who!==publishUser||provider!==currentProvider()||data?.state!==s.state||data?.provider!==provider)return;
    oauthChannel.close();oauthChannel=null;clearTimeout(oauthTimeout);oauthTimeout=null;
    if(!data.code){$("oauth-state").textContent="Connection cancelled.";$("oauth-connect").disabled=false;return;}
    $("oauth-state").textContent="Checking the account…";
    try{const r=await oauthRequest(provider,"finish",{state:s.state,code:data.code,verifier:s.verifier});if(generation!==oauthGeneration||who!==publishUser||provider!==currentProvider())return;
     if(!Array.isArray(r.accounts)||!r.accounts.length||typeof r.ticket!=="string")throw Error("No eligible account found.");
     oauthConnection={provider,ticket:r.ticket,expires:r.expires,who};$("oauth-account").replaceChildren(...r.accounts.map(a=>Object.assign(document.createElement("option"),{value:a.id,textContent:a.name})));$("oauth-ready").hidden=false;$("oauth-connect").hidden=true;$("oauth-account").hidden=r.accounts.length===1;document.querySelector('label[for="oauth-account"]').hidden=r.accounts.length===1;$("oauth-state").textContent="Connected. Choose an account and publish.";addressHints();
    }catch(e){if(generation===oauthGeneration)$("oauth-state").textContent=e.message;}finally{$("oauth-connect").disabled=false;}
   };
   oauthTimeout=setTimeout(()=>{if(generation===oauthGeneration){clearOAuth();$("oauth-state").textContent="Sign-in expired. Connect again.";$("oauth-connect").disabled=false;}},600000);
   popup.location.href=u.href;$("oauth-state").textContent="Authorize in the new tab, then return here.";
  }catch(e){if(generation===oauthGeneration){clearOAuth();$("oauth-state").textContent=e.message;$("oauth-connect").disabled=false;}}finally{externalBusy=false;}
 };
 $("oauth-publish").onclick=async()=>{
  const conn=oauthConnection,slug=normalizeSlug($("oauth-slug").value),project=externalProject();if(externalBusy||!conn||conn.who!==publishUser||externalBlocked(conn.provider))return;
  if(!slug||!$("oauth-consent").checked||(conn.provider==="github"&&!$("oauth-personal").checked)){$("oauth-state").textContent=conn.provider==="github"?"Confirm personal, public publishing and choose an address.":"Choose an address and confirm public publishing.";return;}
  if(Date.now()/1000>=conn.expires){const guided=!!conn.resumePayload;clearOAuth();$("oauth-connect").hidden=false;$("oauth-state").textContent=guided?"Connection expired. Your draft is saved. Reconnect, then select Resume an untouched README-only repository if already created.":"Connection expired. Connect again.";return;}
  const generation=oauthGeneration,account=$("oauth-account").value;let pending=!!conn.resumePayload;externalBusy=true;$("oauth-publish").disabled=true;$("oauth-disconnect").disabled=true;$("oauth-state").textContent="Publishing…";
  try{
   let payload;
   if(conn.resumePayload){
    if(conn.resumePayload.slug!==slug||conn.resumePayload.accountId!==account||JSON.stringify(conn.resumePayload.project)!==JSON.stringify(project))throw Error("Your draft changed. Restore the original draft before continuing, or disconnect.");
    payload={...conn.resumePayload,ticket:conn.ticket};
   }else{
    const assistant=await prepareAssistant(conn.provider,slug,project,conn.who);if(generation!==oauthGeneration||conn.who!==publishUser)return;
    payload={ticket:conn.ticket,accountId:account,accepted:true,pageCount:1,slug,project,bot:assistant.id,...(conn.provider==="github"?{personalUse:true,...($("oauth-reconnect").checked?{reconnectExisting:true}:{})}:{})};
   }
   const r=await oauthRequest(conn.provider,conn.resumePayload?"resume":"publish",payload);if(generation!==oauthGeneration||conn.who!==publishUser)return;
   if(conn.provider==="github"&&["installation_required","repository_creation_required"].includes(r.status)){
    const u=new URL(r.installationUrl),repo=r.repository;
    if(u.origin!=="https://github.com"||u.search||u.hash||u.username||u.password||!/^\/apps\/[a-z0-9][a-z0-9-]+\/installations\/new$/.test(u.pathname)||typeof r.ticket!=="string"||!Number.isFinite(r.expires)||r.expires<=Date.now()/1000||r.expires>conn.expires||typeof repo!=="string"||repo.toLowerCase()!==(account+"/"+slug).toLowerCase())throw Error("Unexpected repository approval request.");
    let create=null;
    if(r.status==="repository_creation_required"){
     const v=new URL(r.repositoryUrl);
     if(v.origin!=="https://github.com"||v.pathname!=="/new"||v.hash||v.username||v.password||[...v.searchParams.keys()].length!==2||v.searchParams.get("name")!==slug||v.searchParams.get("visibility")!=="public")throw Error("Unexpected repository creation address.");
     create=v.href;
    }
    pending=true;oauthConnection={...conn,ticket:r.ticket,expires:r.expires,installationUrl:u.href,resumePayload:{...payload,ticket:undefined}};
    $("github-repository").textContent=repo;$("github-install").hidden=false;$("github-create").hidden=$("github-create-note").hidden=!create;
    if(create)$("github-create").href=create;else $("github-create").removeAttribute("href");
    $("github-approve").href=u.href;$("oauth-slug").readOnly=true;$("oauth-reconnect").disabled=true;$("oauth-account").disabled=true;$("external-messages-consent").disabled=true;
    $("oauth-publish").textContent="Continue publishing";$("oauth-state").textContent=create?"Create the new repository, then approve it.":"Approve only this new repository.";return;
   }
   pending=false;
   await finishExternal(conn.provider,slug,$("oauth-account").value,r);
  }catch(e){if(generation===oauthGeneration)$("oauth-state").textContent=e.message;}finally{externalBusy=false;$("oauth-publish").disabled=false;$("oauth-disconnect").disabled=false;if(generation===oauthGeneration&&!pending){oauthConnection=null;$("oauth-ready").hidden=true;$("oauth-connect").hidden=false;clearGitHubGuide();$("external-messages-consent").disabled=false;$("oauth-slug").readOnly=false;$("oauth-reconnect").disabled=false;$("oauth-account").disabled=false;$("oauth-publish").textContent="Publish";}renderExternalVerification()}
 };
 $("oauth-disconnect").onclick=async()=>{const c=oauthConnection;clearOAuth();$("oauth-connect").hidden=false;$("oauth-state").textContent="Disconnected.";if(c)try{await oauthRequest(c.provider,"disconnect",{ticket:c.ticket})}catch{}};
 function externalPayload(bot){return {accepted:$("boom-consent").checked,pageCount:1,slug:normalizeSlug($("boom-slug").value),project:externalProject(),bot};}
 async function boomAction(publish){
  if(externalBusy||!publishUser?.emailVerified||externalBlocked("boomurl"))return;
  let payload=externalPayload(externalChallenge?.bot),serialized=JSON.stringify(payload);const who=publishUser;
  if(!payload.accepted||!payload.slug){$("external-state").textContent="Choose an address and accept the terms.";return;}
  if(publish&&(!externalChallenge||externalChallenge.fingerprint!==serialized||!/^\d{6}$/.test($("boom-code").value))){$("external-state").textContent="Enter a valid code for this unchanged page.";return;}
  externalBusy=true;$("boom-code-request").disabled=$("boom-send").disabled=true;
  try{if(!publish){const assistant=await prepareAssistant("boomurl",payload.slug,payload.project,who);if(who!==publishUser||selectedHost!=="boom")return;payload=externalPayload(assistant.id);serialized=JSON.stringify(payload);}
   const body=publish?{...payload,challenge:externalChallenge.id,code:$("boom-code").value}:payload;
   $("boom-code").value="";if(publish){externalChallenge=null;$("external-messages-consent").disabled=false;$("boom-verify").hidden=true;}
   $("external-state").textContent=publish?"Publishing…":"Sending code…";
   const r=await request("/studio/external/boomurl/"+(publish?"publish":"request"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   if(who!==publishUser||selectedHost!=="boom")return;
   if(!publish){externalChallenge={id:r.challenge,fingerprint:serialized,bot:payload.bot};$("external-messages-consent").disabled=true;$("boom-verify").hidden=false;$("boom-code").focus();$("external-state").textContent="Enter the code from your email.";}
   else await finishExternal("boomurl",payload.slug,"",r);
  }catch(e){if(who===publishUser&&selectedHost==="boom")$("external-state").textContent=e.message;}
  finally{externalBusy=false;$("boom-code-request").disabled=$("boom-send").disabled=false;renderExternalVerification()}
 }
 $("boom-code-request").onclick=()=>boomAction(false);$("boom-send").onclick=()=>boomAction(true);
 function addressHints(){
  const hint=(id,field,build)=>{
   const raw=$(field).value.trim(),slug=normalizeSlug(raw);
   $(id).textContent=raw&&!slug?"Use 2–40 letters, numbers or hyphens.":build(slug||"my-site");
  };
  hint("fj-expected-url","publish-slug",slug=>{
   let origin="FJ public address";try{const u=new URL(publishState?.publicationOrigin);if(u.protocol==="https:"&&u.origin===publishState.publicationOrigin&&!u.username&&!u.password)origin=u.origin;}catch{}
   const shown=$("published-link"),verified=!shown.hidden&&!editPending&&!editStale&&publicSiteURL({slug,url:shown.getAttribute("href")},publishState?.publicationOrigin),known=managedVisibility.get(slug);
   if(known?.visibility==="hidden"){return "Hidden: "+origin+"/s/"+slug}
   return verified?"Live: "+verified:"Expected: "+origin+"/s/"+slug+" · not verified";
  });
  const provider=currentHost(),out=$("external-expected-url"),record=verificationRecords.get(verificationHost());
   const field={drop:"drop-slug",pages:"oauth-slug",netlify:"oauth-slug",github:"oauth-slug",boom:"boom-slug"}[provider];
   if(field&&record?.phase==="verified"&&record.slug===normalizeSlug($(field).value)&&(!record.claimExpires||record.claimExpires>Date.now()/1000)){
    out.textContent=(record.claim?"Live preview: ":"Live: ")+record.url;return;
   }
  if(provider==="drop")hint("external-expected-url","drop-slug",slug=>"Expected: https://"+slug+".<assigned>.workers.dev · assigned on preview");
  else if(provider==="pages")hint("external-expected-url","oauth-slug",slug=>"Expected: https://"+slug+".pages.dev · provider may assign a suffix");
  else if(provider==="netlify")hint("external-expected-url","oauth-slug",slug=>"Expected: https://"+slug+".netlify.app · availability not confirmed");
  else if(provider==="github")hint("external-expected-url","oauth-slug",slug=>{
   const value=oauthConnection?.provider==="github"?$("oauth-account").value:"",account=/^[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(value)?value.toLowerCase():"your-account";
   return "Expected: https://"+account+".github.io/"+slug+"/ · availability not confirmed";
  });
  else if(provider==="boom")hint("external-expected-url","boom-slug",slug=>"Expected: https://"+slug+".boomurl.me or https://boomurl.me/"+slug+" · provider confirms");
  else out.textContent={firebase:"Address assigned by Firebase, such as your-project.web.app.",gitlab:"Address assigned by GitLab Pages after deployment.",neocities:"Address assigned by Neocities, such as your-site.neocities.org."}[provider]||"";
 }
 function chooseHost(host){
  if(editMode())host="fj";
  const previous=lastChosenHost;
  if(selectedHost!==host||host==="more")clearExternal();selectedHost=host;
  const selected=currentHost();
  $("external-messages-option").hidden=!["drop","pages","boom","github","netlify"].includes(selected);
  const slugField={fj:"publish-slug",drop:"drop-slug",boom:"boom-slug",pages:"oauth-slug",github:"oauth-slug",netlify:"oauth-slug"}[selected];
  if(slugField&&previous!==null&&selected!==previous)$(slugField).value=prefs.slugs?.[selected]||"";
  lastChosenHost=selected;savePrefs();addressHints();
  for(const id of ["signin","drop-signin","external-signin","oauth-signin","profile-login"]){const a=$(id);if(a)a.href="/sign-in/?next="+encodeURIComponent(draftUrl(draftId,"publish",selected))}
  for(const btn of document.querySelectorAll(".host-choice"))btn.setAttribute("aria-pressed",String(btn.dataset.host===selected));
  $("host-more").setAttribute("aria-pressed",String(host==="more"));
  const fj=host==="fj",drop=host==="drop",pages=host==="pages",boom=host==="boom",more=host==="more";
  $("fj-plan").hidden=!fj;$("independent").hidden=fj;$("drop-panel").hidden=!drop;$("more-hosts").hidden=true;$("boom-publish").hidden=!boom;$("cf-publish").hidden=true;
  $("drop-steps").hidden=!drop;$("pages-steps").hidden=!pages;$("other-steps").hidden=!(more||boom);
  const other=more?extraHosts[$("other-host").value]:boom?{url:"https://boomurl.com/",name:"BoomURL",summary:"Free static site with a small ad. Provider limits apply.",steps:["Open BoomURL and upload the exported HTML or folder.","Choose a name and confirm your email code.","Open your public address. Skip ad-free paid hosting."]}:null;
  $("open-provider").href=other?other.url:drop?"https://www.cloudflare.com/drop/":"https://dash.cloudflare.com/?to=/:account/workers-and-pages";
  $("open-provider").textContent=other?"Open "+other.name:drop?"Open Drop":"Open Pages";
  $("provider-heading").textContent=other?other.name:drop?"Cloudflare Drop":"Cloudflare Pages";
  $("external-summary").textContent=other?other.summary:drop?"Free preview; claim to keep it.":"Free hosting in your Cloudflare account.";
  $("provider-state").hidden=!(drop||pages||more);$("provider-state").textContent="Direct publishing is not available from FJ yet. Choose another host.";$("advanced-host").open=false;$("cf-publish").open=false;
  $("other-steps").replaceChildren(...(other?.steps||[]).map(t=>Object.assign(document.createElement("li"),{textContent:t})));
  chooseView(fj);if(boom)loadExternal();else if(drop)loadDrop();else if(pages||more)loadOAuth();renderExternalVerification();
 }
 for(const btn of document.querySelectorAll(".host-choice"))btn.onclick=()=>{if(externalBusy||verificationBusy||selectedHost==="drop"&&$("drop-publish").disabled&&!verificationRecords.has("drop"))return;const id=btn.dataset.host;if(Object.hasOwn(extraHosts,id)){$("other-host").value=id;chooseHost("more");}else chooseHost(id);};
 $("host-more").onclick=()=>{if(!externalBusy&&!verificationBusy)chooseHost("more")};
 const chosenParam=badDraft?null:params.get("host"),chosen=editMode()?"fj":DRAFT_HOSTS.includes(chosenParam)?chosenParam:prefs.host||"fj";
 $("bot-name").value=$("external-bot-name").value=prefs.botName??"Site Assistant";
 $("publish-slug").value=editMeta?.slug||prefs.slugs?.fj||"";
 if(editMode()){$("destinations").hidden=true;$("extra-plan").hidden=true;$("publish-slug").readOnly=true;$("publish-heading-title").textContent="Update website";$("publish-top").textContent="Update";$("preview-publish").textContent="Update";$("edit-site-banner").hidden=false;$("edit-site-banner").textContent=editMeta?"Editing /"+editMeta.slug+" · Same address and billing.":"Invalid edit draft. Open the website again.";document.querySelector(".publish-heading .overview").hidden=true;}
 const initialSlugField={drop:"drop-slug",boom:"boom-slug",pages:"oauth-slug",github:"oauth-slug",netlify:"oauth-slug"}[chosen];
 if(initialSlugField)$(initialSlugField).value=prefs.slugs?.[chosen]||"";
 if(Object.hasOwn(extraHosts,chosen)){$("other-host").value=chosen;chooseHost("more")}else chooseHost(chosen);

 $("other-host").onchange=()=>chooseHost("more");
 function showStep(step,scroll=true){
  if(!['style','details','content','preview','publish'].includes(step)||step==="publish"&&mediaPending.size)return;
  if(step==="publish")chooseView(!$("fj-plan").hidden);else if(step==="preview")renderPreview();
  document.body.dataset.step=step;for(const tab of document.querySelectorAll('.steps [data-step]'))tab.setAttribute('aria-pressed',String(tab.dataset.step===step));
  for(const section of document.querySelectorAll('.editor-step'))section.hidden=section.id!=='step-'+step;
  const order=['style','details','content','preview','publish'],i=order.indexOf(step);
  $("step-back").hidden=i===0; $("step-next").hidden=i===order.length-1;
  $("step-next").textContent=step==='content'?'Preview':'Next';
  $("step-back").onclick=()=>showStep(order[Math.max(0,i-1)]);
  $("step-next").onclick=()=>showStep(order[Math.min(order.length-1,i+1)]);
  if(scroll)document.querySelector('.steps').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 for(const tab of document.querySelectorAll('.steps [data-step]'))tab.addEventListener('click',()=>showStep(tab.dataset.step));
 $("preview-edit").onclick=()=>showStep('details');$("preview-publish").onclick=()=>showStep('publish');
 $("publish").addEventListener("click",publishPage);$("publish-top").addEventListener("click",()=>showStep('publish'));const requestedStep=new URLSearchParams(location.search).get('step');showStep(['style','details','content','preview','publish'].includes(requestedStep)?requestedStep:'style',false);
 $("copy-published").addEventListener('click',async()=>{if($("published-link").hidden)return;try{await navigator.clipboard.writeText($("published-link").href);renderPublish('Public URL copied.')}catch{renderPublish('Copy the verified public URL using the link.')}});
 sync();refreshPublish();if(params.get("sites")==="1")$("my-websites").open=true;
}
