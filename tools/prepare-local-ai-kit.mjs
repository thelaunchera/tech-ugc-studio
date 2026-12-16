// Explicit build-only operation. No owner files, credentials, or external inference.
import {mkdtemp,readFile,writeFile,mkdir,cp,readdir,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {KIT_VERSION,KIT_FILES,MAX_ASSET_BYTES,validateKitManifest} from '../video-lab-kit.js';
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
 const response=await fetch(model,{signal:AbortSignal.timeout(60000)});if(!response.ok)throw Error('Model download failed: '+response.status);const bytes=Buffer.from(await response.arrayBuffer());
 if(bytes.length<1000000||bytes.length>25000000||bytes.subarray(4,8).toString()!=='TFL3')throw Error('Invalid TFLite model');
 await writeFile(join(temp,'kit','interactive_segmentation.tflite'),bytes);
 for(const name of ['LICENSE','LICENSE.txt','NOTICE','README.md']){try{await cp(join(pkg,name),join(temp,'kit',name))}catch(e){if(e.code!=='ENOENT')throw e}}
 const hashes={},sizes={};for(const name of KIT_FILES){const file=join(temp,'kit',name);sizes[name]=(await stat(file)).size;if(sizes[name]>MAX_ASSET_BYTES)throw Error('Asset exceeds 25 MiB: '+name);hashes[name]=createHash('sha256').update(await readFile(file)).digest('hex')}
 const meta={version:KIT_VERSION,segmenter:true,sdk:manifest.version,model,modelLicense:'Apache-2.0',hashes,sizes};const inventory=validateKitManifest(meta);
 const license=await fetch('https://www.apache.org/licenses/LICENSE-2.0.txt',{signal:AbortSignal.timeout(30000)});if(!license.ok)throw Error('Apache license unavailable');const licenseText=await license.text();if(!licenseText.includes('Apache License')||!licenseText.includes('Version 2.0')||licenseText.length>30000)throw Error('Invalid license text');await writeFile(join(temp,'kit','MODEL-LICENSE.txt'),licenseText);
 await writeFile(join(temp,'kit','MODEL-NOTICE.txt'),'Google MediaPipe MagicTouch object segmentation model, version 1. Apache License 2.0. Model card: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MagicTouch.pdf\nSource: '+model+'\nSDK: @mediapipe/tasks-vision 0.10.21. Original SDK notices retained where provided.\n');
 await writeFile(join(temp,'kit','manifest.json'),JSON.stringify(meta,null,2));
 // Never replace a previous working kit unless preparation has completed.
 await mkdir(out,{recursive:true});await cp(join(temp,'kit'),out,{recursive:true});
 console.log('Prepared local Smart Cutout kit:',inventory.files,'assets,',inventory.bytes,'bytes');console.log(JSON.stringify({hashes,sizes}));
}finally{await rm(temp,{recursive:true,force:true})}
