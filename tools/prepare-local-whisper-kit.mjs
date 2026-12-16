// Explicit build only; downloads public licensed weights, never user audio.
import {mkdtemp,mkdir,writeFile,readFile,cp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {VERSION,MODEL,REVISION,CHUNK_BYTES,RUNTIME,MODEL_FILES,validateManifest,digest} from '../video-lab-whisper.js';
const temp=await mkdtemp(join(tmpdir(),'ugc-whisper-')),kit=join(temp,'kit'),out=resolve('local-whisper-kit');
async function download(url,max){const res=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!res.ok)throw Error('Public asset download failed '+res.status);const b=new Uint8Array(await res.arrayBuffer());if(!b.length||b.length>max)throw Error('Invalid asset size');return b}
try{
 const packed=JSON.parse(execFileSync('npm',['pack','@huggingface/transformers@3.8.1','--ignore-scripts','--json'],{cwd:temp,encoding:'utf8'}))[0];execFileSync('tar',['-xzf',packed.filename],{cwd:temp});
 const pkg=join(temp,'package'),packageMeta=JSON.parse(await readFile(join(pkg,'package.json'),'utf8'));if(packageMeta.version!=='3.8.1')throw Error('Wrong SDK version');
 await mkdir(join(kit,'parts'),{recursive:true});const meta={version:VERSION,model:MODEL,revision:REVISION,runtime:{},files:{}};
 for(const name of RUNTIME){const bytes=await readFile(join(pkg,'dist',name));if(bytes.length>25*1024*1024)throw Error('Runtime exceeds Pages size limit');await writeFile(join(kit,name),bytes);meta.runtime[name]={bytes:bytes.length,sha256:await digest(bytes)}}
 for(const key of MODEL_FILES){const data=await download('https://huggingface.co/'+MODEL+'/resolve/'+REVISION+'/'+key,64*1024*1024);if(key.endsWith('.json'))JSON.parse(new TextDecoder().decode(data));const entry={bytes:data.length,sha256:await digest(data),parts:[]};for(let i=0;i<Math.ceil(data.length/CHUNK_BYTES);i++){const part=data.subarray(i*CHUNK_BYTES,(i+1)*CHUNK_BYTES),path='parts/'+key.replaceAll('/','_')+'.'+i;await writeFile(join(kit,path),part);entry.parts.push({path,bytes:part.length,sha256:await digest(part)})}meta.files[key]=entry}
 const total=validateManifest(meta);
 for(const name of ['LICENSE','LICENSE.txt','NOTICE','README.md'])try{await cp(join(pkg,name),join(kit,'SDK-'+name))}catch(e){if(e.code!=='ENOENT')throw e}
 const license=await download('https://www.apache.org/licenses/LICENSE-2.0.txt',30000);await writeFile(join(kit,'MODEL-APACHE-LICENSE.txt'),license);
 const upstream=await download('https://raw.githubusercontent.com/openai/whisper/main/LICENSE',30000);await writeFile(join(kit,'WHISPER-UPSTREAM-LICENSE.txt'),upstream);
 await writeFile(join(kit,'MODEL-NOTICE.txt'),'Xenova/whisper-tiny ONNX conversion (Apache-2.0), pinned revision '+REVISION+'. Original OpenAI Whisper model MIT license. Transformers.js 3.8.1 and bundled ONNX Runtime: retain upstream notices. Model: https://huggingface.co/'+MODEL+'/tree/'+REVISION+'\n');
 await writeFile(join(kit,'manifest.json'),JSON.stringify(meta,null,2));await mkdir(out,{recursive:true});await cp(kit,out,{recursive:true});console.log('Whisper kit prepared:',total,'bytes; decoder split into',meta.files['onnx/decoder_model_merged_quantized.onnx'].parts.length,'parts');
}finally{await rm(temp,{recursive:true,force:true})}
