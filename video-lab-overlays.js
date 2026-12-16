// Independent, locally stored picture-in-picture tracks. No network or media upload.
const num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
const safe=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v)?v:'';
export function normalizeOverlays(raw){
 const seen=new Set();return (Array.isArray(raw)?raw.slice(0,2):[]).filter(v=>v&&safe(v.id)&&!seen.has(v.id)&&seen.add(v.id)).map(v=>({id:v.id,name:typeof v.name==='string'?v.name.slice(0,160):'',kind:v.kind==='video'?'video':'image',start:num(v.start,0,0,1),end:num(v.end,1,0,1),offset:num(v.offset,0,0,300),x:num(v.x,.75,0,1),y:num(v.y,.25,0,1),width:num(v.width,.35,.05,1),height:num(v.height,.25,.05,1),opacity:num(v.opacity,1,0,1),rotation:num(v.rotation,0,-180,180),shape:['ellipse','animated'].includes(v.shape)?v.shape:'rectangle',maskStart:num(v.maskStart,.2,.05,1),maskEnd:num(v.maskEnd,1,.05,1),position:v.position==='behind'?'behind':'front'})).filter(v=>v.end>v.start)
}
export function overlayFrame(o,seconds,t){
 const start=o.start*seconds,end=o.end*seconds;if(t<start||t>=end)return null;
 const p=(t-start)/(end-start);return {time:o.offset+t-start,mask:o.shape==='animated'?o.maskStart+(o.maskEnd-o.maskStart)*p:1}
}
export function splitOverlays(raw,seconds,lo,hi){
 return normalizeOverlays(normalizeOverlays(raw).filter(o=>o.end>lo&&o.start<hi).map(o=>{
 const a=Math.max(lo,o.start),b=Math.min(hi,o.end),p=t=>(t-o.start)/(o.end-o.start),mask=t=>o.maskStart+(o.maskEnd-o.maskStart)*p(t);
 return {...o,start:(a-lo)/(hi-lo),end:(b-lo)/(hi-lo),offset:o.offset+(a-o.start)*seconds,maskStart:mask(a),maskEnd:mask(b)}
 }))
}
export function moveScene(scenes,files,from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=scenes.length||to>=scenes.length)throw Error('Posición inválida.');
 const next=[...scenes],media=next.map((_,i)=>files[i]||null);next.splice(to,0,next.splice(from,1)[0]);media.splice(to,0,media.splice(from,1)[0]);return {scenes:next,files:media}
}
export function overlayReferences(scenes){return [...new Set(scenes.flatMap(s=>normalizeOverlays(s.overlays).map(o=>o.id)))]}
export function drawOverlays(ctx,scene,local,w,h,nodes,position){
 for(const o of scene.overlays||[]){if(o.position!==position)continue;const frame=overlayFrame(o,scene.seconds,local),node=nodes?.[o.id];if(!frame||!node)continue;
 const mw=node.videoWidth||node.naturalWidth||node.width,mh=node.videoHeight||node.naturalHeight||node.height;if(!mw||!mh)continue;
 const dw=o.width*w,dh=o.height*h,k=Math.max(dw/mw,dh/mh);
 ctx.save();ctx.translate(o.x*w,o.y*h);ctx.rotate(o.rotation*Math.PI/180);ctx.globalAlpha=o.opacity;ctx.beginPath();
 if(o.shape==='rectangle')ctx.rect(-dw/2,-dh/2,dw,dh);else ctx.ellipse(0,0,dw/2*frame.mask,dh/2*frame.mask,0,0,Math.PI*2);
 ctx.clip();ctx.drawImage(node,-mw*k/2,-mh*k/2,mw*k,mh*k);ctx.restore()
 }
}
