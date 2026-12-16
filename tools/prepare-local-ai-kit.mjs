// Explicit build-only operation. No owner files, credentials, or external inference.
import {mkdtemp,readFile,writeFile,mkdir,cp,readdir,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out=resolve('local-ai-kit'),temp=await mkdtemp(join(tmpdir(),'ugc-local-ai-'));
const model='https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite';
try{
 const pack=JSON.parse(execFileSync('npm',['pack','@mediapipe/tasks-vision@0.10.21','--ignore-scripts','--json'],{cwd:temp,encoding:'utf8'}))[0];
 execFileSync('tar',['-xzf',pack.filename],{cwd:temp});
 const pkg=join(temp,'package'),manifest=JSON.parse(await readFile(join(pkg,'package.json'),'utf8'));
 if(manifest.version!=='0.10.21')throw Error('Unexpected SDK version');
 await mkdir(join(temp,'kit','wasm'),{recursive:true});
 await cp(join(pkg,'vision_bundle.mjs'),join(temp,'kit','vision_bundle.mjs'));
 for(const file of await readdir(join(pkg,'wasm'))){if(!/\.(wasm|js)$/.test(file))continue;await cp(join(pkg,'wasm',file),join(temp,'kit','wasm',file))}
 const response=await fetch(model);if(!response.ok)throw Error('Model download failed: '+response.status);const bytes=Buffer.from(await response.arrayBuffer());
 if(bytes.length<1000000||bytes.length>25000000||bytes.subarray(4,8).toString()!=='TFL3')throw Error('Invalid TFLite model');
 await writeFile(join(temp,'kit','interactive_segmentation.tflite'),bytes);
 for(const name of ['LICENSE','LICENSE.txt','NOTICE','README.md']){try{await cp(join(pkg,name),join(temp,'kit',name))}catch(e){if(e.code!=='ENOENT')throw e}}
 const hashes={};for(const name of ['vision_bundle.mjs','interactive_segmentation.tflite',...(await readdir(join(temp,'kit','wasm'))).map(v=>'wasm/'+v)]){const file=join(temp,'kit',name);if((await stat(file)).size>25*1024*1024)throw Error('Asset exceeds 25 MiB: '+name);hashes[name]=createHash('sha256').update(await readFile(file)).digest('hex')}
 await writeFile(join(temp,'kit','manifest.json'),JSON.stringify({version:'mp-0.10.21-magic-touch-v1',segmenter:true,sdk:manifest.version,model,hashes},null,2));
 // Never replace a previous working kit unless preparation has completed.
 await mkdir(out,{recursive:true});await cp(join(temp,'kit'),out,{recursive:true});
 console.log('Prepared local Smart Cutout kit:',Object.keys(hashes).length,'assets');
}finally{await rm(temp,{recursive:true,force:true})}
