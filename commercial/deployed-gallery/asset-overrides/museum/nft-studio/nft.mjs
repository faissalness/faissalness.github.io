import {LIMITS,inspectImage,fitDimensions,createMetadata,downloadName} from './nft-core.mjs';
const $=id=>document.getElementById(id);
let generation=0,art=null,previewURL=null,processing=false;
const status=message=>{$('status').textContent=message};
function clearArt(){
 if(previewURL)URL.revokeObjectURL(previewURL);
 previewURL=null;art=null;$('preview-image').removeAttribute('src');$('preview-image').hidden=true;$('placeholder').hidden=false;
 $('fingerprint').hidden=true;$('remove').hidden=true;$('file-name').textContent='No artwork selected.';$('rights').checked=false;
}
function render(){
 const name=$('name').value.trim(),description=$('description').value.trim();
 $('preview-name').textContent=name||'Untitled collectible';
 $('preview-description').textContent=description||'Your description appears here.';
 $('metadata-preview').textContent=JSON.stringify({name:name||'Untitled collectible',description,image:art?'data:image/png;base64,… (embedded in export)':'(no artwork)'},null,2);
 const ready=!processing&&!!art&&!!name&&$('rights').checked;
 $('metadata').disabled=!ready;$('save-art').disabled=!ready;
}
const pngBlob=canvas=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not create the preview.')),'image/png'));
const dataURL=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not prepare metadata.'));reader.readAsDataURL(blob)});
async function loadArtwork(file,run){
 const type=file.type||({'png':'image/png','jpg':'image/jpeg','jpeg':'image/jpeg','webp':'image/webp'}[file.name.split('.').pop().toLowerCase()]);
 if(!type||file.size<12||file.size>LIMITS.inputBytes)throw Error('Choose a PNG, JPG or WebP under 8 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());if(!inspectImage(bytes,type))throw Error('Choose a valid, non-animated PNG, JPG or WebP.');
 if(run!==generation)return null;
 const source=new Blob([bytes],{type}),url=URL.createObjectURL(source),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('This image could not be decoded.'));img.src=url});
  if(run!==generation)return null;
  let edge=LIMITS.maxEdge,blob=null,width=0,height=0;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Image processing is unavailable.');
  do{[width,height]=fitDimensions(img.naturalWidth,img.naturalHeight,edge);canvas.width=width;canvas.height=height;ctx.drawImage(img,0,0,width,height);blob=await pngBlob(canvas);if(run!==generation)return null;edge=Math.floor(edge*.76)}while(blob.size>LIMITS.outputBytes&&edge>=128);
  if(blob.size>LIMITS.outputBytes)throw Error('Artwork is too detailed for the preview. Try a smaller image.');
  const image=await dataURL(blob);if(run!==generation)return null;
  const hash=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join(''):'';
  return {blob,image,width,height,hash};
 }finally{URL.revokeObjectURL(url)}
}
$('artwork').addEventListener('change',async()=>{
 const file=$('artwork').files?.[0];$('artwork').value='';if(!file)return;
 const run=++generation;clearArt();processing=true;status('Preparing preview on your device…');render();
 try{const result=await loadArtwork(file,run);if(run!==generation||!result)return;
  art=result;previewURL=URL.createObjectURL(art.blob);$('preview-image').src=previewURL;$('preview-image').hidden=false;$('placeholder').hidden=true;$('remove').hidden=false;
  $('file-name').textContent=art.width+' × '+art.height+' · PNG preview';
  if(art.hash){$('fingerprint').textContent='Preview file SHA-256: '+art.hash+' (not proof of ownership)';$('fingerprint').hidden=false;}
  status('Preview ready. Add a name and confirm your rights.');
 }catch(e){if(run===generation){clearArt();status(e.message||'Could not prepare the preview.')}}
 finally{if(run===generation){processing=false;render()}}
});
$('remove').onclick=()=>{generation++;processing=false;clearArt();status('Artwork removed.');render()};
for(const id of ['name','description','rights'])$(id).addEventListener('input',render);
function save(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('metadata').onclick=()=>{if(!art||$('metadata').disabled)return;try{const meta=createMetadata($('name').value,$('description').value,art.image,$('rights').checked);save(new Blob([JSON.stringify(meta,null,2)+'\n'],{type:'application/json'}),downloadName(meta.name)+'.json');status('Metadata saved. No NFT has been minted.')}catch(e){status(e.message)}};
$('save-art').onclick=()=>{if(!art||$('save-art').disabled)return;save(art.blob,downloadName($('name').value)+'.png');status('Preview image saved. Your original is unchanged.')};
window.addEventListener('pagehide',()=>{if(previewURL)URL.revokeObjectURL(previewURL)});
render();
