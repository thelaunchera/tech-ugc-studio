// Optional same-origin model kit. No remote code fallback or private-media upload.
export const KIT_VERSION='mp-0.10.21-magic-touch-v1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function applyConfidence(rgba,w,h,confidence,mw,mh,threshold=.5,feather=.14){
 if(!Number.isInteger(w)||!Number.isInteger(h)||!Number.isInteger(mw)||!Number.isInteger(mh)||Math.min(w,h,mw,mh)<1||w*h>1024*1024||mw*mh>1024*1024||rgba.length!==w*h*4||confidence.length!==mw*mh)throw Error('Invalid confidence mask dimensions');
 const out=new Uint8ClampedArray(rgba);threshold=clamp(threshold,.1,.9);feather=clamp(feather,.01,.5);
 let kept=0;
 for(let y=0;y<h;y++){for(let x=0;x<w;x++){
 const xx=clamp((x+.5)*mw/w-.5,0,mw-1),yy=clamp((y+.5)*mh/h-.5,0,mh-1),x0=Math.floor(xx),y0=Math.floor(yy),x1=Math.min(mw-1,x0+1),y1=Math.min(mh-1,y0+1),fx=xx-x0,fy=yy-y0;
 const p=(confidence[y0*mw+x0]*(1-fx)+confidence[y0*mw+x1]*fx)*(1-fy)+(confidence[y1*mw+x0]*(1-fx)+confidence[y1*mw+x1]*fx)*fy;
 if(!Number.isFinite(p))throw Error('Invalid mask confidence');
 const i=(y*w+x)*4+3;out[i]=Math.round(out[i]*clamp((p-threshold+feather/2)/feather,0,1));kept+=out[i]/255;
 }}
 return {rgba:out,coverage:kept/(w*h)};
}
export async function openSmartCutout({signal}={}){
 const base=new URL('/local-ai-kit/',globalThis.location.origin);
 const manifest=await fetch(new URL('manifest.json',base),{signal,cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(!manifest.ok||!(manifest.headers.get('content-type')||'').includes('json'))throw Error('Smart Cutout no está instalado en este sitio. Usa las máscaras de color por ahora.');
 const meta=await manifest.json();if(meta.version!==KIT_VERSION||meta.segmenter!==true)throw Error('Kit local incompatible o incompleto.');
 if(signal?.aborted)throw Error('Cancelado');
 const {FilesetResolver,InteractiveSegmenter}=await import(/* webpackIgnore: true */ new URL('vision_bundle.mjs',base).href);
 const files=await FilesetResolver.forVisionTasks(new URL('wasm',base).href);
 const segmenter=await InteractiveSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('interactive_segmentation.tflite',base).href,delegate:'CPU'},outputCategoryMask:false,outputConfidenceMasks:true});
 if(signal?.aborted){segmenter.close();throw Error('Cancelado')}
 let closed=false;
 return {close(){if(!closed){closed=true;segmenter.close()}},select(canvas,x,y,threshold=.5){
 if(closed)throw Error('Smart Cutout cerrado');
 let mask=null;segmenter.segment(canvas,{keypoint:{x:clamp(x,0,1),y:clamp(y,0,1)}},result=>{
 const masks=result.confidenceMasks||[];
 // MagicTouch may expose a single foreground confidence channel; legacy two-channel models expose foreground at index 1.
 const foreground=masks.length===1?masks[0]:masks.length===2?masks[1]:null;if(!foreground)throw Error('El modelo no devolvió la máscara de primer plano (canales: '+masks.length+').');
 mask={data:new Float32Array(foreground.getAsFloat32Array()),width:foreground.width,height:foreground.height};
 });
 if(!mask)throw Error('No se pudo calcular la máscara.');
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),source=ctx.getImageData(0,0,w,h),out=applyConfidence(source.data,w,h,mask.data,mask.width,mask.height,threshold);
 if(out.coverage<.005||out.coverage>.995)throw Error('Recorte vacío o completo. Selecciona otro punto o cambia la sensibilidad.');
 const output=document.createElement('canvas');output.width=w;output.height=h;const oc=output.getContext('2d');source.data.set(out.rgba);oc.putImageData(source,0,0);return output;
 }};
}
