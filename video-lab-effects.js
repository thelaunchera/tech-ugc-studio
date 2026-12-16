// Deterministic effects and editorial planning. No third-party AI, uploads or external requests.
export const MODES=['natural','premium','energy'];
export const EFFECTS=['punch','flash','freeze','photo','split','glass','kinetic','parallax','ramp','spotlight','mask','cutout','grain','match'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const txt=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
export function normalizeTrack(points){
 if(!Array.isArray(points))return [];
 const map=new Map();for(const p of points.slice(0,32)){if(!p||!Number.isFinite(p.t)||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;const t=+clamp(p.t,0,1).toFixed(4);map.set(t,{t,x:clamp(p.x,0,1),y:clamp(p.y,0,1)})}
 return [...map.values()].sort((a,b)=>a.t-b.t);
}
export function sceneFX(s){
 const fx=[...new Set(Array.isArray(s.effects)?s.effects.filter(x=>EFFECTS.includes(x)):[])].slice(0,8);
 return {effects:fx,styleOverride:['editorial','glass','split','journal','ugc','illustrated','motion'].includes(s.styleOverride)?s.styleOverride:'',start:num(s.start,0,0,300),focusX:num(s.focusX,.5,0,1),focusY:num(s.focusY,.5,0,1),endX:num(s.endX,.5,0,1),endY:num(s.endY,.5,0,1),role:['product','detail','application','result','lifestyle','other'].includes(s.role)?s.role:'other',cutout:!!s.cutout,track:normalizeTrack(s.track)};
}
export function planFX(p){
 return {mode:MODES.includes(p.mode)?p.mode:'premium',skillIds:[...new Set((Array.isArray(p.skillIds)?p.skillIds:[]).filter(x=>typeof x==='string'&&x.length<=80))].slice(0,8),bpm:num(p.bpm,0,0,220),soundFX:p.soundFX===true,captionMode:p.captionMode==='word'?'word':'line',captions:normalizeCues(p.captions)};
}
export function normalizeCues(cues){
 if(!Array.isArray(cues))return [];
 return cues.slice(0,300).filter(c=>c&&Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start&&c.end<=60&&typeof c.text==='string').map(c=>({start:c.start,end:c.end,text:txt(c.text,145)})).filter(c=>c.text).sort((a,b)=>a.start-b.start);
}
export function parseSRT(input){
 if(typeof input!=='string'||input.length>30000)throw Error('SRT demasiado grande.');
 const time=s=>{const m=s.match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);return m?+m[1]*3600 + +m[2]*60 + +m[3] + +m[4]/1000:NaN};
 const cues=[];for(const block of input.trim().split(/\r?\n\s*\r?\n/)){
  const rows=block.split(/\r?\n/),i=rows.findIndex(l=>l.includes('-->'));if(i<0)continue;
  const [a,b]=rows[i].split('-->').map(x=>x.trim().split(/\s+/)[0]);cues.push({start:time(a),end:time(b),text:rows.slice(i+1).join(' ').replace(/<[^>]*>/g,'')});
 }
 return normalizeCues(cues);
}
export function captionAt(plan,scene,t,local){
 const cue=plan.captions?.find(c=>t>=c.start&&t<c.end),text=cue?.text||(!plan.captions?.length?scene.caption:'');if(!text)return {text:'',word:-1};
 const words=text.split(/\s+/),progress=cue?(t-cue.start)/(cue.end-cue.start):local/scene.seconds;
 return {text,word:plan.captionMode==='word'?clamp(Math.floor(progress*words.length),0,words.length-1):-1};
}
const PRESETS={natural:[['punch'],['match'],['photo'],['spotlight']],premium:[['parallax','kinetic'],['photo','glass'],['split','match'],['freeze','spotlight'],['cutout','kinetic']],energy:[['flash','punch','kinetic'],['photo','ramp'],['split','match'],['freeze','glass'],['spotlight','parallax'],['photo','punch']]};
const roleOrder=['product','detail','application','result','lifestyle','other'];
export function classifyName(name){const n=String(name).toLowerCase();if(/result|after|finish|resultado|shine/.test(n))return 'result';if(/apply|application|wash|shower|aplica|ducha/.test(n))return 'application';if(/macro|detail|texture|detalle|textura/.test(n))return 'detail';if(/product|bottle|jar|pack|producto|envase/.test(n))return 'product';return 'other'}
export function scorePixels(pixels){
 let sum=0,edges=0,clipped=0,n=0,prev=0;
 for(let i=0;i<pixels.length;i+=4){const y=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];sum+=y;if(n)edges+=Math.abs(y-prev);if(y<12||y>243)clipped++;prev=y;n++}
 return n?clamp(.55*clamp(edges/n/32,0,1)+.3*(1-Math.abs(sum/n-128)/128)+.15*(1-clipped/n),0,1):0;
}
export function snapDurations(scenes,bpm){
 if(!(bpm>=60&&bpm<=220)||scenes.length<2)return scenes;
 const beat=60/bpm,total=scenes.reduce((a,s)=>a+s.seconds,0);let original=0,actual=0;
 const next=scenes.map((s,i)=>{original+=s.seconds;const end=i===scenes.length-1?total:clamp(Math.round(original/beat)*beat,actual+.5,total-(scenes.length-i-1)*.5);const seconds=+(end-actual).toFixed(3);actual=end;return {...s,seconds}});
 return next.every(s=>s.seconds>=.5&&s.seconds<=15)?next:scenes;
}
export function detectBPM(buffer){
 if(!buffer||buffer.duration<4)return 0;
 const x=buffer.getChannelData(0),rate=buffer.sampleRate,hop=Math.max(1,Math.floor(rate*.02)),count=Math.min(Math.floor(x.length/hop),3000),flux=[];let last=0;
 for(let i=0;i<count;i++){let e=0;for(let j=i*hop;j<(i+1)*hop;j+=4)e+=x[j]*x[j];e=Math.sqrt(e/(hop/4));flux.push(Math.max(0,e-last));last=e}
 let best=0,bpm=0;for(let b=60;b<=180;b++){const lag=Math.round(60/b/.02);let v=0,n=0;for(let i=lag;i<flux.length;i++){v+=flux[i]*flux[i-lag];n++}v/=Math.max(1,n);if(v>best){best=v;bpm=b}}
 return best>1e-6?bpm:0;
}
export function directorPlan({title,mode='premium',skillIds=[],assets=[],bpm=0,duration=15}){
 mode=MODES.includes(mode)?mode:'premium';duration=clamp(Number(duration)||15,5,60);
 if(!assets.length)throw Error('Selecciona al menos una foto o video.');
 const count=Math.min(20,Math.max(3,Math.round(duration/(mode==='energy'?1.25:mode==='natural'?3:2)))),pool=assets.slice(0,24);
 const ranked=pool.map((a,i)=>({...a,index:i,role:roleOrder.includes(a.role)?a.role:classifyName(a.name),quality:Number(a.quality)||0})).sort((a,b)=>roleOrder.indexOf(a.role)-roleOrder.indexOf(b.role)||b.quality-a.quality||a.index-b.index);
 const used=new Set(),order=[];for(const role of roleOrder){const first=ranked.find(a=>a.role===role&&!used.has(a.index));if(first){order.push(first);used.add(first.index)}}for(const a of ranked)if(!used.has(a.index)){order.push(a);used.add(a.index)}
 const styles=skillIds.map(id=>({'reels-glass-edit':'glass','reels-split-card':'split','reels-split-journal':'journal','reels-ugc-girl':'ugc','reels-animate-edit':'illustrated','reels-motion-studio':'motion','reels-remotion':'motion','reels-hyperframes':'motion'}[id])).filter(Boolean);
 const presets=PRESETS[mode];let remaining=duration;const picks=[];
 const scenes=Array.from({length:count},(_,i)=>{let a=order[i%order.length];if(i===count-1)a=order.find(x=>x.role==='product')||order.find(x=>x.role==='result')||order[0];picks.push(a.index);
  const seconds=i===count-1?remaining:+(duration/count).toFixed(3);remaining-=seconds;
  const label=i===0?title:i===count-1?title:'';
  return {seconds,title:label,caption:'',direction:'Review selected '+a.role+' footage; no product claims inferred.',motion:mode==='natural'?'still':i%2?'pan':'zoom',mediaName:a.name||'',start:num(a.start,0,0,300),role:a.role,effects:presets[i%presets.length],styleOverride:styles.length?styles[i%styles.length]:i%3===1?'journal':mode==='natural'?'ugc':'motion',focusX:.5,focusY:.5,endX:.5,endY:.5};
 });
 return {plan:{title,skillId:skillIds[0]||'',skillIds,mode,bpm,soundFX:mode==='energy',captionMode:'word',style:'motion',background:'#191919',foreground:'#faf8f3',accent:'#adc4b6',scenes:snapDurations(scenes,bpm)},picks};
}
export function focusAt(scene,progress){
 const t=clamp(progress,0,1),points=[{t:0,x:scene.focusX,y:scene.focusY},...normalizeTrack(scene.track).filter(p=>p.t>0&&p.t<1),{t:1,x:scene.endX,y:scene.endY}];
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(t<=b.t){const p=(t-a.t)/(b.t-a.t);return {x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p}}}
 return {x:scene.endX,y:scene.endY};
}
export function trackSequence(frames,w,h,x,y){
 if(!Array.isArray(frames)||frames.length<2||frames.length>32)return null;
 const path=[{t:0,x,y}];let prior=frames[0];
 for(let i=1;i<frames.length;i++){const match=trackPatch(prior,frames[i],w,h,x,y);if(!match)return null;x=match.x;y=match.y;path.push({t:i/(frames.length-1),x,y});prior=frames[i]}
 return path;
}
export function playbackRate(scene,progress){return scene.effects?.includes('ramp')?(.65+1.1*Math.sin(Math.PI*clamp(progress,0,1))):1}
export function frameMotion(scene,progress,local){
 const fx=scene.effects||[],focus=focusAt(scene,progress),punch=fx.includes('punch')?.10*Math.exp(-local*6):0;
 return {focus,zoom:1+(scene.motion==='zoom'?progress*.1:0)+punch+(fx.includes('parallax')?.08*progress:0),freeze:fx.includes('freeze')&&progress>.65,rate:playbackRate(scene,progress)};
}
export function drawFinish(ctx,{w,h,scene,plan,progress,local,focus,asset,paintAsset}){
 const fx=scene.effects||[];
 if(fx.includes('spotlight')){const g=ctx.createRadialGradient(w*focus.x,h*focus.y,w*.12,w*focus.x,h*focus.y,w*.8);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.47)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
 if(fx.includes('photo')){ctx.strokeStyle=plan.foreground;ctx.lineWidth=13;ctx.strokeRect(23,38,w-46,h-76);ctx.fillStyle=plan.foreground;ctx.fillRect(24,h-103,w-48,65)}
 if(fx.includes('match')&&local<.16){ctx.fillStyle=plan.accent;ctx.globalAlpha=.30*(1-local/.16);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1}
 if(fx.includes('flash')&&local<.10){ctx.fillStyle='#ffffff';ctx.globalAlpha=.28*(1-local/.10);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1}
 if(fx.includes('grain')){ctx.fillStyle='rgba(255,255,255,.09)';for(let i=0;i<90;i++){const x=(i*197+Math.floor(progress*20)*37)%w,y=(i*307+19)%h;ctx.fillRect(x,y,1.5,1.5)}}
 // Only a manually positioned foreground ellipse, NOT automated person segmentation.
 if(fx.includes('mask')&&asset){ctx.save();ctx.beginPath();ctx.ellipse(w*focus.x,h*focus.y,w*.17,h*.16,0,0,Math.PI*2);ctx.clip();paintAsset();ctx.restore()}
}
export function mixSoundEffects(ctx,buffer,scenes){
 const rate=buffer?.sampleRate||44100,seconds=scenes.reduce((a,s)=>a+s.seconds,0),channels=Math.min(2,buffer?.numberOfChannels||1),output=ctx.createBuffer(channels,Math.ceil(seconds*rate),rate);
 for(let c=0;c<channels;c++){const y=output.getChannelData(c);if(buffer){const src=buffer.getChannelData(c);for(let i=0;i<Math.min(y.length,src.length);i++)y[i]=src[i]*.8}let time=0;for(const [i,s] of scenes.entries()){if(i&&s.effects?.some(x=>['flash','photo','punch','match'].includes(x))){const offset=Math.round(time*rate),len=Math.round(rate*.09);for(let n=0;n<len&&offset+n<y.length;n++){const k=n/len;const v=.045*Math.sin(2*Math.PI*(500*n/rate+700*k*k))*Math.sin(Math.PI*k);y[offset+n]=clamp(y[offset+n]+v,-1,1)}}time+=s.seconds}}
 return output;
}

