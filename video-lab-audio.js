// Local audio timeline and caption styling. No transcription service or uploads.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const n=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
export function normalizeAudioTrack(v={}){
 const keys=new Map();for(const k of (Array.isArray(v?.keys)?v.keys:[]).slice(0,24)){if(!Number.isFinite(k?.time)||!Number.isFinite(k?.gain))continue;keys.set(+n(k.time,0,0,60).toFixed(3),n(k.gain,1,0,2))}
 return {trim:n(v?.trim,0,0,300),length:n(v?.length,0,0,60),delay:n(v?.delay,0,0,60),keys:[...keys].sort((a,b)=>a[0]-b[0]).map(([time,gain])=>({time,gain})),eq:['flat','clarity','warmth'].includes(v?.eq)?v.eq:'flat'};
}
export function gainAt(keys,t){
 if(!keys.length)return 1;if(t<=keys[0].time)return keys[0].gain;if(t>=keys.at(-1).time)return keys.at(-1).gain;
 const i=keys.findIndex(k=>k.time>=t),a=keys[i-1],b=keys[i];return a.gain+(b.gain-a.gain)*(t-a.time)/(b.time-a.time)
}
export function sourceTime(track,t){
 const elapsed=t-track.delay;if(elapsed<0||track.length>0&&elapsed>=track.length)return null;return track.trim+elapsed;
}
export function trackSampler(buffer,channel,rate,raw={}){
 if(!buffer)return ()=>0;const track=normalizeAudioTrack(raw),data=buffer.getChannelData(Math.min(channel,buffer.numberOfChannels-1));
 // One-pole high/low shelf approximations, applied sequentially during export.
 const alpha=1-Math.exp(-2*Math.PI*(track.eq==='clarity'?220:700)/rate);let low=0;
 return i=>{const t=i/rate,src=sourceTime(track,t);if(src===null)return 0;const p=src*buffer.sampleRate,j=Math.floor(p);if(j>=data.length)return 0;let sample=data[j]+((data[j+1]||0)-data[j])*(p-j);if(track.eq!=='flat'){low+=alpha*(sample-low);sample=track.eq==='clarity'?1.2*(sample-low)+.55*low:1.12*low+.75*(sample-low)}return sample*gainAt(track.keys,t)}
}
export function wavePeaks(buffer,trackRaw={},duration=60,bins=160){
 const track=normalizeAudioTrack(trackRaw),data=buffer.getChannelData(0),rate=buffer.sampleRate,count=Math.round(clamp(bins,16,320)),out=[];
 for(let i=0;i<count;i++){const t0=i*duration/count,t1=(i+1)*duration/count,start=Math.max(t0,track.delay),end=Math.min(t1,track.length?track.delay+track.length:Infinity);let peak=0;if(end>start){const a=Math.min(data.length,Math.floor((track.trim+start-track.delay)*rate)),b=Math.min(data.length,Math.ceil((track.trim+end-track.delay)*rate));for(let j=a;j<b;j+=Math.max(1,Math.floor((b-a)/160)))peak=Math.max(peak,Math.abs(data[j]));}out.push(peak*gainAt(track.keys,(t0+t1)/2))}
 return out;
}
export function trimmedVoice(ctx,buffer,trackRaw,duration){
 const track=normalizeAudioTrack(trackRaw),rate=buffer.sampleRate,frames=Math.max(1,Math.ceil(duration*rate)),out=ctx.createBuffer(1,frames,rate),dst=out.getChannelData(0),src=buffer.getChannelData(0),from=Math.round(track.trim*rate),delay=Math.round(track.delay*rate),count=Math.max(0,Math.min(src.length-from,frames-delay,track.length?Math.round(track.length*rate):frames));if(count>0)dst.set(src.subarray(from,from+count),delay);return out
}
export function normalizeCaptionLook(v={}){
 return {custom:v?.custom===true,color:hex(v?.color,'#ffffff'),highlight:hex(v?.highlight,'#f2d85b'),background:hex(v?.background,'#191919'),opacity:n(v?.opacity,.75,0,1),size:n(v?.size,.042,.025,.075),y:n(v?.y,.82,.12,.92),weight:v?.weight===400?400:700,animation:['none','pop','underline'].includes(v?.animation)?v.animation:'pop'};
}
export function captionParts(cap){
 const tokens=String(cap.text||'').split(/\s+/).filter(Boolean);if(cap.word<0)return [{text:tokens.join(' '),active:false}];return tokens.slice(Math.max(0,cap.word-2),cap.word+1).map((text,i,a)=>({text,active:i===a.length-1}))
}
export function drawStyledCaption(ctx,cap,look,w,h,font='system-ui, sans-serif'){
 const parts=captionParts(cap);if(!parts.length)return;ctx.save();const size=Math.min(w*look.size,h*.08);ctx.font=look.weight+' '+size+'px '+font;ctx.textBaseline='middle';const gap=size*.26,widths=parts.map(p=>ctx.measureText(p.text).width),sum=widths.reduce((a,b)=>a+b,0)+gap*(parts.length-1),scale=Math.min(1,w*.86/Math.max(1,sum)),y=h*look.y;
 ctx.translate(w/2,y);ctx.scale(scale,scale);ctx.fillStyle=look.background;ctx.globalAlpha=look.opacity;ctx.fillRect(-sum/2-size*.4,-size*.8,sum+size*.8,size*1.6);ctx.globalAlpha=1;let x=-sum/2;for(let i=0;i<parts.length;i++){const p=parts[i];ctx.fillStyle=p.active?look.highlight:look.color;ctx.save();if(p.active&&look.animation==='pop'){ctx.translate(x+widths[i]/2,0);ctx.scale(1.07,1.07);ctx.translate(-x-widths[i]/2,0)}ctx.fillText(p.text,x,0);ctx.restore();if(p.active&&look.animation==='underline')ctx.fillRect(x,size*.53,widths[i],Math.max(2,size*.075));x+=widths[i]+gap}ctx.restore()
}
