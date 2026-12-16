import {readFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {KIT_FILES,validateKitManifest} from '../video-lab-kit.js';
const dir=resolve(process.argv[2]||'local-ai-kit'),meta=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));
const inventory=validateKitManifest(meta);
for(const file of KIT_FILES){const path=join(dir,file),info=await stat(path),bytes=await readFile(path);if(!info.isFile()||info.size!==meta.sizes[file]||createHash('sha256').update(bytes).digest('hex')!==meta.hashes[file])throw Error('Kit integrity failure: '+file)}
const license=await readFile(join(dir,'MODEL-LICENSE.txt'),'utf8');if(!license.includes('Apache License')||!license.includes('Version 2.0'))throw Error('Model license missing or invalid');
await stat(join(dir,'MODEL-NOTICE.txt'));
console.log('Verified local AI release:',inventory.files,'files,',inventory.bytes,'bytes; license and SHA-256 verified.');
