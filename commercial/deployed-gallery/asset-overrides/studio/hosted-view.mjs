import {cleanCalendarEvent,cleanUtilities,siteUtilityMarkup,utilityStyles} from "./site-utilities.mjs";
// Shared by Studio's sandbox preview and the public Worker. No account or network access.
export const botLabel=s=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'-]{0,31}$/u.test(s)&&s.trim()===s&&!/\b(?:official|admin|support|verification|payment|password|login|stripe|cloudflare|firebase|FJ)\b/i.test(s);
export const assistantName=project=>botLabel(project?.botName)?project.botName:project?.botChangedAt&&!project?.botName?null:'Site Assistant';
export const validSlug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(s)&&!s.endsWith('-');
export const themes={
 orbit:{bg:"#101321",fg:"#f3f5ff",sub:"#b8c2df",accent:"#a7ffc6",card:"#1d2337",font:"system-ui, sans-serif"},
 linen:{bg:"#191614",fg:"#faefe3",sub:"#cdbfb4",accent:"#ffbe86",card:"#2f2622",font:"Georgia, serif"},
 forest:{bg:"#142a22",fg:"#f5f6e8",sub:"#bbd4c0",accent:"#d1ed92",card:"#203c31",font:"system-ui, sans-serif"},
 signal:{bg:"#191729",fg:"#fff9e8",sub:"#cdc5da",accent:"#ffdc53",card:"#302848",font:"system-ui, sans-serif"},
 neon:{bg:"#100c22",fg:"#f9f2ff",sub:"#cdc0f2",accent:"#dba3ff",card:"#221a40",font:"system-ui, sans-serif"},
 obsidian:{bg:"#0b1013",fg:"#f5f4ec",sub:"#b9c3c4",accent:"#e7c787",card:"#171e22",font:"Georgia, serif"},
 lunar:{bg:"#061b30",fg:"#eff8ff",sub:"#b5d1ef",accent:"#81dfff",card:"#142e4a",font:"system-ui, sans-serif"},
 ember:{bg:"#1a1016",fg:"#fff0eb",sub:"#e9bdbb",accent:"#ff996d",card:"#341f2a",font:"system-ui, sans-serif"}
};
export const translations={en:["Email","Call","WhatsApp","Location","Hours"],am:["ኢሜይል","ይደውሉ","ዋትሳፕ","አድራሻ","የስራ ሰዓት"],ar:["البريد الإلكتروني","اتصل","واتساب","الموقع","ساعات العمل"],fr:["E-mail","Appeler","WhatsApp","Lieu","Horaires"],sw:["Barua pepe","Piga simu","WhatsApp","Mahali","Saa za kazi"],sv:["E-post","Ring","WhatsApp","Plats","Öppettider"],so:["Iimayl","Wac","WhatsApp","Goobta","Saacadaha"],om:["Imeelii","Bilbili","WhatsApp","Bakka","Sa'aatii hojii"],ti:["ኢመይል","ደውሉ","ዋትሳፕ","ኣድራሻ","ሰዓት ስራሕ"]};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function internationalNumber(value){const raw=String(value||"").trim();if(!/^\+[0-9 ()-]+$/.test(raw))return "";const digits=raw.replace(/\D/g,"");return /^[1-9][0-9]{6,14}$/.test(digits)?digits:"";}

