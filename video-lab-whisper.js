// Shared local Whisper release format and pure audio/subtitle helpers.
export const VERSION='whisper-tiny-q8-tjs-3.8.1-v1';
export const MODEL='Xenova/whisper-tiny';
export const REVISION='5332fcc35e32a33b86612b9a57a89be7906102b1';
export const CHUNK_BYTES=16*1024*1024;
export const RUNTIME=['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm'];
export const MODEL_FILES=['config.json','generation_config.json','preprocessor_config.json','tokenizer.json','tokenizer_config.json','onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx'];
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function validateManifest(m){
 if(m?.version!==VERSION||m.model!==MODEL||m.revision!==REVISION)throw Error('Kit Whisper incompatible.');
 let total=0;for(const key of RUNTIME){const v=m.runtime?.[key];if(!v||!sha(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>25*1024*1024)throw Error('Runtime Whisper incompleto.');total+=v.bytes}
 for(const key of MODEL_FILES){const v=m.files?.[key];if(!v||!sha(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>64*1024*1024||!Array.isArray(v.parts)||v.parts.length!==Math.ceil(v.bytes/CHUNK_BYTES))throw Error('Modelo Whisper incompleto: '+key);
 let bytes=0;for(let i=0;i<v.parts.length;i++){const p=v.parts[i];if(p.path!=='parts/'+key.replaceAll('/','_')+'.'+i||!sha(p.sha256)||p.bytes!==Math.min(CHUNK_BYTES,v.bytes-i*CHUNK_BYTES))throw Error('Fragmento Whisper inválido.');bytes+=p.bytes}if(bytes!==v.bytes)throw Error('Tamaño incorrecto.');total+=bytes}
 if(total>120*1024*1024)throw Error('Kit Whisper supera el presupuesto local.');return total
}
export async function verifiedFile(entry,base,fetcher=fetch){
 const bytes=new Uint8Array(entry.bytes);let offset=0;
 for(const part of entry.parts){const response=await fetcher(new URL(part.path,base),{credentials:'same-origin',redirect:'error'});if(!response.ok)throw Error('Fragmento Whisper ausente.');const data=new Uint8Array(await response.arrayBuffer());if(data.byteLength!==part.bytes||await digest(data)!==part.sha256)throw Error('Fragmento Whisper corrupto.');bytes.set(data,offset);offset+=data.length}
 if(await digest(bytes)!==entry.sha256)throw Error('Integridad de modelo incorrecta.');return bytes
}
export async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')}
export function audioForWhisper(buffer,track={},duration=60){
 const rate=16000,seconds=Math.max(0,Math.min(60,duration-(track.delay||0),track.length||Infinity,buffer.duration-(track.trim||0))),count=Math.floor(seconds*rate);if(count<rate/2)throw Error('Selecciona al menos medio segundo de narración.');
 const srcRate=buffer.sampleRate,channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i)),audio=new Float32Array(count);
 for(let i=0;i<count;i++){const pos=((track.trim||0)+i/rate)*srcRate,j=Math.floor(pos),f=pos-j;for(const channel of channels)audio[i]+=((channel[j]||0)*(1-f)+(channel[j+1]||0)*f)/channels.length}
 return audio
}
export function transcriptionCues(result,offset,duration){
 const cues=[];let prior=0;for(const chunk of Array.isArray(result?.chunks)?result.chunks.slice(0,300):[]){const [start,end]=chunk.timestamp||[],text=typeof chunk.text==='string'?chunk.text.trim().slice(0,145):'';if(!text||!Number.isFinite(start))continue;const a=Math.max(prior,Math.min(duration,start+offset)),b=Math.min(duration,Number.isFinite(end)?end+offset:duration);if(b>a){cues.push({start:+a.toFixed(3),end:+b.toFixed(3),text});prior=b}}
 return cues.filter(c=>c.end>c.start)
}

// Reject repeated decoding loops rather than silently truncating them into usable captions.
export function assertTranscriptionQuality(result,seconds){
 const raw=typeof result?.text==='string'?result.text:(result?.chunks||[]).map(c=>c.text||'').join(' ');
 const words=raw.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 if(!words.length)throw Error('No se reconoció voz suficiente.');
 if(words.length>Math.max(18,Math.ceil(seconds*7+8)))throw Error('Transcripción poco fiable: demasiadas palabras para el audio.');
 for(let size=1;size<=6;size++){for(let i=0;i+size*4<=words.length;i++){let same=true;for(let j=size;j<size*4;j++){if(words[i+j]!==words[i+j%size]){same=false;break}}if(same)throw Error('Transcripción repetitiva. Prueba una narración más clara o un fragmento corto.')}}
 return result
}
export function whisperOptions(language,seconds,retry=false){
 const options={language:language==='es'?'spanish':'english',task:'transcribe',return_timestamps:true,do_sample:false,num_beams:language==='es'?(retry?5:3):(retry?3:1),max_new_tokens:Math.min(220,Math.max(24,Math.ceil(Math.min(seconds,30)*8+12))),repetition_penalty:1.12,no_repeat_ngram_size:4};
 if(seconds>28){options.chunk_length_s=25;options.stride_length_s=4}
 return options
}

export function runWhisper(audio,language,{signal,onProgress=()=>{}}={}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('Transcripción cancelada.'));return}
  if(typeof Worker!=='function'){reject(Error('Este navegador no admite Whisper local.'));return}
  let worker;try{worker=new Worker(new URL('./video-lab-whisper-worker.js?v=3',import.meta.url),{type:'module'})}catch(e){reject(e);return}
  let settled=false;const finish=(err,result)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();err?reject(err):resolve(result)};
  const abort=()=>finish(Error('Transcripción cancelada.')),timer=setTimeout(()=>finish(Error('Whisper excedió el tiempo de procesamiento. Usa un clip más corto o el SRT manual.')),180000);
  worker.onmessage=({data})=>{if(data?.type==='progress')onProgress(data.message);else if(data?.type==='result')finish(null,data.result);else if(data?.type==='error')finish(Error(data.message))};
  worker.onerror=()=>finish(Error('No se pudo ejecutar Whisper en este navegador.'));signal?.addEventListener('abort',abort,{once:true});
  try{worker.postMessage({audio,language},[audio.buffer])}catch(e){finish(e)}
 })
}
