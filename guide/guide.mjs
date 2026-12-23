export const directory=[
['10','Toolbox','/toolbox/','convert image pdf jpg png jpeg webp svg icon icons photo picture crop resize compress file document format','Choose Images → PDF to combine up to 15 images, or PDF → images for up to 20 pages. For a profile picture, choose HD icons and select Fit or Fill. Choose files, run the tool, then download each result. Files stay in your browser.'],
['11','Studio','/studio/','create build website page deploy drag drop template export publish host portfolio preview backup restaurant cafe menu catalog catalogue booking website shop organization personal creator hours','Choose a template or describe your page, then select Start with template. Add public contact details, hours or a service area. Use the arrows to arrange sections, then check Mobile preview. Export website downloads index.html for your own host. To edit later, back up your project. The JSON backup includes planning notes, so keep it private.'],
['13','Museum MEME','/museum/','museum musium meme memes art gallery poster caption favorite favorites','Search 18 exhibits by decade or theme. Save a favorite or follow a source. Make a poster opens six original designs. Choose Add caption and download a PNG.'],
['08','Equb','/equb-08/','equb iqub savings circle contribution payout rotation payment ledger ethiopia eritrean ዕቁብ','List pseudonyms in the agreed order, set a contribution and date, then calculate the rotation. Open each round to note receipts. Save a CSV before clearing the plan on a shared device. Approved FJ users can access existing shared groups. FJ does not hold money, start transfers, or verify external payments.'],
['03','Notes','/notes/','note notes write private encrypted pin password lock','Notes uses the existing FJ account and its private access gate. Never share your password or PIN.'],
['04','PIP + Notes','/pip/','social posts pal friend feed profile notification chat','Sign into your approved FJ account to access PIP and Notes.'],
['05','QR-tech','/qr/','qr code scan link qr-tech','Visit QR-tech to view the site’s QR experience.'],
['06','JimYass','/jim-yass-06/','car vehicle marketplace quote dealership','Browse the vehicle marketplace. Follow its permissions and request controls.'],
['07','CoinToss','/coin-toss-07/','coin toss heads tails random flip','Flip a cryptographically random virtual coin. It is not a wagering service.'],
['09','VIP','/vip-09/','vip membership subscription billing payment annual promo cancel','Existing members can view their access or cancel renewal in VIP. New subscriptions are unavailable here. VIP is separate from Equb and Studio.'],
['00','Account help','/','reset password sign login account approve register access verification email forgot','Return to FJ home. Use Password help to request a reset link or Request access to register. Account approval remains necessary for protected features.'],
['01','Meet me','/meet/','meet biography about owner faisal','The personal introduction is accessible subject to the existing site access rules.'],
['02','To the gods','/gods/','gods inspiration gallery','The inspiration frequency is accessible subject to existing site access rules.']
];
export function findGuide(q){const words=q.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];return directory.map(item=>({item,score:words.reduce((sum,w)=>sum+(item[3].split(' ').includes(w)?2:0)+(item[1].toLowerCase()===w?3:0),0)})).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,3);}
if(typeof document!=='undefined'){
const e=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n};
const q=document.querySelector('#query'),out=document.querySelector('#answer'),cards=document.querySelector('#cards');
function show(){out.replaceChildren();const hits=findGuide(q.value);if(!hits.length){out.append(e('h2','I’m not sure which tool you mean.'),e('p','Try a specific keyword, or choose from the directory below.'));return;}for(const {item} of hits){const h=e('h3',item[1]),a=e('a','Open '+item[1]+' ↗');a.href=item[2];out.append(h,e('p',item[4]),a);}}
const topic=new URLSearchParams(location.search).get('topic');
if(['studio','toolbox','equb','museum'].includes(topic)){q.value=topic;show();}
document.querySelector('#ask').addEventListener('submit',ev=>{ev.preventDefault();show()});document.querySelectorAll('[data-q]').forEach(b=>b.addEventListener('click',()=>{q.value=b.dataset.q;show()}));for(const item of directory){const a=e('a');a.href=item[2];a.append(e('span',item[0]),e('strong',item[1]),e('small',item[4]));cards.append(a);}
}
