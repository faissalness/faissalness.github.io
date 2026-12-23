/* FJ page-contained confirmations: never call browser alert/confirm/prompt. */
let active=null, stylePromise=null;
export const resultFor=(kind,accepted,value='')=>kind==='prompt'?(accepted?String(value):null):kind==='confirm'?Boolean(accepted):undefined;
function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);return node}
function style(){
 if(stylePromise)return stylePromise;
 stylePromise=new Promise(resolve=>{
  let link=document.querySelector('link[data-fj-dialog-css]');
  if(link&&link.sheet){resolve();return}
  if(!link){link=el('link');link.rel='stylesheet';link.href='/fj-dialog.css';link.dataset.fjDialogCss='';document.head.append(link)}
  link.addEventListener('load',resolve,{once:true});link.addEventListener('error',resolve,{once:true});setTimeout(resolve,300);
 });
 return stylePromise;
}
export async function pageDialog(kind,message,{title,acceptLabel,cancelLabel='Cancel',defaultValue='',maxLength=200,destructive=false}={}){
 if(typeof document==='undefined'||active||!['confirm','prompt','alert'].includes(kind))return resultFor(kind,false);
 // Reserve the slot synchronously, avoiding duplicate confirmation/race while CSS loads.
 const slot={};active=slot;
 const previous=document.activeElement;
 await style();
 return new Promise(resolve=>{
  let dialog,settled=false;
  const finish=(accepted,value='')=>{
   if(settled)return;settled=true;
   if(dialog?.open)dialog.close();
   dialog?.remove();if(active===slot)active=null;
   if(previous?.isConnected&&typeof previous.focus==='function')previous.focus({preventScroll:true});
   resolve(resultFor(kind,accepted,value));
  };
  try{
   dialog=el('dialog');dialog.className='fj-page-dialog';dialog.setAttribute('aria-labelledby','fj-dialog-title');dialog.setAttribute('aria-describedby','fj-dialog-description');
   if(typeof dialog.showModal!=='function'){finish(false);return}
   const heading=el('h2',title||(kind==='alert'?'Notice':kind==='prompt'?'Enter details':'Please confirm'));heading.id='fj-dialog-title';
   const description=el('p',message);description.id='fj-dialog-description';
   const actions=el('div');actions.className='fj-dialog-actions';
   const accept=el('button',acceptLabel||(kind==='alert'?'OK':kind==='prompt'?'Continue':'Confirm'));accept.type='button';accept.className='fj-dialog-accept';if(destructive)accept.classList.add('fj-dialog-destructive');
   let cancel,input;
   if(kind==='prompt'){const label=el('label','Your response');label.htmlFor='fj-dialog-input';input=el('input');input.id=label.htmlFor;input.type='text';input.maxLength=Math.max(1,Math.min(1000,Math.floor(maxLength)||200));input.value=String(defaultValue).slice(0,input.maxLength);dialog.append(heading,description,label,input)}
   else dialog.append(heading,description);
   if(kind!=='alert'){cancel=el('button',cancelLabel);cancel.type='button';cancel.className='fj-dialog-cancel';cancel.onclick=()=>finish(false);actions.append(cancel)}
   actions.append(accept);dialog.append(actions);document.body.append(dialog);
   accept.onclick=()=>finish(true,input?.value);
   input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish(true,input.value)}});
   dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false)});
   dialog.addEventListener('close',()=>finish(false));
   dialog.showModal();
   // Destructive actions never get accidental initial Enter acknowledgement.
   (cancel||accept).focus({preventScroll:true});
  }catch{finish(false)}
 });
}
export const confirmInPage=(message,options)=>pageDialog('confirm',message,options);
export const promptInPage=(message,options)=>pageDialog('prompt',message,options);
export const alertInPage=(message,options)=>pageDialog('alert',message,options);
export async function notifyInPage(message,{error=false}={}){
 if(typeof document==='undefined')return;
 await style();
 let region=document.getElementById('fj-toast-region');
 if(!region){region=el('div');region.id='fj-toast-region';region.className='fj-toast-region';region.setAttribute('aria-live','polite');region.setAttribute('aria-atomic','false');document.body.append(region)}
 const toast=el('div');toast.className='fj-toast'+(error?' fj-toast-error':'');toast.setAttribute('role',error?'alert':'status');
 const text=el('span',message),dismiss=el('button','Dismiss');dismiss.type='button';dismiss.addEventListener('click',()=>toast.remove());toast.append(text,dismiss);region.append(toast);
 // Persistent errors can be dismissed. Success notices may clear after a generous interval.
 if(!error)setTimeout(()=>toast.remove(),12000);
 while(region.children.length>5)region.firstElementChild.remove();
}
