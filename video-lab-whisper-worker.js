// Dedicated local worker. No remote model fallback, no user-audio upload.
import {MODEL,REVISION,validateManifest,verifiedFile,assertTranscriptionQuality,whisperOptions} from './video-lab-whisper.js?v=2';
const base=new URL('/local-whisper-kit/',self.location.origin),originalFetch=self.fetch.bind(self);
let active=false;
self.onmessage=async({data})=>{
 if(active)return;active=true;
 try{
  if(!(data?.audio instanceof Float32Array)||data.audio.length<8000||data.audio.length>960000||!['en','es'].includes(data.language))throw Error('Audio o idioma inválido.');
  const response=await originalFetch(new URL('manifest.json',base),{credentials:'same-origin',redirect:'error',cache:'no-store'});
  if(!response.ok||!(response.headers.get('content-type')||'').includes('json'))throw Error('Whisper no está instalado en este sitio.');
  const manifest=await response.json();validateManifest(manifest);
  // Restrict this isolated worker's fetch to the model kit. Reconstruct requested
  // virtual model files from verified same-origin chunks, without a server route.
  const prefix=new URL('models/'+MODEL+'/',base).pathname;
  self.fetch=async(input,init)=>{
   const url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,self.location.origin);
   if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))throw Error('Solicitud externa bloqueada.');
   if(url.pathname.startsWith(prefix)){
    const key=url.pathname.slice(prefix.length),entry=manifest.files[key];
    if(!Object.hasOwn(manifest.files,key)||!entry)return new Response(null,{status:404});
    self.postMessage({type:'progress',message:'Verificando '+key});
    const bytes=await verifiedFile(entry,base,originalFetch);
    return new Response(bytes,{headers:{'content-type':key.endsWith('.json')?'application/json':'application/octet-stream','content-length':String(bytes.length)}});
   }
   return originalFetch(input,{...init,credentials:'same-origin',redirect:'error'});
  };
  const {env,pipeline}=await import(/* webpackIgnore: true */ new URL('transformers.min.js',base).href);
  env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath=new URL('models/',base).href;env.useBrowserCache=false;env.useFSCache=false;
  env.backends.onnx.wasm.wasmPaths=base.href;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;
  self.postMessage({type:'progress',message:'Cargando modelo local…'});
  const transcribe=await pipeline('automatic-speech-recognition',MODEL,{device:'wasm',dtype:'q8',revision:REVISION});
  try{self.postMessage({type:'progress',message:'Transcribiendo en este dispositivo…'});const seconds=data.audio.length/16000;let result=await transcribe(data.audio,whisperOptions(data.language,seconds));try{assertTranscriptionQuality(result,seconds)}catch(e){self.postMessage({type:'progress',message:'Revisando una transcripción poco fiable…'});result=await transcribe(data.audio,whisperOptions(data.language,seconds,true));assertTranscriptionQuality(result,seconds)}self.postMessage({type:'result',result})}
  finally{await transcribe.dispose?.()}
 }catch(e){self.postMessage({type:'error',message:String(e?.message||e).slice(0,240)})}
};
