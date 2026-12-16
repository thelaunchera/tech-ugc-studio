// Public runtime assets only. This manifest must never contain owner data.
export const KIT_VERSION='mp-0.10.21-magic-touch-v1';
export const MAX_ASSET_BYTES=25*1024*1024;
export const KIT_FILES=['vision_bundle.mjs','interactive_segmentation.tflite','wasm/vision_wasm_internal.js','wasm/vision_wasm_internal.wasm','wasm/vision_wasm_nosimd_internal.js','wasm/vision_wasm_nosimd_internal.wasm'];
export function validateKitManifest(meta){
 if(meta?.version!==KIT_VERSION||meta.segmenter!==true||meta.sdk!=='0.10.21'||meta.modelLicense!=='Apache-2.0')throw Error('Kit local incompatible o incompleto.');
 if(Object.keys(meta.hashes||{}).length!==KIT_FILES.length||Object.keys(meta.sizes||{}).length!==KIT_FILES.length)throw Error('Inventario del kit incompleto.');
 for(const file of KIT_FILES){if(!/^[a-f0-9]{64}$/.test(meta.hashes[file]||'')||!Number.isSafeInteger(meta.sizes[file])||meta.sizes[file]<=0||meta.sizes[file]>MAX_ASSET_BYTES)throw Error('Archivo del kit inválido: '+file)}
 return {bytes:KIT_FILES.reduce((sum,file)=>sum+meta.sizes[file],0),files:KIT_FILES.length}
}
export async function fetchKitManifest({signal,origin=globalThis.location.origin,fetcher=fetch}={}){
 const base=new URL('/local-ai-kit/',origin),response=await fetcher(new URL('manifest.json',base),{signal,cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(!response.ok||!(response.headers.get('content-type')||'').includes('json'))throw Error('Smart Cutout no está instalado en este sitio. Usa las máscaras de color por ahora.');
 const meta=await response.json(),inventory=validateKitManifest(meta);return {base,meta,...inventory}
}
export async function probeKit(options={}){
 const {base,meta,bytes,files}=await fetchKitManifest(options),fetcher=options.fetcher||fetch;
 await Promise.all(KIT_FILES.map(async file=>{
 const response=await fetcher(new URL(file,base),{method:'HEAD',signal:options.signal,credentials:'same-origin',redirect:'error',cache:'no-store'});
 const type=response.headers.get('content-type')||'',length=response.headers.get('content-length');
 if(!response.ok||type.includes('text/html')||file.endsWith('.wasm')&&!type.includes('application/wasm')||/\.(js|mjs)$/.test(file)&&!/(javascript|ecmascript)/.test(type)||length!==null&&Number(length)!==meta.sizes[file])throw Error('Archivo del kit no disponible o incompatible: '+file)
 }));return {bytes,files}
}