// Estimate a new focal position from a user-selected texture patch; no object recognition.
export function trackPatch(before,after,w,h,x,y){
 if(before.length!==w*h*4||after.length!==before.length||w<24||h<24)return null;
 const radius=5,px=clamp(Math.round(x*(w-1)),radius,w-1-radius),py=clamp(Math.round(y*(h-1)),radius,h-1-radius);
 const gray=(a,i)=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2],patch=[];let mean=0;
 for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){const v=gray(before,((py+dy)*w+px+dx)*4);patch.push(v);mean+=v}
 mean/=patch.length;let variance=0;for(const v of patch)variance+=(v-mean)**2;if(variance/patch.length<18)return null;
 let best=-1,second=-1,bx=px,by=py;
 for(let yy=radius;yy<h-radius;yy+=2)for(let xx=radius;xx<w-radius;xx+=2){let k=0,m=0;const p=[];for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){const v=gray(after,((yy+dy)*w+xx+dx)*4);p.push(v);m+=v}m/=p.length;let cov=0,var2=0;for(const v of p){cov+=(v-m)*(patch[k++]-mean);var2+=(v-m)**2}const score=cov/Math.sqrt(variance*var2||1);if(score>best){second=best;best=score;bx=xx;by=yy}else if(score>second)second=score}
 return best>=.7&&best-second>.006?{x:bx/(w-1),y:by/(h-1),confidence:best}:null;
}
