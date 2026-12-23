export function canonicalProjectHref(path,origin){
 if(origin!=="https://fj-studio-commerce.jimyass.workers.dev"||typeof path!=="string"||!path.startsWith("/")||path.startsWith("//"))return path;
 const route=path.split(/[?#]/,1)[0].replace(/\/$/,"");
 if(/^\/(?:services|toolbox|guide|equb-08|meet|gods|notes|pip|qr|jim-yass-06|coin-toss-07|vip-09|ground-zero)(?:\/|$)/.test(route)||route==="/museum/posters.html"||path==="/#fj-project")return "https://faissalness.github.io"+path;
 return path;
}
export const directory=[
['10','Toolbox','/toolbox/','convert image pdf jpg png jpeg webp svg icon icons photo picture crop resize compress file document format','Choose Images → PDF to combine up to 15 images, or PDF → images for up to 20 pages. For a profile picture, choose HD icons and select Fit or Fill. Choose files, run the tool, then download each result. Files stay in your browser.'],
['11','Studio','/studio/','create build website page deploy drag drop template export publish host portfolio preview backup restaurant cafe menu catalog catalogue booking website shop organization personal creator hours','Choose a template or describe your page, then select Start with template. Add public contact details, hours or a service area. Drag to arrange sections, then check Mobile preview. Save an editable JSON backup, then choose PUBLISH to open the separate hosted Studio. Sign in with a verified account, choose Open Studio, restore your backup and review public content. Eligible first pages are free for a 30-day pilot; additional pages are $10 USD/year with automatic renewal until cancelled, subject to eligibility and hosted checkout. You can also download the HTML and use your own host. The JSON backup includes planning notes, so keep it private.'],
['18','Publish website','https://fj-studio-commerce.jimyass.workers.dev/studio/','publish hosted hosting live launch site free page deploy verified','Open the separate hosted Studio. Sign in, choose Open Studio, restore your project backup if you made one locally, and review public content. Eligible first pages are free for a 30-day pilot. Additional pages are $10 USD/year with automatic renewal until cancelled; review eligibility and checkout in the hosted Studio.'],
['19','Custom website quote','https://fj-studio-commerce.jimyass.workers.dev/custom-sites/','custom bespoke website quote professional designer domain company business agency 750','Open the separate private quote-request service. Indicative 750 SEK per page, domains quoted separately. The request is free and does not place an order.'],
['13','Museum MEME','/museum/','museum musium meme memes art gallery poster caption favorite favorites','Explore eleven licensed cultural images and 18 exhibits by decade or theme. Save a favorite or follow a source. Make a poster opens six original designs. Three guest rental spaces cost $5 USD for 30 days, one-time, subject to availability, approval and checkout in the hosted Museum.'],
['08','Equb','/equb-08/','equb iqub savings circle contribution payout rotation payment ledger ethiopia eritrean ዕቁብ','Sign in with your approved FJ account. Create or request membership in a trusted room with its passphrase. Active room members can post and reply. Rotation, membership approval and contribution controls require the verified community server update; use the local practice planner while unavailable. FJ does not hold money, start transfers, or verify external payments.'],
['03','Notes','/notes/','note notes write private encrypted pin password lock','The owner’s Notes vault is restricted. For your own notes, sign into an approved account and open PIP. Never share a password or PIN.'],
['04','PIP + Notes','/pip/','social posts pal friend feed profile notification chat','Sign into your approved FJ account to access PIP and Notes.'],
['05','QR-tech','/qr/','qr code scan link qr-tech','Visit QR-tech to view the site’s QR experience.'],
['06','JimYass','/jim-yass-06/','car vehicle marketplace quote dealership','Browse the vehicle marketplace. Follow its permissions and request controls.'],
['07','CoinToss','/coin-toss-07/','coin toss heads tails random flip','Flip a cryptographically random virtual coin. It is not a wagering service.'],
['09','VIP','/vip-09/','vip membership subscription billing payment annual promo cancel','Existing members can view their access or cancel renewal in VIP. New subscriptions are unavailable here. VIP is separate from Equb and Studio.'],
['00','Account help','/#account-access','reset password sign login account approve register access verification email forgot','Return to FJ home. Use Password help to request a reset link or Request access to register. Account approval remains necessary for protected features.'],
['01','Meet me','/meet/','meet biography about owner faisal','The personal introduction is accessible subject to the existing site access rules.'],
['14','Services','/services/','tools services calculator calculators forms math business documents','Search services by name or choose a category. Open a tool and replace the example values. Run it, review the result, then copy or download it.'],
['15','Launch checklist','/#fj-project','start checklist business launch plan launchpad','Select a store, solo service or event. Follow each step and save the checklist to keep your progress.'],
['16','Poster maker','/museum/posters.html','make caption posters remix meme png download','Choose one of the six original designs, select Add caption and enter a short line. Save your finished image as PNG.'],
['17','FJ Bot','/guide/','bot help support assistance ai guide','Ask a task question here, or press Ctrl K from any page. Use the star beside a result to pin that destination on your device.'],
['02','To the gods','/gods/','gods inspiration gallery','The inspiration frequency is accessible subject to existing site access rules.']
];

const tokens=s=>[...new Set(s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[])].filter(w=>!['with','how','do','can','i','my','from','please','to','the','a','and','or','of','me','help','is','this','an','for','what','are','in','it'].includes(w));
export const routes = (tools=[])=>[...directory,...tools.map(t=>[t.category,t.title,'/services/#'+t.id,t.id.replaceAll('-',' ')+' '+t.title+' '+t.category,t.desc+' Enter '+t.fields.map(f=>f.label).join(', ')+'. Review the result before sharing it.'])];
export function findGuide(query,items=directory,context=''){
 const normalized=query.toLowerCase().trim(),words=tokens(normalized);
 const priority= /equb|qqub|iqub|ዕቁብ|እቁብ|rotating savings/.test(normalized)?'Equb'
  :/pdf|image to|icon|qr code|resize|webp/.test(normalized)?'Toolbox'
  :/password|log ?in|sign ?in|register/.test(normalized)?'Account help'
  :/custom (website|site|page)|bespoke|website quote|professional website/.test(normalized)?'Custom website quote'
  :/publish|deploy (my |a |the )?(website|site|page)|host (my |a |the )?(website|site|page)/.test(normalized)?'Publish website'
  :/website|studio|build a site|launch (my |a )?(shop|store)/.test(normalized)?'Studio'
  :/price a menu|food cost/.test(normalized)?items.find(x=>x[2]==='/services/#food-cost')?.[1]
  :/museum|musium/.test(normalized)?'Museum MEME':'';
 return items.map(item=>{
  const title=tokens(item[1]),keys=tokens(item[3]);
  const matched=words.reduce((n,w)=>n+(title.includes(w)?8:keys.includes(w)?3:0),0);
  const same=item[2]===context;
  return {item,score:matched+(item[1]===priority?35:0)+(normalized===item[1].toLowerCase()?60:0)+(same&&(matched||/^(next|more|how|then|help|what else|tell me more)\b/.test(normalized))?4:0)};
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
}
export async function localChoice(model,text,items){
 if(!model||!text.trim()||!items.length)return null;
 let session;
 const options={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]};
 try{
  if(await model.availability(options)!=='available')return null;
  session=await model.create({...options,signal:AbortSignal.timeout(6000)});
  const reply=await session.prompt('Choose one tool number for this task. Reply with digits only. Use 0 if no tool fits. Tools: '+items.map((item,i)=>(i+1)+' '+item[1]).join(' | ')+'\nTask: '+text.slice(0,240),{signal:AbortSignal.timeout(6000)});
  const id=String(reply).trim();
  return /^\d{1,3}$/.test(id)?items[Number(id)-1]||null:null;
 }catch{return null;}finally{session?.destroy?.();}
}
if(typeof document!=='undefined'&&document.querySelector('#directory #cards')){
 const q=document.querySelector('#query'),out=document.querySelector('#answer'),cards=document.querySelector('#cards');
 const e=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n};
 let list=directory;
 function show(){
  out.replaceChildren();const hits=findGuide(q.value,list).slice(0,3);
  if(!hits.length){out.append(e('h3','Try a task like “invoice” or “resize image”.'));return;}
  for(const {item} of hits){const h=e('h3',item[1]),a=e('a','Open '+item[1]);a.href=canonicalProjectHref(item[2],location.origin);out.append(h,e('p',item[4]),a);}
 }
 const topic=new URLSearchParams(location.search).get('topic');
 if(['studio','toolbox','equb','museum','services'].includes(topic)){q.value=topic;show();}
 document.querySelector('#ask').addEventListener('submit',ev=>{ev.preventDefault();show()});
 document.querySelectorAll('[data-q]').forEach(b=>b.addEventListener('click',()=>{q.value=b.dataset.q;show()}));
 for(const item of directory){const a=e('a');a.href=canonicalProjectHref(item[2],location.origin);a.append(e('span',item[0]),e('strong',item[1]),e('small',item[4]));cards.append(a);}
 import('../services/catalog.mjs').then(({tools})=>{list=routes(tools);if(q.value)show();}).catch(()=>{});
}
