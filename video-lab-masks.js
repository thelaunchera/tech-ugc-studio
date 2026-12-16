// Local color-based masking. No network, model downloads or recognition claims.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(x,d,a,b)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,a,b):d;
export function normalizeMask(value){
 const m=value&&typeof value==='object'?value:{};
 return {mode:['border','chroma'].includes(m.mode)?m.mode:'none',color:/^#[0-9a-f]{6}$/i.test(m.color||'')?m.color:'#ffffff',tolerance:finite(m.tolerance,48,5,220),feather:finite(m.feather,24,0,80),placement:m.placement==='behind'?'behind':'cutout'};
}
export function colorAt(rgba,w,h,x,y){
 const xx=clamp(Math.floor(x*w),0,w-1),yy=clamp(Math.floor(y*h),0,h-1),i=(yy*w+xx)*4;
 return '#'+[rgba[i],rgba[i+1],rgba[i+2]].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export function maskRGBA(rgba,w,h,options){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>1024*1024||rgba.length!==w*h*4)throw Error('Invalid mask dimensions');
 const m=normalizeMask(options),out=new Uint8ClampedArray(rgba);if(m.mode==='none')return out;
 const rgb=[1,3,5].map(i=>parseInt(m.color.slice(i,i+2),16)),n=w*h;
 const dist=p=>{const i=p*4;return Math.sqrt((rgba[i]-rgb[0])**2+(rgba[i+1]-rgb[1])**2+(rgba[i+2]-rgb[2])**2)};
 const lo=Math.max(0,m.tolerance-m.feather/2),hi=m.tolerance+m.feather/2;
 const opacity=d=>m.feather===0?(d<=m.tolerance?0:1):clamp((d-lo)/(hi-lo),0,1);
 if(m.mode==='chroma'){for(let p=0;p<n;p++)out[p*4+3]=Math.round(out[p*4+3]*opacity(dist(p)));return out}
 // Flood only connected background from the perimeter. Identical colors in an enclosed label survive.
 const seen=new Uint8Array(n),queue=new Int32Array(n);let head=0,tail=0;
 const push=p=>{if(seen[p])return;seen[p]=1;if(dist(p)<=hi||rgba[p*4+3]===0)queue[tail++]=p};
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}
 for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);out[p*4+3]=Math.round(out[p*4+3]*opacity(dist(p)));if(x>0)push(p-1);if(x<w-1)push(p+1);if(y>0)push(p-w);if(y<h-1)push(p+w)}
 return out;
}
export function maskCoverage(rgba){let removed=0;for(let i=3;i<rgba.length;i+=4)removed+=1-rgba[i]/255;return rgba.length?removed/(rgba.length/4):0}
const cached=new WeakMap();
export function foregroundFor(asset,options){
 if(!asset)return null;const m=normalizeMask(options);if(m.mode==='none')return null;
 const w=asset.videoWidth||asset.naturalWidth||asset.width,h=asset.videoHeight||asset.naturalHeight||asset.height;if(!w||!h)return null;
 // Limit work for mobile devices. Still frames can retain higher detail.
 const moving=asset.tagName==='VIDEO',size=moving?480:900,scale=Math.min(1,size/Math.max(w,h)),dw=Math.max(1,Math.round(w*scale)),dh=Math.max(1,Math.round(h*scale));
 const key=JSON.stringify(m),time=moving?asset.currentTime:0;let entry=cached.get(asset);
 if(entry&&entry.key===key&&Math.abs(entry.time-time)<(moving?1/24:.001))return entry.canvas;
 if(!entry){const canvas=document.createElement('canvas');entry={canvas,ctx:canvas.getContext('2d',{willReadFrequently:true})};cached.set(asset,entry)}
 const {canvas,ctx}=entry;if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh}
 ctx.clearRect(0,0,dw,dh);ctx.drawImage(asset,0,0,dw,dh);const frame=ctx.getImageData(0,0,dw,dh),data=maskRGBA(frame.data,dw,dh,m);frame.data.set(data);ctx.putImageData(frame,0,0);entry.key=key;entry.time=time;entry.coverage=maskCoverage(data);return canvas;
}
export function lastCoverage(asset){return cached.get(asset)?.coverage??null}
