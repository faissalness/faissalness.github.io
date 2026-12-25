// Restore exact previously licensed/static Museum seed filenames from the project's authorized assets.
// Usage: node sync-gallery-assets.mjs <source repo root> <staged Worker assets root>
import {gallerySeed} from './gallery-seed.mjs';
import {resolve,join} from 'node:path';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
const [source,assets]=process.argv.slice(2);
if(!source||!assets)throw new Error('Provide the source repository and staged assets directories');
const input=resolve(source,'museum','assets'),output=resolve(assets,'museum','gallery');
if(input===output)throw new Error('Source and target must be separate');
if(!(await stat(input)).isDirectory()||!(await stat(resolve(assets))).isDirectory())throw new Error('Invalid source or asset directory');
const files=gallerySeed.map(x=>{const m=/^\/museum\/gallery\/([a-z0-9-]+\.jpg)$/.exec(x.imageUrl);if(!m)throw new Error('Unexpected public seed path');return m[1]});
if(new Set(files).size!==files.length||files.length!==22)throw new Error('Unexpected seed registry');
const images=await Promise.all(files.map(async name=>{const data=await readFile(join(input,name));if(data.length<64||data[0]!==255||data[1]!==216||data[2]!==255)throw new Error('Invalid JPEG: '+name);return {name,data}}));
await mkdir(output,{recursive:true});
for(const {name,data} of images){const to=join(output,name);let existing;try{existing=await readFile(to)}catch(e){if(e.code!=='ENOENT')throw e}if(existing&&!existing.equals(data))throw new Error('Existing alias differs: '+name);if(!existing)await writeFile(to,data,{flag:'wx'});}
console.log('Verified '+images.length+' licensed/original seed asset aliases; no external downloads.');
