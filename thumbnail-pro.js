import {LIGHTS,PRESETS,drawCreativeLight} from './video-lab-creative.js?v=1';
import {FORMATS,exportSize} from './video-lab-editor.js?v=3';
import {normalizeMask,maskRGBA,maskCoverage} from './video-lab-masks.js?v=1';
export {LIGHTS,FORMATS,PRESETS};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d,a,b)=>Number.isFinite(Number(v))?clamp(Number(v),a,b):d;
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
const txt=(v,n)=>String(v??'').slice(0,n);
export const FINISHES=['none','spotlight','grain','glass','photo','split'];
export const TITLE_TREATMENTS=['solid','outline','stamp','vertical'];
export function coverSize(format='9:16'){return exportSize(format,1080)}
export function normalizePro(raw={}){
 const p=raw&&typeof raw==='object'?raw:{};
 const seen=new Set(),layers=[];
 for(const l of (Array.isArray(p.layers)?p.layers:[]).slice(0,16)){
  if(!l||!['text','shape','image'].includes(l.kind)||typeof l.id!=='string'||!l.id||seen.has(l.id))continue;seen.add(l.id);
  layers.push({id:txt(l.id,80),kind:l.kind,name:txt(l.name,60),text:txt(l.text,160),font:txt(l.font||'Arial',40),color:color(l.color,'#ffffff'),x:num(l.x,.5,0,1),y:num(l.y,.5,0,1),width:num(l.width,.35,.03,1),height:num(l.height,.15,.02,1),size:num(l.size,65,16,220),rotation:num(l.rotation,0,-180,180),opacity:num(l.opacity,1,0,1),behind:l.behind===true,hidden:l.hidden===true,locked:l.locked===true,bold:l.bold!==false,shape:['rect','ellipse','line'].includes(l.shape)?l.shape:'rect',assetId:txt(l.assetId,80)})
 }
 return {format:Object.hasOwn(FORMATS,p.format)?p.format:'9:16',light:LIGHTS.includes(p.light)?p.light:'none',lightAmount:num(p.lightAmount,.5,0,1),lightX:num(p.lightX,.5,0,1),finish:FINISHES.includes(p.finish)?p.finish:'none',finishAmount:num(p.finishAmount,.5,0,1),titleTreatment:TITLE_TREATMENTS.includes(p.titleTreatment)?p.titleTreatment:'solid',tracking:num(p.tracking,0,-3,20),leading:num(p.leading,1.06,.8,1.7),titleShadow:num(p.titleShadow,12,0,40),stroke:num(p.stroke,3,1,12),rotation:num(p.rotation,0,-180,180),background:color(p.background,'#2B2B29'),isolated:p.isolated===true,mask:normalizeMask(p.mask),layers}
}
export function applyCreativePreset(pro,key){const preset=PRESETS[key];if(!preset)return normalizePro(pro);return normalizePro({...pro,light:preset.light,lightAmount:preset.intensity,titleTreatment:preset.title==='outline'?'outline':preset.title==='stamp'?'stamp':'solid',finish:({ 'clean-beauty':'glass','editorial-launch':'photo','tech-demo':'split','lifestyle-film':'grain','product-reveal':'spotlight'})[key]||'none'})}
export function paintProEffects(ctx,p,w,h,source){
 drawCreativeLight(ctx,{light:p.light,lightAmount:p.lightAmount,lightX:p.lightX},w,h);
 if(p.finish==='none'||!p.finishAmount)return;
 ctx.save();ctx.globalAlpha=p.finishAmount;
 if(p.finish==='spotlight'){const g=ctx.createRadialGradient(w*.5,h*.5,w*.1,w*.5,h*.5,Math.max(w,h)*.65);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,.65)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
 if(p.finish==='grain'){ctx.fillStyle='rgba(255,255,255,.24)';for(let i=0;i<1600;i++)ctx.fillRect((i*197.37)%w,(i*307.91)%h,1.6,1.6)}
 if(p.finish==='glass'){ctx.fillStyle='rgba(255,255,255,.18)';ctx.fillRect(w*.06,h*.1,w*.88,h*.27);ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=2;ctx.strokeRect(w*.06,h*.1,w*.88,h*.27)}
 if(p.finish==='photo'){ctx.strokeStyle='#F7F3EA';ctx.lineWidth=10;ctx.strokeRect(30,30,w-60,h-60)}
 if(p.finish==='split'&&source){ctx.save();ctx.beginPath();ctx.rect(w*.65,0,w*.35,h);ctx.clip();const k=Math.max(w*.35/source.width,h/source.height)*1.4;ctx.drawImage(source,w*.825-source.width*k/2,h/2-source.height*k/2,source.width*k,source.height*k);ctx.restore();ctx.strokeStyle='#F7F3EA';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w*.65,0);ctx.lineTo(w*.65,h);ctx.stroke()}
 ctx.restore();
}
export function drawProLayers(ctx,layers,assets,w,h,behind,fontStack){
 for(const l of layers){if(l.hidden||l.behind!==behind)continue;ctx.save();ctx.globalAlpha=l.opacity;ctx.translate(l.x*w,l.y*h);ctx.rotate(l.rotation*Math.PI/180);ctx.fillStyle=l.color;
 const W=l.width*w,H=l.height*h;
 if(l.kind==='image'){const a=assets[l.assetId];if(a){const k=Math.min(W/a.width,H/a.height);ctx.drawImage(a,-a.width*k/2,-a.height*k/2,a.width*k,a.height*k)}}
 else if(l.kind==='shape'){if(l.shape==='ellipse'){ctx.beginPath();ctx.ellipse(0,0,W/2,H/2,0,0,Math.PI*2);ctx.fill()}else ctx.fillRect(-W/2,-(l.shape==='line'?Math.min(8,H):H)/2,W,l.shape==='line'?Math.min(8,H):H)}
 else{ctx.font=(l.bold?'700 ':'400 ')+l.size+'px '+fontStack(l.font);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(l.text,0,0,W)}
 ctx.restore();}
}
export function paintTitle(ctx,line,x,y,maxWidth,p,size){
 ctx.save();ctx.translate(x,y);ctx.rotate(p.rotation*Math.PI/180);ctx.shadowBlur=p.titleShadow;
 if(p.titleTreatment==='stamp'){const width=Math.min(maxWidth,ctx.measureText(line).width+size*.45);ctx.save();ctx.fillStyle='rgba(0,0,0,.65)';ctx.fillRect(-width/2,-size*.1,width,size*1.15);ctx.restore()}
 if(p.titleTreatment==='vertical'){const chars=Array.from(line);ctx.textAlign='center';for(let i=0;i<chars.length;i++)ctx.fillText(chars[i],0,i*size*.85,maxWidth)}
 else if(p.titleTreatment==='outline'){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=p.stroke;ctx.strokeText(line,0,0,maxWidth)}
 else if(p.tracking&& !('letterSpacing'in ctx)){const glyphs=Array.from(line),widths=glyphs.map(g=>ctx.measureText(g).width),total=Math.max(1,widths.reduce((a,b)=>a+b,0)+Math.max(0,glyphs.length-1)*p.tracking),scale=Math.min(1,maxWidth/total),align=ctx.textAlign;ctx.scale(scale,1);ctx.textAlign='left';let x=align==='center'?-total/2:align==='right'?-total:0;glyphs.forEach((g,i)=>{ctx.fillText(g,x,0);x+=widths[i]+p.tracking})}else{if('letterSpacing'in ctx)ctx.letterSpacing=p.tracking+'px';ctx.fillText(line,0,0,maxWidth)}
 ctx.restore();
}
export function buildColorCutout(source,raw){const mask=normalizeMask(raw);if(mask.mode==='none')throw Error('Selecciona un método de máscara.');const c=document.createElement('canvas'),k=Math.min(1,Math.sqrt(1024*1024/(source.width*source.height)));c.width=Math.max(1,Math.floor(source.width*k));c.height=Math.max(1,Math.floor(source.height*k));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,c.width,c.height);const img=ctx.getImageData(0,0,c.width,c.height),out=maskRGBA(img.data,c.width,c.height,mask),coverage=maskCoverage(out);if(coverage<.001||coverage>.999)throw Error('Máscara vacía o completa. Cambia el color o tolerancia.');img.data.set(out);ctx.putImageData(img,0,0);return c}
export function moveLayer(layers,id,delta){const out=[...layers],i=out.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=out.length)return out;[out[i],out[j]]=[out[j],out[i]];return out}
