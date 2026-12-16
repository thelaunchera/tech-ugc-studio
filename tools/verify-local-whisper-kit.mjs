import {readFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {RUNTIME,MODEL_FILES,validateManifest,verifiedFile,digest} from '../video-lab-whisper.js';
const dir=resolve('local-whisper-kit'),meta=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8')),total=validateManifest(meta);
for(const key of RUNTIME){const bytes=await readFile(join(dir,key)),entry=meta.runtime[key];if(bytes.length!==entry.bytes||await digest(bytes)!==entry.sha256)throw Error('Runtime integrity failed: '+key)}
for(const key of MODEL_FILES){const entry=meta.files[key];await verifiedFile(entry,'https://local.invalid/',async url=>new Response(await readFile(join(dir,new URL(url).pathname.slice(1)))));}
for(const key of ['MODEL-APACHE-LICENSE.txt','WHISPER-UPSTREAM-LICENSE.txt','MODEL-NOTICE.txt'])if(!(await stat(join(dir,key))).size)throw Error('Missing license notice: '+key);
console.log('Verified Whisper release:',total,'bytes; all runtime and model hashes verified.');