// Deliberately narrow subset. Never pass user-supplied query parameters or encoded headers.
export function validEmail(s){
 if(typeof s!=="string"||s.length>254||/[^a-zA-Z0-9_.+@-]/.test(s))return false;
 const [local,domain,...more]=s.split("@");
 return !more.length&&!!domain&&/^[A-Za-z0-9_+.-]{1,64}$/.test(local)&&
  !local.startsWith(".")&&!local.endsWith(".")&&!local.includes("..")&&
  /^[a-zA-Z]{2,63}$/.test(domain.split(".").at(-1))&&domain.includes(".")&&
  domain.split(".").every(label=>/^[a-zA-Z0-9-]{1,63}$/.test(label)&&!label.startsWith("-")&&!label.endsWith("-"));
}
// Shared browser/server validator: canonical, bounded, static raster only.
export const STUDIO_IMAGE_LIMITS=Object.freeze({photo:Object.freeze({bytes:32768,edge:1200}),logo:Object.freeze({bytes:8192,edge:512})});
const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
function pngDimensions(b){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length<45||![137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x)||v.getUint32(8)!==13||ascii(b,12,4)!=='IHDR')return null;
 const w=v.getUint32(16),h=v.getUint32(20),allowed=new Set(['IHDR','PLTE','IDAT','IEND','tRNS','pHYs','sRGB','gAMA','cHRM']);
 let pos=8,head=false,idat=false,ended=false,closedData=false;
 while(pos+12<=b.length){
  const n=v.getUint32(pos),tag=ascii(b,pos+4,4),end=pos+12+n;
  if(end>b.length||!allowed.has(tag))return null;
  let crc=0xffffffff;
  for(let j=pos+4;j<end-4;j++){crc^=b[j];for(let z=0;z<8;z++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  if(((crc^0xffffffff)>>>0)!==v.getUint32(end-4))return null;
  if(tag==='IHDR'){if(head||pos!==8||n!==13)return null;head=true;}
  else if(!head)return null;
  if(tag==='IDAT'){if(closedData||n===0)return null;idat=true;}
  else if(idat)closedData=true;
  if(tag==='IEND'){if(n!==0||end!==b.length||!idat)return null;ended=true;break;}
  pos=end;
 }
 return ended?[w,h]:null;
}
// Browser Canvas may attach a small standard RGB color profile. It is not EXIF or user text.
function colorProfile(b,p,n){
 if(n<132||n>4096||p+n>b.length)return false;
 const v=new DataView(b.buffer,b.byteOffset+p,n),count=v.getUint32(128);
 if(v.getUint32(0)!==n||ascii(b,p+36,4)!=='acsp'||ascii(b,p+16,4)!=='RGB '||!['XYZ ','Lab '].includes(ascii(b,p+20,4))||count>32||132+12*count>n)return false;
 for(let i=0;i<count;i++){const offset=v.getUint32(136+12*i),length=v.getUint32(140+12*i);if(offset<132||offset+length>n)return false;}
 return true;
}
function jpegDimensions(b){
 if(b.length<28||b[0]!==255||b[1]!==216)return null;
 let i=2,w=0,h=0,scans=0,entropy=false,scanBytes=0,icc=false;
 while(i<b.length){
  if(entropy&&b[i]!==255){scanBytes++;i++;continue;}
  if(b[i++]!==255)return null;
  while(i<b.length&&b[i]===255)i++;
  if(i>=b.length)return null;
  const m=b[i++];
  if(entropy&&(m===0||m>=0xd0&&m<=0xd7)){scanBytes++;continue;}
  if(entropy){if(!scanBytes)return null;entropy=false;scanBytes=0;}
  if(m===0xd9)return i===b.length&&scans&&w&&h?[w,h]:null;
  if(i+2>b.length)return null;
  const n=b[i]*256+b[i+1],p=i+2,end=i+n;
  if(n<2||end>b.length)return null;
  // Canvas JPEG permits a basic JFIF header. Reject EXIF, comments, thumbnails and arbitrary APP metadata.
  if(m===0xe0){if(n!==16||ascii(b,p,5)!=='JFIF\0'||b[p+12]!==0||b[p+13]!==0)return null;}
  else if(m===0xe2){if(icc||n<148||ascii(b,p,12)!=='ICC_PROFILE\0'||b[p+12]!==1||b[p+13]!==1||!colorProfile(b,p+14,n-16))return null;icc=true;}
  else if(m===0xee){if(n!==14||ascii(b,p,5)!=='Adobe')return null;}
  else if([0xc0,0xc1,0xc2].includes(m)){
   if(w||h||n<11||b[p]!==8)return null;
   h=b[p+1]*256+b[p+2];w=b[p+3]*256+b[p+4];const components=b[p+5];
   if(![1,3].includes(components)||n!==8+3*components)return null;
  }else if(m===0xda){
   const components=b[p];if(!w||!h||!components||components>3||n!==6+2*components)return null;
   scans++;entropy=true;
  }else if(![0xc4,0xdb,0xdd].includes(m))return null;
  i=end;
 }
 return null;
}
function webpDimensions(b){
 if(b.length<24)return null;const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(ascii(b,0,4)!=='RIFF'||ascii(b,8,4)!=='WEBP'||v.getUint32(4,true)!==b.length-8)return null;
 let i=12,w=0,h=0,actual=false,extended=false,alpha=false,icc=false,wantsICC=false;
 while(i+8<=b.length){
  const tag=ascii(b,i,4),n=v.getUint32(i+4,true),p=i+8,end=p+n+(n%2);
  if(end>b.length||(n%2&&b[end-1]!==0))return null;
  if(tag==='VP8X'){
   if(extended||i!==12||n!==10||(b[p]&~48)!==0||b[p+1]||b[p+2]||b[p+3])return null;extended=true;wantsICC=!!(b[p]&32);
   w=1+b[p+4]+(b[p+5]<<8)+(b[p+6]<<16);h=1+b[p+7]+(b[p+8]<<8)+(b[p+9]<<16);
  }else if(tag==='ICCP'){if(!extended||!wantsICC||icc||alpha||actual||!colorProfile(b,p,n))return null;icc=true;}
  else if(tag==='ALPH'){if(!extended||alpha||actual||n<2)return null;alpha=true;}
  else if(tag==='VP8 '||tag==='VP8L'){
   if(actual)return null;let fw,fh;
   if(tag==='VP8 '){if(n<10||(b[p]&1)||b[p+3]!==157||b[p+4]!==1||b[p+5]!==42)return null;fw=v.getUint16(p+6,true)&16383;fh=v.getUint16(p+8,true)&16383;}
   else{if(n<5||b[p]!==47||alpha)return null;const x=v.getUint32(p+1,true);if((x>>>29)!==0)return null;fw=(x&16383)+1;fh=((x>>>14)&16383)+1;}
   if((w&&w!==fw)||(h&&h!==fh))return null;w=fw;h=fh;actual=true;
  }else return null; // No EXIF/XMP/animation or unknown data.
  i=end;
 }
 return actual&&i===b.length&&icc===wantsICC?[w,h]:null;
}
function inspectStudioImage(value,kind){
 const limit=STUDIO_IMAGE_LIMITS[kind];if(!limit||typeof value!=='string'||value.length>Math.ceil(limit.bytes/3)*4+24)return null;
 const m=value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!m||m[2].length%4!==0)return null;
 try{
  const raw=atob(m[2]);if(raw.length>limit.bytes||raw.length<24||btoa(raw)!==m[2])return null;
  const b=Uint8Array.from(raw,x=>x.charCodeAt(0)),size=m[1]==='png'?pngDimensions(b):m[1]==='jpeg'?jpegDimensions(b):webpDimensions(b);
  return size&&size.every(v=>Number.isSafeInteger(v)&&v>0&&v<=limit.edge)?{src:value,width:size[0],height:size[1]}:null;
 }catch{return null;}
}
export const studioImage=(value,kind)=>inspectStudioImage(value,kind)?.src??null;
// Exact built-in FJ mark from the repository's favicon.svg. This is never user-provided SVG.
const OWNER_FAVICON='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+CiAgPHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjMTAxODI3Ii8+CiAgPHRleHQgeD0iMzIiIHk9IjQ0IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMzIiIGZvbnQtd2VpZ2h0PSI3MDAiIGZpbGw9IiNmZmZmZmYiPmZqPC90ZXh0Pgo8L3N2Zz4K';
function favicon(x,ownerFallback=false){
 const src=studioImage(x.logo,'logo')||(ownerFallback===true?OWNER_FAVICON:null);
 return src?'<link rel="icon" type="'+src.slice(5,src.indexOf(';'))+'" href="'+escape(src)+'">':'';
}

