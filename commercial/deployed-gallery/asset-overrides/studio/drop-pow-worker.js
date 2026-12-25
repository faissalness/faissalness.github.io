// Fixed 32-byte input SHA-256, implemented from FIPS 180-4; all inputs are public challenge data.
// One dedicated Worker per explicitly consented publication. Terminate it to cancel.
const K=Uint32Array.from([
 0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
 0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
 0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
 0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
 0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
 0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
 0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
 0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rot=(x,n)=>(x>>>n)|(x<<(32-n));
function hash32(input,w){
 w.set(input,0);w[8]=0x80000000;w.fill(0,9,15);w[15]=256;
 for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10));}
 let a=0x6a09e667,b=0xbb67ae85,c=0x3c6ef372,d=0xa54ff53a,e=0x510e527f,f=0x9b05688c,g=0x1f83d9ab,h=0x5be0cd19;
 for(let i=0;i<64;i++){const t1=(h+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K[i]+w[i])|0,t2=((rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c)))|0;h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;}
 input[0]=0x6a09e667+a;input[1]=0xbb67ae85+b;input[2]=0x3c6ef372+c;input[3]=0xa54ff53a+d;input[4]=0x510e527f+e;input[5]=0x9b05688c+f;input[6]=0x1f83d9ab+g;input[7]=0x5be0cd19+h;
}
function solve({seed,k,g},notify){
 if(typeof seed!=='string'||!/^[A-Za-z0-9_-]{43}=?$/.test(seed)||!Number.isSafeInteger(k)||k<=0||k>11000||!Number.isSafeInteger(g)||g<=0||k*g>64000000)throw Error('Unsupported challenge.');
 const raw=Uint8Array.from(atob(seed.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 if(raw.length!==32)throw Error('Invalid challenge.');
 const input=new Uint32Array(8),w=new Uint32Array(64),bytes=new DataView(raw.buffer),out=new Uint8Array((k+1)*32),view=new DataView(out.buffer);
 for(let i=0;i<8;i++)input[i]=bytes.getUint32(i*4);
 const checkpoint=at=>{for(let i=0;i<8;i++)view.setUint32(at*32+i*4,input[i]);};
 hash32(input,w);checkpoint(0);
 let last=performance.now();notify({type:'progress',completed:0,total:k});
 for(let seg=0;seg<k;seg++){for(let j=0;j<g;j++)hash32(input,w);checkpoint(seg+1);if(performance.now()-last>250||seg+1===k){last=performance.now();notify({type:'progress',completed:seg+1,total:k});}}
 const chunks=[];for(let i=0;i<out.length;i+=8192)chunks.push(String.fromCharCode(...out.subarray(i,i+8192)));
 return btoa(chunks.join(''));
}
let started=false;
self.onmessage=({data})=>{if(started)return;started=true;try{self.postMessage({type:'done',checkpoints:solve(data,m=>self.postMessage(m))})}catch{self.postMessage({type:'error',message:'Cloudflare challenge could not be completed.'})}};
