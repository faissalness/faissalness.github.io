import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import solc from 'solc';
const require=createRequire(import.meta.url);
export function compile(){
 const sourceName='FJTestCoin.sol';
 const input={language:'Solidity',sources:{[sourceName]:{content:readFileSync(new URL('./'+sourceName,import.meta.url),'utf8')}},
  settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}};
 const resolveImport=pathname=>{
  // Only pinned OpenZeppelin sources from npm; never arbitrary paths or network.
  if(!pathname.startsWith('@openzeppelin/contracts/')||pathname.includes('..'))return {error:'Import outside pinned dependency'};
  try{return {contents:readFileSync(require.resolve(pathname),'utf8')}}catch{return {error:'Pinned import unavailable'};}
 };
 const out=JSON.parse(solc.compile(JSON.stringify(input),{import:resolveImport}));
 const errors=(out.errors||[]).filter(e=>e.severity==='error');if(errors.length)throw Error(errors.map(e=>e.formattedMessage).join('\n'));
 const c=out.contracts[sourceName].FJTestCoin;
 if(!c||!c.evm.bytecode.object)throw Error('Missing compiler output');
 return {compiler:solc.version(),abi:c.abi,bytecode:'0x'+c.evm.bytecode.object,runtime:'0x'+c.evm.deployedBytecode.object};
}
if(process.argv[1]===new URL(import.meta.url).pathname){const c=compile();console.log(JSON.stringify({compiler:c.compiler,creationBytes:(c.bytecode.length-2)/2,runtimeBytes:(c.runtime.length-2)/2}));}
