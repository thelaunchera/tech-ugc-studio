// Read-only production asset check. No authenticated requests or uploads.
import {probeKit} from '../video-lab-kit.js';
import {RUNTIME,MODEL_FILES,validateManifest} from '../video-lab-whisper.js';
const origin='https://ugc.thelaunchera.com',opts={origin,signal:AbortSignal.timeout(60000)};
const media=await probeKit(opts);
const base=new URL('/local-whisper-kit/',origin);
const response=await fetch(new URL('manifest.json',base),{signal:opts.signal,redirect:'error',cache:'no-store'});
if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw Error('Whisper manifest not published or invalid');
const manifest=await response.json(),bytes=validateManifest(manifest),assets=[...RUNTIME.map(path=>({path,bytes:manifest.runtime[path].bytes})),...MODEL_FILES.flatMap(key=>manifest.files[key].parts)];
for(const {path,bytes:size} of assets){const res=await fetch(new URL(path,base),{method:'HEAD',signal:opts.signal,redirect:'error',cache:'no-store'}),type=res.headers.get('content-type')||'',length=res.headers.get('content-length');if(!res.ok||type.includes('text/html')||path.endsWith('.wasm')&&!type.includes('application/wasm')||/\.(js|mjs)$/.test(path)&&!/(javascript|ecmascript)/.test(type)||length!==null&&Number(length)!==size)throw Error('Whisper asset unavailable: '+path)}
console.log('Published runtime availability verified:',{media,whisper:{files:assets.length,bytes}});console.log('Availability is not an inference or physical Safari certification.');
