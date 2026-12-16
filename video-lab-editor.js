import {splitOverlays} from './video-lab-overlays.js';
import {normalizeAudioTrack,trackSampler} from './video-lab-audio.js';
// Local editing primitives. No external assets or inference.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const number=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
export const FORMATS={'9:16':[9,16],'4:5':[4,5],'1:1':[1,1],'16:9':[16,9]};
export function exportSize(format,quality=720){
 const [a,b]=Object.hasOwn(FORMATS,format)?FORMATS[format]:FORMATS['9:16'],short=quality===1080?1080:720;
 return {width:Math.round(short*a/Math.min(a,b)/2)*2,height:Math.round(short*b/Math.min(a,b)/2)*2};
}
export function normalizeEdit(raw={}){
 const k=v=>({t:number(v?.t,0,0,1),x:number(v?.x,0,-1,1),y:number(v?.y,0,-1,1),scale:number(v?.scale,1,.25,3),rotation:number(v?.rotation,0,-180,180),opacity:number(v?.opacity,1,0,1)});
 const map=new Map();for(const v of Array.isArray(raw?.keyframes)?raw.keyframes.slice(0,24):[]){if(!v||!Number.isFinite(v.t))continue;const p=k(v);map.set(p.t,p)}
 return {keyframes:[...map.values()].sort((a,b)=>a.t-b.t),layers:(Array.isArray(raw?.layers)?raw.layers.slice(0,6):[]).filter(v=>v&&['text','shape'].includes(v.kind)).map(v=>({kind:v.kind,text:text(v.text,90),x:number(v.x,.5,0,1),y:number(v.y,.2,0,1),size:number(v.size,.06,.015,.18),width:number(v.width,.5,.05,1),color:hex(v.color,'#ffffff'),opacity:number(v.opacity,1,0,1),start:number(v.start,0,0,1),end:number(v.end,1,0,1),position:v.position==='behind'?'behind':'front',rotation:number(v.rotation,0,-180,180)})).filter(v=>v.end>v.start&&(v.kind!=='text'||v.text))};
}
export function transformAt(edit,t){
 const points=edit?.keyframes||[],identity={x:0,y:0,scale:1,rotation:0,opacity:1};if(!points.length)return identity;
 if(t<=points[0].t)return points[0];if(t>=points.at(-1).t)return points.at(-1);
 const i=points.findIndex(p=>p.t>=t),a=points[i-1],b=points[i],f=(t-a.t)/(b.t-a.t);
 return Object.fromEntries(Object.keys(identity).map(key=>[key,a[key]+(b[key]-a[key])*f]));
}
export function normalizeAudio(raw={}){
 return {voice:number(raw?.voice,1,0,2),music:number(raw?.music,.22,0,1),fx:number(raw?.fx,1,0,2),gate:raw?.gate===true,duck:raw?.duck!==false,fade:number(raw?.fade,.15,0,2),voiceTrack:normalizeAudioTrack(raw?.voiceTrack),musicTrack:normalizeAudioTrack(raw?.musicTrack)};
}
export function editTimeline(scenes,files,index,action,at){
 if(!Number.isInteger(index)||index<0||index>=scenes.length)throw Error('Selecciona una escena.');
 const s=scenes[index],next=[...scenes],media=[...files];while(media.length<next.length)media.push(null);
 if(action==='up'||action==='down'){const j=index+(action==='up'?-1:1);if(j<0||j>=next.length)return {scenes:next,files:media,index};[next[index],next[j]]=[next[j],next[index]];[media[index],media[j]]=[media[j],media[index]];return {scenes:next,files:media,index:j}}
 if(next.length>=24)throw Error('Máximo 24 escenas.');
 if(action==='duplicate'){if(next.reduce((a,v)=>a+v.seconds,0)+s.seconds>60.00001)throw Error('Máximo 60 segundos.');next.splice(index+1,0,{...s});media.splice(index+1,0,media[index]);return {scenes:next,files:media,index:index+1}}
 if(action!=='split'||!Number.isFinite(at)||at<.5||s.seconds-at<.5)throw Error('Divide dejando al menos 0.5 s a cada lado.');
 if(s.effects?.some(x=>x==='ramp'||x==='freeze'))throw Error('Desactiva ramp/freeze antes de dividir.');
 if(s.start+at>300)throw Error('El segundo recorte supera el inicio permitido.');
 // Preserve keyframe values and relative layer intervals on both trimmed pieces.
 const edit=normalizeEdit(s.edit),cut=at/s.seconds;
 const piece=(lo,hi)=>{const points=edit.keyframes.length?[{...transformAt(edit,lo),t:lo},...edit.keyframes.filter(p=>p.t>lo&&p.t<hi),{...transformAt(edit,hi),t:hi}].map(p=>({...p,t:(p.t-lo)/(hi-lo)})):[];return normalizeEdit({keyframes:points,layers:edit.layers.filter(l=>l.end>lo&&l.start<hi).map(l=>({...l,start:(Math.max(lo,l.start)-lo)/(hi-lo),end:(Math.min(hi,l.end)-lo)/(hi-lo)}))})};
 next.splice(index,1,{...s,seconds:at,track:[],edit:piece(0,cut),overlays:splitOverlays(s.overlays,s.seconds,0,cut)},{...s,seconds:s.seconds-at,start:(s.start||0)+at,track:[],edit:piece(cut,1),overlays:splitOverlays(s.overlays,s.seconds,cut,1)});media.splice(index+1,0,media[index]);return {scenes:next,files:media,index:index+1};
}
export function drawLayers(ctx,edit,t,w,h,position='front'){
 for(const l of edit?.layers||[]){if(l.position!==position||t<l.start||t>=l.end)continue;
 ctx.save();ctx.globalAlpha=l.opacity;ctx.translate(l.x*w,l.y*h);ctx.rotate(l.rotation*Math.PI/180);ctx.fillStyle=l.color;
 if(l.kind==='shape')ctx.fillRect(-l.width*w/2,-l.size*w/2,l.width*w,l.size*w);
 else{ctx.font='700 '+Math.round(l.size*w)+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(l.text,0,0,l.width*w)}ctx.restore();
 }
}
export function mixTracks(ctx,voice,music,fx,duration,settings){
 const cfg=normalizeAudio(settings),rate=ctx.sampleRate||44100,n=Math.ceil(duration*rate),channels=Math.min(2,Math.max(voice?.numberOfChannels||1,music?.numberOfChannels||1)),out=ctx.createBuffer(channels,n,rate);
 const sampler=(buffer,c)=>{if(!buffer)return ()=>0;const data=buffer.getChannelData(Math.min(c,buffer.numberOfChannels-1)),ratio=buffer.sampleRate/rate;return i=>{const p=i*ratio,j=Math.floor(p);return j<data.length?data[j]+((data[j+1]||0)-data[j])*(p-j):0}};
 const samples=[];for(let c=0;c<channels;c++)samples.push([trackSampler(voice,c,rate,cfg.voiceTrack),trackSampler(music,c,rate,cfg.musicTrack),sampler(fx,c)]);
 const outputs=Array.from({length:channels},(_,c)=>out.getChannelData(c));let envelope=0;for(let i=0;i<n;i++){const voiceL=samples[0][0](i),voiceR=channels===2?samples[1][0](i):voiceL,v=Math.max(Math.abs(voiceL),Math.abs(voiceR));envelope+=(v-envelope)*(v>envelope?.02:.001);const gate=cfg.gate?clamp((envelope-.004)/.015,0,1):1,duck=cfg.duck?1-.72*clamp(envelope/.055,0,1):1,fade=cfg.fade?clamp(Math.min(i/rate,(n-1-i)/rate)/cfg.fade,0,1):1;
 for(let c=0;c<channels;c++){const [a,b,f]=samples[c];outputs[c][i]=clamp(((c===0?voiceL:voiceR)*cfg.voice*gate+b(i)*cfg.music*duck+f(i)*cfg.fx)*fade,-1,1)}}
 return out;
}
