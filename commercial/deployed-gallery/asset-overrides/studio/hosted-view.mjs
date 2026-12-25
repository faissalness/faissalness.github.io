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
const styles=t=>
':root{color-scheme:dark;--bg:'+t.bg+';--fg:'+t.fg+';--sub:'+t.sub+';--a:'+t.accent+';--card:'+t.card+';font-family:'+t.font+'}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 75% 0%,var(--card) 0%,transparent 55%),var(--bg);color:var(--fg);line-height:1.55}header,main,footer{max-width:1120px;margin:auto;padding:24px clamp(20px,7vw,80px)}header,footer{overflow-wrap:anywhere}header{display:flex;align-items:center;justify-content:space-between;font-weight:800;border-bottom:1px solid var(--card);gap:10px}a{color:var(--a)}.hero{padding:clamp(35px,8vw,95px) 0}.badge{color:var(--a);font-size:.77rem;letter-spacing:.18em;text-transform:uppercase;font-weight:bold}h1{font-size:clamp(2.6rem,7vw,5.8rem);line-height:1.02;letter-spacing:-.055em;overflow-wrap:anywhere;white-space:pre-wrap;margin:12px 0 24px}p{color:var(--sub);white-space:pre-wrap;overflow-wrap:anywhere}.hero p:not(.badge){font-size:clamp(1rem,2.4vw,1.35rem);max-width:65ch}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px}article{padding:clamp(20px,4vw,32px);border:1px solid color-mix(in srgb,var(--a) 18%,transparent);border-radius:16px;background:var(--card);overflow-wrap:anywhere}h2{font-size:1.4rem;margin:0 0 12px}.price{font-weight:bold;color:var(--a);font-size:1.15rem}.contact-links{display:flex;flex-wrap:wrap;gap:8px}.cta{display:inline-block;padding:12px 20px;background:var(--a);color:var(--bg);border-radius:10px;font-weight:bold;text-decoration:none;margin-top:8px}footer{font-size:.86rem;color:var(--sub);border-top:1px solid var(--card);margin-top:24px}';
const text=v=>typeof v==="string"?v.trim():"";
export function render(project,slug){
 const x={};
 for(const key of ["name","tagline","description","industry","theme","language","location","hours","contact","phone","whatsapp","currency","action"])x[key]=text(project[key]);
 if(!Object.hasOwn(themes,x.theme))x.theme="orbit";
 if(!Object.hasOwn(translations,x.language))x.language="en";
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
 const identity='<header><span>'+escape(x.name)+'</span><span>User-generated website</span></header>';
 const badge=x.industry&&x.industry!=="auto"?'<p class="badge">'+escape(x.industry)+'</p>':"";
 const hero='<section class="hero">'+badge+'<h1>'+escape(x.name)+'</h1>'+
  '<h2>'+escape(x.tagline)+'</h2><p>'+escape(x.description)+'</p>';
 const end='<footer>No payment, login or account verification forms are hosted on this page.</footer>';
 return page(x,identity,hero,contact,contacts,bot,end);
}
export function renderExport(x,includeBot){
 const mail=validEmail(x.contact)?x.contact:"";
 const words=translations[x.language],phone=internationalNumber(x.phone),wa=internationalNumber(x.whatsapp);
 const link=(href,label)=>'<a class="cta" href="'+escape(href)+'">'+escape(label)+'</a>';
 const contacts=[mail&&link("mailto:"+mail+(x.action?"?subject="+encodeURIComponent(x.action):""),words[0]),phone&&link("tel:+"+phone,words[1]),phone&&link("sms:+"+phone,"SMS"),wa&&link("https://wa.me/"+wa,words[2])].filter(Boolean).join("");
 const identity='<header><span>'+escape(x.name)+'</span></header>';
 const hero='<section class="hero"><p class="badge">'+escape(x.name)+'</p><h1>'+escape(x.tagline)+'</h1><p>'+escape(x.description)+'</p>';
 const profile=includeBot&&typeof includeBot.id==='string'&&/^x_[a-f0-9]{32}$/.test(includeBot.id)&&botLabel(includeBot.name);
 const end='<footer>'+(includeBot===true?'<a target="_blank" rel="noopener noreferrer" href="https://fj-studio-commerce.jimyass.workers.dev/bot/">FJ Bot · General help (not site-specific)</a> · ':'')+escape(x.name)+(mail?' · <a href="mailto:'+escape(mail)+'">'+escape(mail)+'</a>':'')+'</footer>';
 return page(x,identity,hero,"",contacts,profile?assistantWidget(includeBot.id,includeBot.name,x.name):"",end);
}
function assistantWidget(id,name,site){return '<aside class="fj-site-assistant" aria-label="Website assistant"><details class="assistant-info"><summary aria-label="About '+escape(name)+'">i</summary><div class="assistant-panel"><strong>'+escape(name)+'</strong><p>Help with '+escape(site)+', chat, practical tools and research.</p><small>Site help is free. Cloud AI uses verified sign-in and shared free limits.</small></div></details><a class="assistant-open" target="_blank" rel="noopener noreferrer" href="https://fj-studio-commerce.jimyass.workers.dev/bot/?site='+escape(id)+'">Ask '+escape(name)+'</a></aside>';}
function page(x,identity,hero,contact,contacts,bot,end){
 const t=themes[x.theme],words=translations[x.language];
 const details=(x.location?'<p><strong>'+words[3]+'</strong> · '+escape(x.location)+'</p>':'')+(x.hours?'<p><strong>'+words[4]+'</strong> · '+escape(x.hours)+'</p>':'');
 const blocks=x.blocks.map(b=>'<article><h2>'+escape(b.title)+'</h2><p>'+escape(b.body)+'</p>'+(b.price?'<p class="price">'+escape(b.price)+(x.currency?' '+escape(x.currency):'')+'</p>':'')+'</article>').join("");
 return '<!doctype html><html lang="'+x.language+'" dir="'+(x.language==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="description" content="'+escape(x.description)+'"><title>'+escape(x.name||"My website")+'</title><style>'+
  styles(t)+'main,.cta,header span{overflow-wrap:anywhere;min-width:0}.cta{max-width:100%}.fj-site-assistant{position:fixed;right:clamp(12px,3vw,30px);bottom:clamp(12px,3vw,30px);z-index:10;max-width:calc(100vw - 24px);text-align:start;display:flex;align-items:center;gap:6px;pointer-events:none}.assistant-open,.assistant-info summary{pointer-events:auto;background:var(--a);color:var(--bg);border-radius:999px;padding:12px 18px;font-weight:800;box-shadow:0 6px 24px #0006;overflow-wrap:anywhere;max-width:calc(100vw - 68px);text-decoration:none}.assistant-info summary{cursor:pointer;list-style:none;padding:10px 15px;border:1px solid var(--a);background:var(--card);color:var(--fg)}.assistant-info summary::-webkit-details-marker{display:none}.assistant-panel{pointer-events:auto;position:absolute;bottom:calc(100% + 10px);right:0;width:min(316px,calc(100vw - 24px));padding:15px;border:1px solid var(--a);border-radius:14px;background:var(--card);color:var(--fg);box-shadow:0 12px 35px #0007}.assistant-panel p{margin:8px 0;font-size:.95rem!important}.assistant-panel small{display:block;color:var(--sub);margin-top:8px;font-size:.78rem}footer{padding-bottom:92px}</style></head><body>'+
  identity+'<main>'+hero+details+contact+'<div class="contact-links">'+contacts+'</div>'+bot+
  '</section><section class="cards" aria-label="More information">'+blocks+'</section></main>'+end+'</body></html>';
}
