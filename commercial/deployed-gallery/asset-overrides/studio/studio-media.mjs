import {studioImage,STUDIO_IMAGE_LIMITS} from './hosted-view.mjs';
// Local-only raster uploads. Canvas removes metadata and never makes network requests.
// These compact limits leave headroom for a complete HTML page across free hosts.
export const MEDIA_LIMITS=STUDIO_IMAGE_LIMITS;
export const INPUT_LIMIT=10*1024*1024;
const MAX_PIXELS=40_000_000;
const allowed=new Set(['image/jpeg','image/png','image/webp']);
function signature(bytes){
 if(bytes.length>=12&&bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46&&bytes[8]===0x57&&bytes[9]===0x45&&bytes[10]===0x42&&bytes[11]===0x50)return 'image/webp';
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 return '';
}
export function localMedia(raw,kind){return studioImage(raw,kind)||''}
async function decode(file){
 if(typeof createImageBitmap==='function'){
  try{const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});return {source:bitmap,width:bitmap.width,height:bitmap.height,dispose:()=>bitmap.close()}}catch{/* fallback for older browsers */}
 }
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();return {source:img,width:img.naturalWidth,height:img.naturalHeight,dispose:()=>URL.revokeObjectURL(url)}}catch(e){URL.revokeObjectURL(url);throw e}
}
export async function compressMedia(file,kind){
 const limit=MEDIA_LIMITS[kind];if(!limit)throw Error('Choose a photo or logo.');
 if(!(file instanceof Blob)||!file.size)throw Error('Choose an image.');
 if(file.size>INPUT_LIMIT)throw Error('Choose an image under 10 MB.');
 const mime=signature(new Uint8Array(await file.slice(0,12).arrayBuffer()));
 if(!mime||file.type&&(!allowed.has(file.type)||file.type!==mime))throw Error('Use a JPG, PNG or WebP image.');
 let image;try{image=await decode(new Blob([file],{type:mime}));}catch{throw Error('This image could not be opened. Try another.')}
 try{
  if(!image.width||!image.height||image.width*image.height>MAX_PIXELS)throw Error('This image is too large. Choose a smaller image.');
  let edge=Math.min(limit.edge,Math.max(image.width,image.height));
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)throw Error('Image editing is unavailable in this browser.');
  for(let n=0;n<12;n++){
   const scale=edge/Math.max(image.width,image.height);
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image.source,0,0,canvas.width,canvas.height);
   // WebP preserves logo transparency; fallback PNG never flattens logos.
   const formats=kind==='logo'?['image/webp','image/png']:['image/webp','image/jpeg','image/png'];
   for(const format of formats){
    for(const quality of format==='image/png'?[undefined]:[0.88,0.73,0.56,0.42]){
     const value=canvas.toDataURL(format,quality);
     if(!value.startsWith('data:'+format+';'))continue;
     const checked=localMedia(value,kind);if(checked)return checked;
    }
   }
   if(edge<=64)break;edge=Math.max(64,Math.floor(edge*.76));
  }
  throw Error('This image could not be made small enough. Try another image.');
 }finally{image.dispose()}
}
