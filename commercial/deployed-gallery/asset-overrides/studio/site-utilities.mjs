/* Optional inert public-page conveniences. No scripts, accounts, forms, or arbitrary URLs. */
export const UTILITY_KEYS=Object.freeze(['saveContact','sharePage','printFriendly','directions']);
const FJ='https://fj-studio-commerce.jimyass.workers.dev';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const encoder=new TextEncoder();
const controls=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufeff]/g;
export function cleanUtilities(value){
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 return Object.fromEntries(UTILITY_KEYS.filter(k=>Object.hasOwn(v,k)&&v[k]===true).map(k=>[k,true]));
}
export function validUtilities(value){
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>UTILITY_KEYS.includes(k)&&typeof value[k]==='boolean');
}
export function utilitySiteId(value){
 return typeof value==='string'&&(/^[a-z0-9][a-z0-9-]{1,39}$/.test(value)&&!value.endsWith('-')||/^x_[a-f0-9]{32}$/.test(value))?value:'';
}
export function publicLocation(value){
 return typeof value==='string'&&value.length<=160&&value.trim()===value&&value.length>0&&value===value.replace(controls,'')&&!/[\r\n\t]|https?:\/\/|www\.|javascript:|data:/i.test(value)?value:'';
}
const actionLabels={
 en:['Save contact','Share / QR','Directions','Print / save PDF','Use Print in your browser.','Share using your browser.'],
 sv:['Spara kontakt','Dela / QR','Vägbeskrivning','Skriv ut / PDF','Använd Skriv ut i webbläsaren.','Dela via webbläsaren.'],
 am:['አድራሻ አስቀምጥ','አጋራ / QR','አቅጣጫ','አትም / PDF','ከአሳሹ አትም ይምረጡ።','ከአሳሹ አጋራ።'],
 ar:['حفظ جهة الاتصال','مشاركة / QR','الاتجاهات','طباعة / PDF','استخدم الطباعة في المتصفح.','شارك عبر المتصفح.'],
 fr:['Enregistrer le contact','Partager / QR','Itinéraire','Imprimer / PDF','Utilisez Imprimer dans le navigateur.','Partagez via votre navigateur.'],
 sw:['Hifadhi anwani','Shiriki / QR','Maelekezo','Chapisha / PDF','Tumia Chapisha kwenye kivinjari.','Shiriki kupitia kivinjari.'],
 so:['Kaydi xiriirka','Wadaag / QR','Jihooyinka','Daabac / PDF','Ka dooro Daabac biraawsarkaaga.','Ku wadaag biraawsarkaaga.'],
 om:['Teessoo olkaa’i','Qoodi / QR','Kallattii','Maxxansi / PDF','Maxxansi biraawzarii keessaa fayyadami.','Biraawzarii keessaa qoodi.'],
 ti:['ኣድራሻ ዓቅብ','ኣካፍል / QR','ኣንፈት','ሕተም / PDF','ኣብ መርበብካ ሕተም ምረጽ።','ብመርበብካ ኣካፍል።']
};
const textValue=value=>String(value??'').trim().replace(controls,'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
// Fold RFC 6350-style content lines at 75 UTF-8 octets without splitting code points.
function fold(line){const chunks=[];let current='',n=0;for(const c of line){const width=encoder.encode(c).length;if(n+width>75&&current){chunks.push(current);current=' ';n=1}current+=c;n+=width}chunks.push(current);return chunks.join('\r\n')}
function emailSafe(s){
 if(typeof s!=='string'||s.length>254||/[^a-zA-Z0-9_.+@-]/.test(s))return false;
 const [local,domain,...more]=s.split('@');
 return !more.length&&!!domain&&/^[A-Za-z0-9_+.-]{1,64}$/.test(local)&&!local.startsWith('.')&&!local.endsWith('.')&&!local.includes('..')&&domain.includes('.')&&/^[a-zA-Z]{2,63}$/.test(domain.split('.').at(-1))&&domain.split('.').every(label=>/^[a-zA-Z0-9-]{1,63}$/.test(label)&&!label.startsWith('-')&&!label.endsWith('-'));
}
const numberSafe=s=>typeof s==='string'&&/^[1-9][0-9]{6,14}$/.test(s);
export function createVCard(name,email='',phone='',whatsapp=''){
 // Callers supply the same already validated public email and E.164 digits
 // shown in the page contact area. Re-check the shape here, never read ambient state.
 const n=typeof name==='string'&&name.length<=80?textValue(name):'';
 const mail=emailSafe(email)?email:'',tel=numberSafe(phone)?phone:'',wa=numberSafe(whatsapp)&&whatsapp!==tel?whatsapp:'';
 if(!n||!(mail||tel||wa))return '';
 const lines=['BEGIN:VCARD','VERSION:3.0','FN:'+n,'N:;'+n+';;;',...(mail?['EMAIL;TYPE=INTERNET:'+mail]:[]),...(tel?['TEL;TYPE=VOICE:+'+tel]:[]),...(wa?['TEL;TYPE=CELL:+'+wa]:[]),'END:VCARD'];
 return lines.map(fold).join('\r\n')+'\r\n';
}
function base64(text){let out='';for(const c of encoder.encode(text))out+=String.fromCharCode(c);return btoa(out)}
function shareHref(id){return FJ+'/site-share/?site='+encodeURIComponent(id)}

// Calendar files are generated offline from explicit public event fields only.
const calendarKeys=['title','date','allDay','time','timeZone','minutes','stamp'];
const isDate=v=>{if(typeof v!=='string'||!/^20\d\d-\d\d-\d\d$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v};
const isTime=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const isStamp=v=>typeof v==='string'&&/^20\d\d\d{4}T\d{6}Z$/.test(v)&&isDate(v.slice(0,4)+'-'+v.slice(4,6)+'-'+v.slice(6,8))&&isTime(v.slice(9,11)+':'+v.slice(11,13))&&+v.slice(13,15)<60;
export const calendarStamp=()=>new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
export function eventDraft(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const s=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 return {title:s(value.title,100),date:s(value.date,10),allDay:value.allDay===true,time:s(value.time,5),timeZone:s(value.timeZone,64),minutes:Number.isInteger(value.minutes)?value.minutes:60,stamp:s(value.stamp,16)};
}
function zonedStart(date,time,zone){
 if(!/^(?:UTC|[A-Za-z_+-]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(zone))return null;
 try{
  const f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const view=t=>{const p=Object.fromEntries(f.formatToParts(t).map(x=>[x.type,x.value]));return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)};
  const target=Date.parse(date+'T'+time+':00Z'),offsets=new Set();
  for(const hours of [-48,-24,-12,0,12,24,48]){const sample=target+hours*3600000;offsets.add(view(sample)-sample)}
  const hits=[...offsets].map(o=>target-o).filter(t=>view(t)===target);
  // Reject DST gaps and repeated clock times instead of silently shifting.
  return hits.length===1?hits[0]:null;
 }catch{return null}
}
export function cleanCalendarEvent(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!calendarKeys.includes(k))||typeof value.allDay!=='boolean'||typeof value.title!=='string'||!value.title.trim()||value.title.length>100||value.title!==value.title.replace(controls,'')||/[\r\n\t]|https?:\/\/|www\.|javascript:|data:text\/html/i.test(value.title)||!isDate(value.date)||!isStamp(value.stamp))return null;
 const base={title:value.title.trim(),date:value.date,allDay:value.allDay,stamp:value.stamp};
 if(value.allDay)return {...base,time:'',timeZone:'',minutes:0};
 if(!isTime(value.time)||typeof value.timeZone!=='string'||value.timeZone.length>64||!Number.isInteger(value.minutes)||value.minutes<5||value.minutes>1440||zonedStart(value.date,value.time,value.timeZone)===null)return null;
 return {...base,time:value.time,timeZone:value.timeZone,minutes:value.minutes};
}
const utcIcs=t=>new Date(t).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
function eventUID(e,name){const {stamp,...content}=e;let hash=0xcbf29ce484222325n;for(const b of encoder.encode(JSON.stringify([name,content]))){hash^=BigInt(b);hash=BigInt.asUintN(64,hash*0x100000001b3n)}return hash.toString(16).padStart(16,'0')+'@fj-studio-public.jimyass.workers.dev'}
export function createCalendarEvent(value,siteName=''){
 const e=cleanCalendarEvent(value);if(!e)return '';
 const day=e.date.replace(/-/g,''),start=e.allDay?null:zonedStart(e.date,e.time,e.timeZone),endDay=new Date(Date.parse(e.date+'T00:00:00Z')+86400000).toISOString().slice(0,10).replace(/-/g,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FJ Studio//Public Event//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+eventUID(e,typeof siteName==='string'?siteName.slice(0,80):''),'DTSTAMP:'+e.stamp,...(e.allDay?['DTSTART;VALUE=DATE:'+day,'DTEND;VALUE=DATE:'+endDay]:['DTSTART:'+utcIcs(start),'DTEND:'+utcIcs(start+e.minutes*60000)]),'SUMMARY:'+textValue(e.title),'END:VEVENT','END:VCALENDAR'];
 return lines.map(fold).join('\r\n')+'\r\n';
}
const calendarLabels={en:'Add to calendar',sv:'Lägg till i kalender',am:'ወደ ቀን መቁጠሪያ አክል',ar:'أضف إلى التقويم',fr:'Ajouter au calendrier',sw:'Ongeza kwenye kalenda',so:'Ku dar kalandarka',om:'Kaalaandarii irratti dabali',ti:'ኣብ ዓውደ ኣዋርሕ ወስኽ'};

export function siteUtilityMarkup(x,{email='',phone='',whatsapp='',siteId=''}={}){
 const f=cleanUtilities(x?.utilities),words=actionLabels[x?.language]||actionLabels.en,items=[],id=utilitySiteId(siteId);
 const event=cleanCalendarEvent(x?.calendarEvent),calendar=createCalendarEvent(event,x?.name);
 if(calendar)items.push('<div class="calendar-event"><span>'+esc(event.title+' · '+event.date+(event.allDay?'':' '+event.time+' '+event.timeZone))+'</span><a class="site-utility calendar-link" download="event.ics" href="data:text/calendar;charset=utf-8;base64,'+base64(calendar)+'" title="'+esc(event.title+' · '+event.date+(event.allDay?'':' '+event.time+' '+event.timeZone))+'">'+esc(calendarLabels[x?.language]||calendarLabels.en)+'</a></div>');
 if(f.saveContact){const card=createVCard(x?.name,email,phone,whatsapp);if(card)items.push('<a class="site-utility" download="contact.vcf" href="data:text/vcard;charset=utf-8;base64,'+base64(card)+'">'+esc(words[0])+'</a>');}
 if(f.sharePage){if(id)items.push('<a class="site-utility" target="_blank" rel="noopener noreferrer" href="'+shareHref(id)+'">'+esc(words[1])+'</a>');else items.push('<details class="utility-tip"><summary>'+esc(words[1])+'</summary><p>'+esc(words[5])+'</p></details>');}
 if(f.directions&&id&&publicLocation(x?.location))items.push('<a class="site-utility" target="_blank" rel="noopener noreferrer" href="'+shareHref(id)+'#directions">'+esc(words[2])+'</a>');
 if(f.printFriendly)items.push('<details class="utility-tip"><summary>'+esc(words[3])+'</summary><p>'+esc(words[4])+'</p></details>');
 return items.length?'<div class="site-utilities" aria-label="Website tools">'+items.join('')+'</div>':'';
}
export function utilityStyles(value,calendarEvent){
 const f=cleanUtilities(value);if(!Object.keys(f).length&&!cleanCalendarEvent(calendarEvent))return '';
 return '.site-utilities{display:flex;flex-wrap:wrap;gap:7px;align-items:flex-start;margin-top:12px}.site-utility,.utility-tip summary{display:inline-flex;align-items:center;min-height:44px;padding:8px 13px;border:1px solid var(--a);border-radius:8px;background:transparent;color:var(--fg);font-size:.86rem;font-weight:650;text-decoration:none;cursor:pointer;overflow-wrap:anywhere;max-width:100%}.site-utility:focus-visible,.utility-tip summary:focus-visible{outline:2px solid var(--a);outline-offset:3px}.utility-tip p{font-size:.82rem!important;margin:6px 0}.utility-tip{max-width:100%}'+(cleanCalendarEvent(calendarEvent)?'.calendar-event{display:flex;flex-wrap:wrap;align-items:center;gap:7px;max-width:100%}.calendar-event span{font-size:.85rem;overflow-wrap:anywhere;max-width:100%}':'')+(f.printFriendly?'@media print{:root{color-scheme:light}body{background:#fff!important;color:#111!important}header,main,footer{max-width:none;padding:8mm 6mm;color:#111!important}header{border-bottom:1px solid #bbb}.hero{padding:10mm 0 4mm}.hero h1{font-size:26pt;line-height:1.15}.hero h2{font-size:15pt}.hero p:not(.badge),p{font-size:11pt;color:#222!important}.cards{display:block}article{background:none!important;color:#111!important;border:0;border-bottom:1px solid #bbb;border-radius:0;padding:5mm 0;break-inside:avoid}article h2{font-size:14pt}.price{color:#111!important}.site-utilities,.fj-site-assistant,.contact-links,.site-message-cta,.studio-photo,footer{display:none!important}.studio-logo{max-height:20mm}h1,h2,h3{break-after:avoid}}':'');
}
