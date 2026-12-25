export const LIMITS=Object.freeze({inputBytes:8*1024*1024,outputBytes:1536*1024,maxEdge:1080,maxSourceEdge:8192,maxPixels:24_000_000,name:80,description:500});
const validType=new Set(['image/png','image/jpeg','image/webp']);
const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
const dimensionsOK=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&Math.max(w,h)<=LIMITS.maxSourceEdge&&w*h<=LIMITS.maxPixels;
function jpegDimensions(bytes){
 if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return false;
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let i=2;
 while(i+4<=bytes.length){
  if(bytes[i++]!==255)return false;while(bytes[i]===255)i++;const marker=bytes[i++];
  if(marker===0xda||marker===0xd9||i+2>bytes.length)return false;
  const n=d.getUint16(i);if(n<2||n>bytes.length-i)return false;
  if((marker>=0xc0&&marker<=0xc3)||(marker>=0xc5&&marker<=0xc7)||(marker>=0xc9&&marker<=0xcb)||(marker>=0xcd&&marker<=0xcf))return n>=8&&dimensionsOK(d.getUint16(i+5),d.getUint16(i+3));
  i+=n;
 }
 return false;
}

export function inspectImage(bytes,type){
 if(!(bytes instanceof Uint8Array)||!validType.has(type)||bytes.length<12||bytes.length>LIMITS.inputBytes)return false;
 if(type==='image/jpeg')return jpegDimensions(bytes);
 if(type==='image/png'){
  if(bytes.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||ascii(bytes,12,4)!=='IHDR')return false;
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const w=d.getUint32(16),h=d.getUint32(20);if(!dimensionsOK(w,h))return false;
  let i=8;
  while(i+12<=bytes.length){const n=d.getUint32(i),tag=ascii(bytes,i+4,4);if(n>bytes.length-i-12||tag==='acTL')return false;i+=12+n;if(tag==='IEND')return i===bytes.length}
  return false;
 }
 if(ascii(bytes,0,4)!=='RIFF'||ascii(bytes,8,4)!=='WEBP')return false;
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(d.getUint32(4,true)!==bytes.length-8)return false;
 let i=12,frame=false;
 while(i+8<=bytes.length){
  const tag=ascii(bytes,i,4),n=d.getUint32(i+4,true),o=i+8;if(n>bytes.length-o||tag==='ANIM'||tag==='ANMF')return false;
  if(tag==='VP8X'){if(n<10||(bytes[o]&2)||!dimensionsOK(1+bytes[o+4]+(bytes[o+5]<<8)+(bytes[o+6]<<16),1+bytes[o+7]+(bytes[o+8]<<8)+(bytes[o+9]<<16)))return false;}
  if(tag==='VP8 '){if(n<10||bytes[o+3]!==0x9d||bytes[o+4]!==1||bytes[o+5]!==0x2a||!dimensionsOK(d.getUint16(o+6,true)&0x3fff,d.getUint16(o+8,true)&0x3fff))return false;frame=true}
  if(tag==='VP8L'){if(n<5||bytes[o]!==0x2f)return false;const packed=d.getUint32(o+1,true);if(!dimensionsOK((packed&0x3fff)+1,((packed>>>14)&0x3fff)+1))return false;frame=true}
  i=o+n+(n%2);
 }
 return i===bytes.length&&frame;
}
export function fitDimensions(width,height,maxEdge=LIMITS.maxEdge){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||Math.max(width,height)>LIMITS.maxSourceEdge||width*height>LIMITS.maxPixels||!Number.isInteger(maxEdge)||maxEdge<1||maxEdge>LIMITS.maxEdge)throw Error('Image dimensions are too large or invalid.');
 const scale=Math.min(1,maxEdge/Math.max(width,height));return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))];
}
const text=(value,n)=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n);
export function createMetadata(name,description,image,rights){
 const n=text(name,LIMITS.name),d=text(description,LIMITS.description);
 if(rights!==true||!n||typeof image!=='string'||image.length>Math.ceil(LIMITS.outputBytes/3)*4+30||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))throw Error('Add original artwork, a name and confirm your rights.');
 let decoded;try{const raw=atob(image.slice(22));decoded=Uint8Array.from(raw,c=>c.charCodeAt(0))}catch{throw Error('Invalid preview image.')}
 if(decoded.length>LIMITS.outputBytes||!inspectImage(decoded,'image/png'))throw Error('Invalid preview image.');
 return {name:n,description:d,image};
}
export function downloadName(value){return text(value,LIMITS.name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,56)||'collectible-preview'}