const image=(x,kind)=>{const item=inspectStudioImage(x[kind],kind);return item?'<img class="studio-'+kind+'" width="'+item.width+'" height="'+item.height+'" alt="'+(kind==='logo'?escape(x.name||''):'')+'"'+(kind==='photo'?' decoding="async"':'')+' src="'+item.src+'">':'';};
const styles=t=>
':root{color-scheme:dark;--bg:'+t.bg+';--fg:'+t.fg+';--sub:'+t.sub+';--a:'+t.accent+';--card:'+t.card+';font-family:'+t.font+'}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 75% 0%,var(--card) 0%,transparent 55%),var(--bg);color:var(--fg);line-height:1.55}header,main,footer{max-width:1120px;margin:auto;padding:24px clamp(20px,7vw,80px)}header,footer{overflow-wrap:anywhere}header{display:flex;align-items:center;justify-content:space-between;font-weight:800;border-bottom:1px solid var(--card);gap:10px}a{color:var(--a)}.hero{padding:clamp(35px,8vw,95px) 0}.badge{color:var(--a);font-size:.77rem;letter-spacing:.18em;text-transform:uppercase;font-weight:bold}h1{font-size:clamp(2.6rem,7vw,5.8rem);line-height:1.02;letter-spacing:-.055em;overflow-wrap:anywhere;white-space:pre-wrap;margin:12px 0 24px}p{color:var(--sub);white-space:pre-wrap;overflow-wrap:anywhere}.hero p:not(.badge){font-size:clamp(1rem,2.4vw,1.35rem);max-width:65ch}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px}article{padding:clamp(20px,4vw,32px);border:1px solid color-mix(in srgb,var(--a) 18%,transparent);border-radius:16px;background:var(--card);overflow-wrap:anywhere}h2{font-size:1.4rem;margin:0 0 12px}.price{font-weight:bold;color:var(--a);font-size:1.15rem}.contact-links{display:flex;flex-wrap:wrap;gap:8px}.cta{display:inline-block;padding:12px 20px;background:var(--a);color:var(--bg);border-radius:10px;font-weight:bold;text-decoration:none;margin-top:8px}footer{font-size:.86rem;color:var(--sub);border-top:1px solid var(--card);margin-top:24px}';
const text=v=>typeof v==="string"?v.trim():"";
export function render(project,slug,ownerFallback=false,options={}){
 const x={};
 for(const key of ["name","tagline","description","industry","theme","language","location","hours","contact","phone","whatsapp","currency","action"])x[key]=text(project[key]);
 if(!Object.hasOwn(themes,x.theme))x.theme="orbit";
 if(!Object.hasOwn(translations,x.language))x.language="en";
 x.photo=project.photo;x.logo=project.logo;
 x.calendarEvent=cleanCalendarEvent(project.calendarEvent);x.utilities=cleanUtilities(project.utilities);x.utilitySiteId=validSlug(slug)?slug:"";
 x.blocks=project.blocks.map(b=>({title:text(b.title),body:text(b.body),price:text(b.price)}));
 const name=assistantName(project),bot=validSlug(slug)&&name?assistantWidget(slug,name,x.name):'';
 const mail=validEmail(x.contact)?x.contact:"",phone=internationalNumber(x.phone);
 const words=translations[x.language];
 const action=["Request a booking","Ask about an order","Request a quote","RSVP"].includes(x.action)?x.action:"";
 const link=(href,label)=>'<a class="cta" href="'+escape(href)+'">'+escape(label)+'</a>';
 const contacts=[
  mail&&link("mailto:"+mail+(action?"?subject="+encodeURIComponent(action):""),words[0]),
  phone&&link("tel:+"+phone,words[1]),
  phone&&link("sms:+"+phone,"SMS")
 ].filter(Boolean).join("");
 // Always display destinations. Third-party website links are excluded on FJ hosting.
 const contact=[x.contact,phone?"+"+phone:x.phone,x.whatsapp].map((value,i)=>value?
   '<p><strong>'+words[i]+'</strong> · <bdi dir="ltr">'+escape(value)+'</bdi></p>':"").join("");
 const identity='<header>'+image(x,'logo')+'<span>'+escape(x.name)+'</span></header>';
 const hero='<section class="hero"><h1>'+escape(x.name)+'</h1>'+
  '<h2>'+escape(x.tagline)+'</h2><p>'+escape(x.description)+'</p>';
 const end='';
 return page(x,identity,hero,contact,contacts+messageCTA(options.messageUrl,slug),bot,end,ownerFallback===true&&slug==='jimyasset');
}
export function renderExport(x,includeBot,options={}){
 const mail=validEmail(x.contact)?x.contact:"";
 const words=translations[x.language],phone=internationalNumber(x.phone),wa=internationalNumber(x.whatsapp);
 const link=(href,label)=>'<a class="cta" href="'+escape(href)+'">'+escape(label)+'</a>';
 const contacts=[mail&&link("mailto:"+mail+(x.action?"?subject="+encodeURIComponent(x.action):""),words[0]),phone&&link("tel:+"+phone,words[1]),phone&&link("sms:+"+phone,"SMS"),wa&&link("https://wa.me/"+wa,words[2])].filter(Boolean).join("");
 const identity='<header>'+image(x,'logo')+'<span>'+escape(x.name)+'</span></header>';
 const hero='<section class="hero"><h1>'+escape(x.tagline)+'</h1><p>'+escape(x.description)+'</p>';
 const profile=includeBot&&typeof includeBot.id==='string'&&/^x_[a-f0-9]{32}$/.test(includeBot.id)&&botLabel(includeBot.name);
 x={...x,utilitySiteId:profile&&includeBot.shareEligible===true?includeBot.id:""};
 const end=includeBot===true?'<footer><a target="_blank" rel="noopener noreferrer" href="https://fj-studio-commerce.jimyass.workers.dev/bot/">FJ Bot · General help (not site-specific)</a></footer>':'';
 return page(x,identity,hero,"",contacts+messageCTA(options.messageUrl,profile?includeBot.id:null),profile?assistantWidget(includeBot.id,includeBot.name,x.name):"",end);
}
function messageCTA(url,id){return typeof id==='string'&&(/^[a-z0-9][a-z0-9-]{1,39}$/.test(id)||/^x_[a-f0-9]{32}$/.test(id))&&url==='https://fj-studio-commerce.jimyass.workers.dev/site-message/?site='+id?'<a class="cta" rel="noopener noreferrer" target="_blank" href="'+escape(url)+'">Leave a message</a>':'';}
function assistantWidget(id,name,site){return '<aside class="fj-site-assistant" aria-label="Website assistant"><details class="assistant-info"><summary aria-label="About '+escape(name)+'">i</summary><div class="assistant-panel"><strong>'+escape(name)+'</strong><p>Help with '+escape(site)+', chat, practical tools and research.</p><small>Site help is free. Cloud AI uses verified sign-in and shared free limits.</small></div></details><a class="assistant-open" target="_blank" rel="noopener noreferrer" href="https://fj-studio-commerce.jimyass.workers.dev/bot/?site='+escape(id)+'">Ask '+escape(name)+'</a></aside>';}
function page(x,identity,hero,contact,contacts,bot,end,ownerFallback=false){
 const t=themes[x.theme],words=translations[x.language];
 const tools=siteUtilityMarkup(x,{email:validEmail(x.contact)?x.contact:"",phone:internationalNumber(x.phone),whatsapp:internationalNumber(x.whatsapp),siteId:x.utilitySiteId});
 const details=(x.location?'<p><strong>'+words[3]+'</strong> · '+escape(x.location)+'</p>':'')+(x.hours?'<p><strong>'+words[4]+'</strong> · '+escape(x.hours)+'</p>':'');
 const blocks=x.blocks.map(b=>'<article><h2>'+escape(b.title)+'</h2><p>'+escape(b.body)+'</p>'+(b.price?'<p class="price">'+escape(b.price)+(x.currency?' '+escape(x.currency):'')+'</p>':'')+'</article>').join("");
 return '<!doctype html><html lang="'+x.language+'" dir="'+(x.language==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><meta name="description" content="'+escape(x.description)+'"><title>'+escape(x.name||"My website")+'</title>'+favicon(x,ownerFallback)+'<style>'+
  styles(t)+utilityStyles(x.utilities,x.calendarEvent)+'.studio-logo{width:clamp(44px,9vw,88px);height:auto;max-height:88px;object-fit:contain;flex:0 0 auto}header{justify-content:flex-start}.studio-photo{display:block;width:min(100%,760px);height:auto;max-height:560px;object-fit:contain;border-radius:16px;margin:20px 0}main:has(.fj-site-assistant){padding-bottom:100px}main,.cta,header span{overflow-wrap:anywhere;min-width:0}.cta{max-width:100%}.fj-site-assistant{position:fixed;right:clamp(12px,3vw,30px);bottom:clamp(12px,3vw,30px);z-index:10;max-width:calc(100vw - 24px);text-align:start;display:flex;align-items:center;gap:6px;pointer-events:none}.assistant-open,.assistant-info summary{pointer-events:auto;background:var(--a);color:var(--bg);border-radius:999px;padding:12px 18px;font-weight:800;box-shadow:0 6px 24px #0006;overflow-wrap:anywhere;max-width:calc(100vw - 68px);text-decoration:none}.assistant-info summary{cursor:pointer;list-style:none;padding:10px 15px;border:1px solid var(--a);background:var(--card);color:var(--fg)}.assistant-info summary::-webkit-details-marker{display:none}.assistant-panel{pointer-events:auto;position:absolute;bottom:calc(100% + 10px);right:0;width:min(316px,calc(100vw - 24px));padding:15px;border:1px solid var(--a);border-radius:14px;background:var(--card);color:var(--fg);box-shadow:0 12px 35px #0007}.assistant-panel p{margin:8px 0;font-size:.95rem!important}.assistant-panel small{display:block;color:var(--sub);margin-top:8px;font-size:.78rem}footer{padding-bottom:92px}</style></head><body>'+
  identity+'<main>'+hero+image(x,'photo')+details+contact+'<div class="contact-links">'+contacts+'</div>'+tools+bot+
  '</section><section class="cards" aria-label="More information">'+blocks+'</section></main>'+end+'</body></html>';
}
