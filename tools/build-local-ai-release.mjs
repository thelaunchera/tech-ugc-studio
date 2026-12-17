// Prepare both model kits in isolation and copy only generated public assets
// into an explicitly selected, existing static site output. Never deploy here.
import {mkdtemp,mkdir,stat,realpath,rename,rm,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const scriptDir=dirname(fileURLToPath(import.meta.url)),arg=process.argv[2];
if(!arg)throw Error('Usage: node tools/build-local-ai-release.mjs <existing static output directory>');
const out=await realpath(resolve(arg));
if(!(await stat(join(out,'index.html'))).isFile())throw Error('Output must already contain index.html');
const names=['local-ai-kit','local-whisper-kit'],temp=await mkdtemp(join(out,'.ai-release-'));
const backup=new Map(),installed=[];
try{
 for(const name of ['prepare-local-ai-kit.mjs','verify-local-ai-kit.mjs','prepare-local-whisper-kit.mjs','verify-local-whisper-kit.mjs'])execFileSync(process.execPath,[join(scriptDir,name)],{cwd:temp,stdio:'inherit'});
 // Preserve old generated directories until both new kits are fully verified.
 for(const name of names){const target=join(out,name);let info;try{info=await lstat(target)}catch(e){if(e.code!=='ENOENT')throw e}if(info){if(!info.isDirectory()||info.isSymbolicLink())throw Error('Unexpected kit path: '+name);const old=join(temp,name+'.old');await rename(target,old);backup.set(target,old)}await rename(join(temp,name),target);installed.push(target)}
 console.log('Both verified model kits are ready in the existing static output. No deployment performed.');
}catch(e){for(const target of installed.reverse())await rm(target,{recursive:true,force:true});for(const [target,old] of backup)await rename(old,target);throw e}
finally{await rm(temp,{recursive:true,force:true})}
