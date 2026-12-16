import {listSkills} from './video-skills.js?v=4';
import {MODES,EFFECTS,sceneFX,planFX,parseSRT,captionAt,scorePixels,classifyName,detectBPM,directorPlan,snapDurations,frameMotion,drawFinish,mixSoundEffects,trackSequence} from './video-lab-effects.js?v=2';

import {normalizeMask,colorAt,foregroundFor,lastCoverage} from './video-lab-masks.js?v=1';

import {speechRegions,alignScript,toSRT,alignCuts} from './video-lab-voiceover.js?v=1';
import {openSmartCutout} from './video-lab-smart-cutout.js?v=1';
import {FORMATS,exportSize,normalizeEdit,transformAt,normalizeAudio,editTimeline,drawLayers,mixTracks} from './video-lab-editor.js?v=1';

export const STYLES=['editorial','glass','split','journal','ugc','illustrated','motion'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const color=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:fallback;
export function styleFor(id=''){
 const map={'reels-glass-edit':'glass','reels-split-card':'split','reels-split-journal':'journal','reels-ugc-girl':'ugc','reels-animate-edit':'illustrated','reels-motion-studio':'motion','reels-remotion':'motion','reels-hyperframes':'motion','reels-facecammaxxing':'glass','reels-animation-styles':'illustrated','tech-app':'split','beauty':'ugc','cinematic-lifestyle':'journal'};
 return map[id]||'editorial';
}
export function normalizePlan(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.scenes)||raw.scenes.length<1||raw.scenes.length>24)throw Error('El plan necesita entre 1 y 24 escenas.');
 const scenes=raw.scenes.map((s,i)=>{
  if(!s||typeof s!=='object'||!Number.isFinite(Number(s.seconds))||Number(s.seconds)<.5||Number(s.seconds)>15)throw Error('Duración por escena: 0.5–15 segundos.');
  return {id:'scene-'+(i+1),seconds:Number(s.seconds),title:clean(s.title,95),caption:clean(s.caption,145),direction:clean(s.direction,250),motion:['zoom','pan','still'].includes(s.motion)?s.motion:'zoom',mediaName:clean(s.mediaName,160),...sceneFX(s),mask:normalizeMask(s.mask),edit:normalizeEdit(s.edit)};
 });
 const duration=+(scenes.reduce((a,s)=>a+s.seconds,0)).toFixed(5);
 if(duration>60.00001)throw Error('Duración máxima: 60 segundos.');
 return {version:2,...planFX(raw),format:FORMATS[raw.format]?raw.format:'9:16',musicName:clean(raw.musicName,160),audioMix:normalizeAudio(raw.audioMix),title:clean(raw.title,120)||'Untitled Reel',skillId:clean(raw.skillId,80),style:STYLES.includes(raw.style)?raw.style:'editorial',background:color(raw.background,'#171717'),accent:color(raw.accent,'#f2d85b'),foreground:color(raw.foreground,'#ffffff'),audioName:clean(raw.audioName,160),scenes,duration};
}
export function makePlan(skill,brief){
 const title=clean(brief,120)||'New Reel';
 const shots=Array.isArray(skill.shots)&&skill.shots.length?skill.shots.slice(0,8):['Opening','Details','Demonstration','Close'];
 const titles=['The details','See it in action','A closer look','One more detail','The result','Take a closer look'];
 const scenes=shots.map((shot,i)=>({seconds:i===0||i===shots.length-1?3:4,title:i===0?title:i===shots.length-1?'Discover more':titles[(i-1)%titles.length],caption:'',direction:shot,motion:i===shots.length-1?'still':i%2?'pan':'zoom'}));
 return normalizePlan({title,skillId:skill.id,style:styleFor(skill.id),scenes});
}
export function frameAt(plan,t){
 const end=plan.duration,position=clamp(Number(t)||0,0,Math.max(0,end-.001));let start=0;
 for(let i=0;i<plan.scenes.length;i++){const s=plan.scenes[i];if(position<start+s.seconds||i===plan.scenes.length-1)return {index:i,scene:s,local:position-start,progress:clamp((position-start)/s.seconds,0,1)};start+=s.seconds}
}
export function chooseMime(Recorder=globalThis.MediaRecorder){
 if(!Recorder||typeof Recorder.isTypeSupported!=='function')return '';
 return ['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>Recorder.isTypeSupported(x))||'';
}
export const extensionFor=mime=>/^video\/mp4(?:;|$)/i.test(mime||'')?'mp4':/^video\/webm(?:;|$)/i.test(mime||'')?'webm':'';
function cover(ctx,media,x,y,w,h,zoom=1,pan=0,focus={x:.5,y:.5}){
 const mw=media.videoWidth||media.naturalWidth||media.width,mh=media.videoHeight||media.naturalHeight||media.height;if(!mw||!mh)return;
 const scale=Math.max(w/mw,h/mh)*zoom,dw=mw*scale,dh=mh*scale;
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(media,x+(w-dw)*clamp(focus.x-pan,0,1),y+(h-dh)*clamp(focus.y,0,1),dw,dh);ctx.restore();
}
function lines(ctx,text,maxWidth,maxLines=3){
 const out=[];let line='';for(const word of text.split(/\s+/)){let part=word;while(part&&ctx.measureText(part).width>maxWidth){let n=part.length;while(n>1&&ctx.measureText(part.slice(0,n)).width>maxWidth)n--;if(line){out.push(line);line=''}out.push(part.slice(0,n));part=part.slice(n)}if(!part)continue;const next=line?line+' '+part:part;if(ctx.measureText(next).width>maxWidth&&line){out.push(line);line=part}else line=next}
 if(line)out.push(line);if(out.length>maxLines){out.length=maxLines;out[maxLines-1]=out[maxLines-1].slice(0,-1)+'…'}return out;
}
function words(ctx,text,x,y,w,size,weight,fill,maxLines=3){
 ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.fillStyle=fill;ctx.textBaseline='top';for(const [i,line] of lines(ctx,text,w,maxLines).entries())ctx.fillText(line,x,y+i*size*1.13,w);
}
export function drawFrame(canvas,plan,t,media){
 const ctx=canvas.getContext('2d'),u=canvas.width/720;
 const {scene,index,progress,local}=frameAt(plan,t),asset=media[index],fx=scene.effects||[],motion=frameMotion(scene,progress,local),eased=1-Math.pow(1-clamp(local/.38,0,1),3),pan=scene.motion==='pan'?(progress-.5)*.45:0;
 ctx.save();ctx.scale(u,u);const w=720,h=canvas.height/u,style=scene.styleOverride||plan.style,split=style==='split'||style==='journal'||fx.includes('split'),glass=style==='glass'||fx.includes('glass');
 ctx.fillStyle=plan.background;ctx.fillRect(0,0,w,h);
 const mask=normalizeMask(scene.mask),foreground=asset&&mask.mode!=='none'?foregroundFor(asset,mask):null;
 const inset=style==='journal'&&!foreground?26:0;
 const transform=transformAt(scene.edit,progress);
 const transformMedia=fn=>{ctx.save();ctx.globalAlpha=transform.opacity;ctx.translate(w/2+transform.x*w,h/2+transform.y*h);ctx.rotate(transform.rotation*Math.PI/180);ctx.scale(transform.scale,transform.scale);ctx.translate(-w/2,-h/2);fn();ctx.restore()};
 const paintAsset=()=>{if(asset)cover(ctx,asset,inset,inset,w-inset*2,split?h*.64:h-inset*2,motion.zoom,pan,motion.focus)};
 transformMedia(()=>{
 if(asset){
  if(foreground&&mask.placement==='cutout'){
   const sw=foreground.width,sh=foreground.height,scale=Math.min(w*.88/sw,h*.68/sh)*(1+progress*.04);ctx.drawImage(foreground,(w-sw*scale)/2,h*.06,sw*scale,sh*scale);
  }else if(foreground&&mask.placement==='behind'){paintAsset()}
  else if(fx.includes('cutout')&&scene.cutout&&asset.tagName!=='VIDEO'){
   // Owner-supplied transparent PNG; no background-removal inference.
   const sw=asset.naturalWidth||asset.width,sh=asset.naturalHeight||asset.height,scale=Math.min(w*.8/sw,h*.58/sh)*(1+progress*.04);ctx.drawImage(asset,(w-sw*scale)/2,h*.12,sw*scale,sh*scale);
  }else if(fx.includes('split')&&media[index>0?index-1:index+1]){
   cover(ctx,asset,24,24,w-48,h*.40,motion.zoom,pan,motion.focus);cover(ctx,media[index>0?index-1:index+1],24,h*.40+38,w-48,h*.23,1,0);
  }else paintAsset();
 }
 });
 if(!asset){const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,plan.background);g.addColorStop(1,plan.accent);ctx.globalAlpha=.25;ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1}
 if(!split){const g=ctx.createLinearGradient(0,h*.43,0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.80)');ctx.fillStyle=g;ctx.fillRect(0,h*.43,w,h*.57)}
 drawLayers(ctx,scene.edit,progress,w,h,'behind');
 const x=48,y=(foreground&&mask.placement==='behind'?h*.28:split?h*.64:h*.56)+(1-eased)*Math.min(24,h*.018);
 ctx.globalAlpha=eased;
 if(glass&&scene.title){ctx.fillStyle='rgba(20,20,20,.70)';ctx.fillRect(26,y-22,w-52,200);ctx.strokeStyle='rgba(255,255,255,.50)';ctx.strokeRect(26,y-22,w-52,200)}
 if(scene.title){
  if(style==='journal'||style==='illustrated'){ctx.strokeStyle=plan.accent;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y-17);ctx.quadraticCurveTo(135,y-24,240,y-15);ctx.stroke()}
  else {ctx.fillStyle=plan.accent;ctx.fillRect(x,y-24,90*eased,4)}
  ctx.save();if(fx.includes('kinetic')){ctx.beginPath();ctx.rect(x,y,(w-96)*eased,190);ctx.clip()}words(ctx,scene.title,x,y,w-96,Math.min(style==='journal'?49:54,h*.065),'750',plan.foreground,h<600?2:3);ctx.restore();
 }
 ctx.globalAlpha=1;
 if(foreground&&mask.placement==='behind')transformMedia(()=>cover(ctx,foreground,inset,inset,w-inset*2,split?h*.64:h-inset*2,motion.zoom,pan,motion.focus));
 drawFinish(ctx,{w,h,scene:foreground?{...scene,effects:fx.filter(v=>v!=='mask')}:scene,plan,progress,local,focus:motion.focus,asset,paintAsset:()=>transformMedia(paintAsset)});
 drawLayers(ctx,scene.edit,progress,w,h,'front');
 const cap=captionAt(plan,scene,t,local);
 if(cap.text){const tokens=cap.text.split(/\s+/);const visible=cap.word>=0?tokens.slice(Math.max(0,cap.word-2),cap.word+1).join(' '):cap.text;ctx.fillStyle='rgba(0,0,0,.72)';const band=Math.min(82,h*.16),bottom=Math.min(218,h*.25);ctx.fillRect(40,h-bottom,w-80,band);words(ctx,visible,52,h-bottom+band*.12,w-104,Math.min(25,band*.32),'600',cap.word>=0?plan.accent:'#ffffff',2)}
 ctx.restore();
}
function waitMedia(node,event,signal){
 return new Promise((resolve,reject)=>{if(signal?.aborted){reject(Error('Cancelado'));return}let timer;const done=err=>{clearTimeout(timer);node.removeEventListener(event,ok);node.removeEventListener('error',fail);signal?.removeEventListener('abort',abort);err?reject(err):resolve()};const ok=()=>done(),fail=()=>done(Error('No se pudo leer el archivo.')),abort=()=>done(Error('Cancelado'));node.addEventListener(event,ok,{once:true});node.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>done(Error('El archivo no respondió.')),12000)});
}
async function seekVisual(node,time,signal){if(node.tagName!=='VIDEO')return;if(signal?.aborted)throw Error('Cancelado');const t=Math.max(0,Math.min(time,Math.max(0,(node.duration||0)-.15)));if(Math.abs(node.currentTime-t)<.035)return;const done=waitMedia(node,'seeked',signal);node.currentTime=t;await done}
async function loadVisual(file,signal){
 if(!file)return null;const url=URL.createObjectURL(file),isVideo=file.type.startsWith('video/')||/\.(mp4|mov|webm|m4v)$/i.test(file.name||'');
 const node=isVideo?document.createElement('video'):new Image();
 if(isVideo){node.muted=true;node.playsInline=true;node.preload='auto'}
 try{const ready=waitMedia(node,isVideo?'loadeddata':'load',signal);node.src=url;await ready;return {node,dispose:()=>{if(isVideo){node.pause();node.removeAttribute('src');node.load()}URL.revokeObjectURL(url)}}}
 catch(e){URL.revokeObjectURL(url);throw e}
}
export async function renderVideo({canvas,plan,files,audioBuffer=null,audioContext=null,signal,onProgress=()=>{}}){
 const mime=chooseMime();if(!mime||typeof canvas.captureStream!=='function')throw Error('Este navegador no admite exportación de video. Conserva el plan JSON.');
 if(!Array.isArray(files)||files.length!==plan.scenes.length)throw Error('Asignación de archivos incompleta.');
 const loaded=[];let stream,recorder,source,destination,raf=0,visibility,outputPromise,stopTimer;
 try{
  for(const file of files){if(signal?.aborted)throw Error('Cancelado');loaded.push(await loadVisual(file,signal))}
  const media=loaded.map(v=>v?.node||null);if(signal?.aborted)throw Error('Cancelado');
  drawFrame(canvas,plan,0,media);stream=canvas.captureStream(30);
  if(!stream.getVideoTracks().length)throw Error('No hay pista de video disponible.');
  if(audioBuffer){if(!audioContext||audioContext.state!=='running')throw Error('No se pudo activar la pista de audio.');destination=audioContext.createMediaStreamDestination();source=audioContext.createBufferSource();source.buffer=audioBuffer;source.connect(destination);for(const track of destination.stream.getAudioTracks())stream.addTrack(track)}
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:canvas.width>=1080?4500000:1800000});
  const chunks=[];outputPromise=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};recorder.onerror=()=>reject(Error('El navegador no pudo codificar el video.'));recorder.onstop=()=>{const type=recorder.mimeType||chunks[0]?.type||mime;const blob=new Blob(chunks,{type});if(!blob.size||!extensionFor(type))reject(Error('El archivo exportado está vacío o tiene un formato desconocido.'));else resolve(blob)}});
  // Attach rejection handler immediately, even if a frame error occurs before awaiting.
  outputPromise.catch(()=>{});
  await new Promise((resolve,reject)=>{
   let start=null,current=-1,closed=false;const finish=err=>{if(closed)return;closed=true;cancelAnimationFrame(raf);signal?.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',visibility);for(const m of media)if(m?.tagName==='VIDEO')m.pause();try{source?.stop()}catch{}try{if(recorder.state!=='inactive')recorder.stop()}catch{}err?reject(err):resolve()};
   const abort=()=>finish(Error('Render cancelado.'));visibility=()=>{if(document.hidden)finish(Error('Render interrumpido. Mantén el Studio visible.'))};signal?.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',visibility);
   const tick=now=>{try{if(signal?.aborted||document.hidden){abort();return}if(start===null){start=now;recorder.start();source?.start()}const t=(now-start)/1000;if(t>=plan.duration){finish();return}const f=frameAt(plan,t);if(f.index!==current){if(media[current]?.tagName==='VIDEO')media[current].pause();current=f.index;const m=media[current];if(m?.tagName==='VIDEO'){m.currentTime=Math.min(f.scene.start||0,Math.max(0,(m.duration||0)-.2));void m.play().catch(()=>finish(Error('No se pudo reproducir un clip.')))}}const m=media[current];if(m?.tagName==='VIDEO'){const motion=frameMotion(f.scene,f.progress,f.local);m.playbackRate=motion.rate;if(motion.freeze&&!m.paused)m.pause()}drawFrame(canvas,plan,t,media);onProgress(clamp(t/plan.duration,0,1));raf=requestAnimationFrame(tick)}catch(e){finish(e)}};
   raf=requestAnimationFrame(tick);
  });
  const blob=await Promise.race([outputPromise,new Promise((_,reject)=>{stopTimer=setTimeout(()=>reject(Error('El codificador no finalizó el archivo.')),12000)})]);onProgress(1);return blob;
 }finally{clearTimeout(stopTimer);cancelAnimationFrame(raf);if(visibility)document.removeEventListener('visibilitychange',visibility);try{if(recorder&&recorder.state!=='inactive')recorder.stop()}catch{}try{source?.disconnect()}catch{}for(const track of stream?.getTracks()||[])track.stop();for(const item of loaded)item?.dispose()}
}
const dbName='ugc-video-lab-local-v1';
async function localFiles(id,files){
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open(dbName,1);q.onupgradeneeded=()=>q.result.createObjectStore('projects');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction('projects',files?'readwrite':'readonly'),store=tx.objectStore('projects'),req=files?store.put(files,id):store.get(id);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}
}
export function mountVideoLab(root,{data,save,onDispose,onDirty=()=>{},setBusy=()=>{}}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const btn=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n};
 const label=(text,node)=>{const l=el('label',text);l.append(node);return l};
 const input=(value,max=120)=>{const n=el('input');n.value=value||'';n.maxLength=max;return n};
 const status=el('p');status.setAttribute('role','status');
 const panel=el('section');panel.className='vault-panel';panel.append(el('h3','AI Video Production Lab'),el('p','Composición automática por escenas. Usa tus fotos, clips y una pista de voz o música. No es un generador de video IA ni instala motores externos. Los clips se usan sin su audio original. Director local: calidad visual aproximada y etiquetas de archivo, no reconocimiento semántico. Las máscaras y el seguimiento son manuales.'));
 const skills=listSkills(data),skill=el('select');for(const s of skills){const o=el('option',s.title);o.value=s.id;skill.append(o)}
 const brief=input('',120);brief.placeholder='Ej. Bare Anatomy · Hair ritual';
 const preset=el('select');for(const s of STYLES){const o=el('option',s);o.value=s;preset.append(o)}
 const mode=el('select');for(const [v,name] of [['natural','Natural UGC'],['premium','Premium Editorial'],['energy','High Energy Commercial']]){const o=el('option',name);o.value=v;mode.append(o)}
 const target=el('input');target.type='number';target.min='5';target.max='60';target.value='15';
 const bpm=el('input');bpm.type='number';bpm.min='0';bpm.max='220';bpm.value='0';
 const sfx=el('input');sfx.type='checkbox';sfx.style.width='auto';
 const capMode=el('select');for(const [v,name] of [['line','Por línea'],['word','Por palabra (tiempo estimado)']]){const o=el('option',name);o.value=v;capMode.append(o)}
 const srt=el('textarea');srt.rows=3;srt.placeholder='Pega subtítulos SRT con sus tiempos';
 const voiceScript=el('textarea');voiceScript.rows=5;voiceScript.maxLength=6000;voiceScript.placeholder='Pega exactamente las palabras de tu voice-over (ES / EN)';
 const voiceHost=el('details');voiceHost.append(el('summary','Voice-over · sincronización local'),el('p','Usa una narración sin música. Calcula tiempos aproximados a partir de las pausas; no transcribe ni reconoce palabras. Revisa el SRT antes de exportar.'),voiceScript);
 const bulk=el('input');bulk.type='file';bulk.multiple=true;bulk.accept='image/*,video/*';
 const bulkHost=el('div'),combo=el('details');combo.append(el('summary','Combinar skills'));const combos=new Map();
 for(const s of skills){const cb=el('input');cb.type='checkbox';cb.style.width='auto';combos.set(s.id,cb);combo.append(label(s.title,cb));cb.onchange=()=>update()}
 let pool=[],poolRoles=[];
 const bg=el('input');bg.type='color';const fg=el('input');fg.type='color';const accent=el('input');accent.type='color';
 const format=el('select');for(const [v,n] of [['9:16','9:16 · Reels / TikTok / Shorts'],['4:5','4:5 · Feed'],['1:1','1:1 · Cuadrado'],['16:9','16:9 · YouTube']]){const o=el('option',n);o.value=v;format.append(o)}
 const res=el('select');for(const [v,n] of [['720','720 × 1280 · ligero'],['1080','1080 × 1920 · Full HD']]){const o=el('option',n);o.value=v;res.append(o)}
 const canvas=el('canvas');canvas.width=720;canvas.height=1280;canvas.style.cssText='display:block;width:100%;max-width:300px;height:auto;aspect-ratio:9/16;margin:12px auto;background:#171717;border-radius:12px';canvas.setAttribute('aria-label','Vista previa vertical');
 const seek=el('input');seek.type='range';seek.min='0';seek.step='.1';seek.value='0';seek.setAttribute('aria-label','Posición de vista previa');
 const timeline=el('div');timeline.style.cssText='display:flex;gap:6px;overflow-x:auto;padding:8px 0;touch-action:pan-x';timeline.setAttribute('aria-label','Timeline de escenas');
 const sceneHost=el('div');const projects=el('select');const json=el('textarea');json.rows=5;json.placeholder='Pega un plan JSON generado aquí o en ChatGPT';const audio=el('input');audio.type='file';audio.accept='audio/*';const audioInfo=el('p');
 const musicInput=el('input');musicInput.type='file';musicInput.accept='audio/*';const musicInfo=el('p');const mixHost=el('details');mixHost.append(el('summary','Audio Studio · voz, música y efectos'));
 const audioSlider=(name,min,max,step)=>{const n=el('input');n.type='range';n.min=String(min);n.max=String(max);n.step=String(step);n.setAttribute('aria-label',name);return n};
 const voiceGain=audioSlider('Volumen de voz',0,2,.05),musicGain=audioSlider('Volumen de música',0,1,.05),fxGain=audioSlider('Volumen de efectos',0,2,.05),fadeGain=audioSlider('Fundido de audio en segundos',0,2,.1),noiseGate=el('input'),ducking=el('input');noiseGate.type=ducking.type='checkbox';
 const progress=el('progress');progress.max=1;progress.value=0;progress.hidden=true;
 const result=el('div');let plan=makePlan(skills[0]||{id:''},''),files=[],sound=null,music=null,id=crypto.randomUUID(),previewItems=[],exportUrl='',controller=null,disposed=false,busy=false,previewSeq=0;
 const say=v=>{if(!disposed)status.textContent=v};const dirty=()=>onDirty(true);
 const clearPreview=()=>{previewSeq++;for(const v of previewItems)v?.dispose();previewItems=[]};
 const clearResult=()=>{if(exportUrl)URL.revokeObjectURL(exportUrl);exportUrl='';result.replaceChildren()};
 const preview=async()=>{const seq=++previewSeq;const next=[];try{for(const f of files)next.push(await loadVisual(f));if(disposed||seq!==previewSeq||busy){for(const v of next)v?.dispose();return}for(const v of previewItems)v?.dispose();previewItems=next;paint()}catch(e){for(const v of next)v?.dispose();if(seq===previewSeq)say(e.message)}};
 function sizeCanvas(quality=720){const d=exportSize(plan.format,quality);canvas.width=d.width;canvas.height=d.height;canvas.style.aspectRatio=plan.format.replace(':',' / ')}
 function paint(){if(busy||disposed)return;try{drawFrame(canvas,plan,Number(seek.value),previewItems.map(v=>v?.node||null))}catch(e){say('Vista previa: '+e.message)}}
 function update(){plan=normalizePlan({...plan,title:brief.value,skillId:skill.value,style:preset.value,background:bg.value,foreground:fg.value,accent:accent.value,audioName:sound?.name||plan.audioName,mode:mode.value,skillIds:[...combos].filter(([,cb])=>cb.checked).map(([id])=>id),bpm:Number(bpm.value),soundFX:sfx.checked,captionMode:capMode.value,format:format.value,musicName:music?.name||plan.musicName,audioMix:{voice:Number(voiceGain.value),music:Number(musicGain.value),fx:Number(fxGain.value),fade:Number(fadeGain.value),gate:noiseGate.checked,duck:ducking.checked}});seek.max=String(plan.duration);if(Number(seek.value)>plan.duration)seek.value='0';clearResult();dirty();drawTimeline();paint()}
 function refreshProjects(){projects.replaceChildren();const blank=el('option','Nuevo proyecto');blank.value='';projects.append(blank);for(const p of data.VideoLabProjects||[]){const o=el('option',p.plan?.title||'Reel');o.value=p.id;projects.append(o)}projects.value=id}
 function setForm(){format.value=plan.format;voiceGain.value=String(plan.audioMix.voice);musicGain.value=String(plan.audioMix.music);fxGain.value=String(plan.audioMix.fx);fadeGain.value=String(plan.audioMix.fade);noiseGate.checked=plan.audioMix.gate;ducking.checked=plan.audioMix.duck;musicInput.value='';musicInfo.textContent=music?.name||plan.musicName||'Sin música';sizeCanvas();voiceScript.value=plan.captions.map(c=>c.text).join(' ');srt.value=toSRT(plan.captions);brief.value=plan.title;skill.value=plan.skillId||skills[0]?.id||'';mode.value=plan.mode;bpm.value=String(plan.bpm);sfx.checked=plan.soundFX;capMode.value=plan.captionMode;for(const [id,cb] of combos)cb.checked=plan.skillIds.includes(id);preset.value=plan.style;bg.value=plan.background;fg.value=plan.foreground;accent.value=plan.accent;seek.max=String(plan.duration);seek.value='0';audio.value='';audioInfo.textContent=sound?.name|| (plan.audioName?'Vuelve a seleccionar: '+plan.audioName:'Sin pista de audio');drawScenes();clearResult();paint();void preview()}
 function drawTimeline(){timeline.replaceChildren();let time=0;plan.scenes.forEach((s,i)=>{const at=time;const n=btn((i+1)+' · '+s.seconds.toFixed(1)+'s',()=>{seek.value=String(at);void seek.onchange?.();sceneHost.children[i]?.scrollIntoView({block:'nearest',behavior:'smooth'})});n.style.cssText='flex:0 0 '+Math.max(68,s.seconds*24)+'px;min-height:44px;white-space:nowrap';n.title=s.title||s.mediaName||'Escena';timeline.append(n);time+=s.seconds})}
 function drawScenes(){drawTimeline();sceneHost.replaceChildren();plan.scenes.forEach((s,i)=>{const box=el('article');box.append(el('h4','Escena '+(i+1)));
 const timelineActions=el('div');timelineActions.style.cssText='display:flex;gap:6px;flex-wrap:wrap';const runEdit=(action)=>{if(busy)return;try{const start=plan.scenes.slice(0,i).reduce((a,v)=>a+v.seconds,0),local=Number(seek.value)-start;const out=editTimeline(plan.scenes,files,i,action,local);plan=normalizePlan({...plan,scenes:out.scenes});files=out.files;clearPreview();update();drawScenes();void preview();say(action==='split'?'Escena dividida; revisa el encuadre y los efectos de ambos cortes.':'Timeline actualizado.')}catch(e){say(e.message)}};
 timelineActions.append(btn('↑',()=>runEdit('up')),btn('↓',()=>runEdit('down')),btn('Duplicar',()=>runEdit('duplicate')),btn('Dividir aquí',()=>runEdit('split')));box.append(timelineActions);
  const title=input(s.title,95),caption=input(s.caption,145),seconds=el('input');seconds.type='number';seconds.min='.5';seconds.max='15';seconds.step='.5';seconds.value=String(s.seconds);
  const motion=el('select');for(const x of ['zoom','pan','still']){const o=el('option',x);o.value=x;motion.append(o)}motion.value=s.motion;
  const fxPanel=el('details');fxPanel.append(el('summary','Efectos y encuadre avanzado'));const fxInputs=new Map();
 for(const effect of EFFECTS){const cb=el('input');cb.type='checkbox';cb.style.width='auto';cb.checked=s.effects.includes(effect);fxInputs.set(effect,cb);fxPanel.append(label(({punch:'Punch-in',flash:'Soft flash',freeze:'Freeze frame',photo:'Marco fotográfico',split:'Split card',glass:'Glass panel',kinetic:'Texto revelado',parallax:'Zoom de profundidad (2D)',ramp:'Speed ramp',spotlight:'Spotlight',mask:'Máscara elíptica manual',cutout:'PNG transparente',grain:'Grain',match:'Transición por color'})[effect],cb))}
 const override=el('select');for(const v of ['',...STYLES]){const o=el('option',v||'Estilo del proyecto');o.value=v;override.append(o)}override.value=s.styleOverride;
 const numeric=(v,min,max,step)=>{const n=el('input');n.type='number';n.min=String(min);n.max=String(max);n.step=String(step);n.value=String(v);return n};
 const startTime=numeric(s.start,0,300,.1),focusX=numeric(s.focusX,0,1,.05),focusY=numeric(s.focusY,0,1,.05),endX=numeric(s.endX,0,1,.05),endY=numeric(s.endY,0,1,.05);
 const alpha=el('input');alpha.type='checkbox';alpha.style.width='auto';alpha.checked=s.cutout;
 const mask=normalizeMask(s.mask),maskMode=el('select'),placement=el('select'),keyColor=el('input');keyColor.type='color';keyColor.value=mask.color;
 for(const [v,t] of [['none','Sin recorte'],['border','Fondo conectado a los bordes'],['chroma','Chroma key / fondo de un color']]){const o=el('option',t);o.value=v;maskMode.append(o)}maskMode.value=mask.mode;
 for(const [v,t] of [['cutout','Producto aislado'],['behind','Texto detrás del sujeto']]){const o=el('option',t);o.value=v;placement.append(o)}placement.value=mask.placement;
 const tolerance=numeric(mask.tolerance,5,220,1),feather=numeric(mask.feather,0,80,1),maskHost=el('details');maskHost.append(el('summary','Recorte y capas de profundidad'),el('p','Funciona mejor en fondos uniformes. No reconoce personas ni productos automáticamente. El original se conserva.'),label('Método',maskMode),label('Color del fondo',keyColor),label('Tolerancia',tolerance),label('Suavizado',feather),label('Composición',placement));
 fxPanel.append(label('Estilo de esta escena',override),label('Inicio del clip (s)',startTime),el('p','Encuadre manual de 0 a 1. Ajusta el punto inicial y final para seguir el producto; no es seguimiento automático.'),label('X inicial',focusX),label('Y inicial',focusY),label('X final',endX),label('Y final',endY),label('El archivo es un PNG recortado y transparente',alpha));
 const file=el('input');file.type='file';file.accept='image/*,video/*';const info=el('p',files[i]?.name||(s.mediaName?'Vuelve a seleccionar: '+s.mediaName:'Sin archivo · fondo gráfico'));
  let edit=normalizeEdit(s.edit);
 let trackPoints=s.track||[];const trackInfo=el('p',trackPoints.length?trackPoints.length+' puntos de seguimiento':'Sin trayectoria asistida');
  const change=()=>{try{const next=plan.scenes.map((v,j)=>j===i?{...v,title:title.value,caption:caption.value,seconds:Number(seconds.value),motion:motion.value,effects:[...fxInputs].filter(([,cb])=>cb.checked).map(([k])=>k),styleOverride:override.value,start:Number(startTime.value),focusX:Number(focusX.value),focusY:Number(focusY.value),endX:Number(endX.value),endY:Number(endY.value),cutout:alpha.checked,track:trackPoints,edit,mask:{mode:maskMode.value,color:keyColor.value,tolerance:Number(tolerance.value),feather:Number(feather.value),placement:placement.value}}:v);plan=normalizePlan({...plan,scenes:next});update()}catch(e){seconds.value=String(plan.scenes[i].seconds);say(e.message)}};
  for(const n of [title,caption,motion,override,alpha,maskMode,keyColor,tolerance,feather,placement,...fxInputs.values()])n.onchange=change;
  for(const key of ['ramp','freeze'])fxInputs.get(key).onchange=()=>{if(fxInputs.get(key).checked&&trackPoints.length){trackPoints=[];trackInfo.textContent='Trayectoria reiniciada por cambio de velocidad'}change()};
  for(const n of [seconds,startTime,focusX,focusY,endX,endY])n.onchange=()=>{if(n===startTime)clearSmart();trackPoints=[];trackInfo.textContent='Trayectoria reiniciada por cambio de encuadre o tiempo';change()};
  file.onchange=()=>{const f=file.files[0];if(!f)return;if(f.size>80*1024*1024){say('Máximo 80 MiB por archivo local.');file.value='';return}files[i]=f;clearSmart();trackPoints=[];plan.scenes[i].track=[];trackInfo.textContent='Sin trayectoria asistida';maskSample.hidden=true;maskSample.style.display='none';plan.scenes[i].mediaName=f.name;info.textContent=f.name;update();void preview()};
  const track=btn('Seguir producto en varios fotogramas',async()=>{const f=files[i];if(busy||!f||!(/^video\//.test(f.type)||/\.(mp4|mov|webm|m4v)$/i.test(f.name)))return say('Asigna un video a la escena y ajusta X/Y iniciales.');setRunning(true);controller=new AbortController();stop.disabled=false;let item;
 try{item=await loadVisual(f,controller.signal);const node=item.node,sample=el('canvas');sample.width=96;sample.height=96;const ctx=sample.getContext('2d',{willReadFrequently:true});
 if(fxInputs.get('ramp').checked||fxInputs.get('freeze').checked)throw Error('Desactiva temporalmente speed ramp y freeze para estimar una trayectoria a velocidad normal.');
 const start=Number(startTime.value),duration=Number(seconds.value),end=Math.min(start+duration,Math.max(0,node.duration-.15)),frames=[],count=Math.min(12,Math.max(4,Math.ceil(duration*2)+1));
 if(end<=start+.1)throw Error('El clip no tiene suficiente duración para seguir el producto.');
 for(let j=0;j<count;j++){if(controller.signal.aborted)throw Error('Cancelado');await seekVisual(node,start+(end-start)*j/(count-1),controller.signal);ctx.drawImage(node,0,0,96,96);frames.push(ctx.getImageData(0,0,96,96).data)}
 const path=trackSequence(frames,96,96,Number(focusX.value),Number(focusY.value));if(!path)throw Error('El objeto perdió contraste o salió de cuadro. Conserva tu encuadre anterior y prueba un tramo más corto.');
 if(disposed)return;const ratio=Math.min(1,(end-start)/duration),last=path.at(-1);trackPoints=path.map(p=>({...p,t:p.t*ratio}));endX.value=last.x.toFixed(4);endY.value=last.y.toFixed(4);change();trackInfo.textContent=trackPoints.length+' puntos de seguimiento';say('Trayectoria estimada en varios fotogramas. Revisa el resultado; no es reconocimiento semántico.');
 }catch(e){say(e.message)}finally{item?.dispose();controller=null;setRunning(false);void preview()}});
 const clearTrack=btn('Quitar trayectoria',()=>{trackPoints=[];trackInfo.textContent='Sin trayectoria asistida';change()});
 fxPanel.append(track,trackInfo,clearTrack);
 const maskSample=el('canvas');maskSample.width=1;maskSample.height=1;maskSample.hidden=true;maskSample.style.cssText='display:block;max-width:100%;width:220px;height:auto;touch-action:manipulation;cursor:crosshair';maskSample.style.display='none';
 const sampleButton=btn('Elegir color tocando el fondo',async()=>{if(busy||!files[i])return say('Asigna una foto o clip primero.');setRunning(true);controller=new AbortController();stop.disabled=false;let item;
 try{item=await loadVisual(files[i],controller.signal);await seekVisual(item.node,Number(startTime.value),controller.signal);if(disposed)return;const w=item.node.videoWidth||item.node.naturalWidth,h=item.node.videoHeight||item.node.naturalHeight;if(!w||!h)throw Error('No hay fotograma disponible.');const scale=Math.min(1,420/Math.max(w,h));maskSample.width=Math.max(1,Math.round(w*scale));maskSample.height=Math.max(1,Math.round(h*scale));maskSample.getContext('2d').drawImage(item.node,0,0,maskSample.width,maskSample.height);maskSample.hidden=false;maskSample.style.display='block';say('Toca una zona del fondo, no el producto.')}catch(e){say(e.message)}finally{item?.dispose();controller=null;setRunning(false)}});
 maskSample.onclick=e=>{if(busy)return;const rect=maskSample.getBoundingClientRect(),w=maskSample.width,h=maskSample.height;keyColor.value=colorAt(maskSample.getContext('2d').getImageData(0,0,w,h).data,w,h,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);if(maskMode.value==='none')maskMode.value='border';change();say('Color seleccionado. Revisa el recorte y ajusta la tolerancia.')};
 const png=btn('Exportar recorte PNG',async()=>{if(busy||!files[i]||maskMode.value==='none')return say('Selecciona archivo y método de recorte.');setRunning(true);controller=new AbortController();stop.disabled=false;let item;try{item=await loadVisual(files[i],controller.signal);await seekVisual(item.node,Number(startTime.value),controller.signal);const out=foregroundFor(item.node,plan.scenes[i].mask),coverage=lastCoverage(item.node);if(!out||coverage===null||coverage<.005||coverage>.995)throw Error('El recorte está vacío o no elimina el fondo. Ajusta el color y la tolerancia.');const blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));if(!blob||disposed)throw Error('No se pudo crear el PNG.');const u=URL.createObjectURL(blob),a=el('a');a.href=u;a.download='product-cutout.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),15000);say('PNG transparente preparado. El original sigue intacto.')}catch(e){say(e.message)}finally{item?.dispose();controller=null;setRunning(false)}});
 maskHost.append(sampleButton,maskSample,png);fxPanel.append(maskHost);
 const motionHost=el('details');motionHost.append(el('summary','Motion Studio · keyframes y overlays'),el('p','Mueve el cursor del timeline al punto deseado y guarda un keyframe. X/Y son desplazamientos relativos al encuadre.'));
 const kpTime=numeric(0,0,1,.01),kx=numeric(0,-1,1,.05),ky=numeric(0,-1,1,.05),ks=numeric(1,.25,3,.05),kr=numeric(0,-180,180,1),ko=numeric(1,0,1,.05),keyList=el('div'),layerList=el('div');
 const refreshEdit=()=>{keyList.replaceChildren();for(const p of edit.keyframes){const row=el('div');row.append(btn(Math.round(p.t*100)+'% · '+p.scale.toFixed(2)+'×',()=>{kpTime.value=String(p.t);kx.value=String(p.x);ky.value=String(p.y);ks.value=String(p.scale);kr.value=String(p.rotation);ko.value=String(p.opacity)}),btn('Quitar',()=>{edit=normalizeEdit({...edit,keyframes:edit.keyframes.filter(v=>v!==p)});change();refreshEdit()}));keyList.append(row)}
 layerList.replaceChildren();edit.layers.forEach((l,j)=>{const row=el('div');row.append(el('p',(l.kind==='text'?l.text:'Banda de color')+' · '+l.position),btn('Quitar capa',()=>{edit=normalizeEdit({...edit,layers:edit.layers.filter((_,idx)=>idx!==j)});change();refreshEdit()}));layerList.append(row)})};
 const atPlayhead=btn('Usar posición actual',()=>{const start=plan.scenes.slice(0,i).reduce((a,v)=>a+v.seconds,0);kpTime.value=String(clamp((Number(seek.value)-start)/plan.scenes[i].seconds,0,1))});
 const saveKey=btn('Guardar keyframe',()=>{const t=Number(kpTime.value);if(edit.keyframes.length>=24&&!edit.keyframes.some(p=>p.t===t))return say('Máximo 24 keyframes.');edit=normalizeEdit({...edit,keyframes:[...edit.keyframes.filter(p=>p.t!==t),{t,x:Number(kx.value),y:Number(ky.value),scale:Number(ks.value),rotation:Number(kr.value),opacity:Number(ko.value)}]});change();refreshEdit();say('Keyframe guardado.')});
 const layerKind=el('select');for(const k of ['text','shape']){const o=el('option',k==='text'?'Texto':'Banda');o.value=k;layerKind.append(o)}const layerText=input('',90),lx=numeric(.5,0,1,.05),ly=numeric(.2,0,1,.05),ls=numeric(.06,.015,.18,.005),lw=numeric(.6,.05,1,.05),lo=numeric(1,0,1,.05),lr=numeric(0,-180,180,1),lt0=numeric(0,0,1,.05),lt1=numeric(1,0,1,.05),lc=el('input');lc.type='color';lc.value='#ffffff';const lp=el('select');for(const k of ['front','behind']){const o=el('option',k==='front'?'Frontal':'Detrás del sujeto recortado');o.value=k;lp.append(o)}
 const addLayer=btn('Añadir capa',()=>{if(edit.layers.length>=6)return say('Máximo 6 capas por escena.');const before=edit.layers.length;edit=normalizeEdit({...edit,layers:[...edit.layers,{kind:layerKind.value,text:layerText.value,x:Number(lx.value),y:Number(ly.value),size:Number(ls.value),width:Number(lw.value),color:lc.value,opacity:Number(lo.value),rotation:Number(lr.value),start:Number(lt0.value),end:Number(lt1.value),position:lp.value}]});if(edit.layers.length===before)return say('Introduce texto y un intervalo válido.');change();refreshEdit();say('Capa añadida.')});
 motionHost.append(atPlayhead,label('Tiempo relativo 0–1',kpTime),label('X',kx),label('Y',ky),label('Escala',ks),label('Rotación',kr),label('Opacidad',ko),saveKey,keyList,el('h4','Capas de texto y formas'),label('Tipo',layerKind),label('Texto',layerText),label('Posición X',lx),label('Posición Y',ly),label('Tamaño',ls),label('Ancho',lw),label('Opacidad',lo),label('Rotación',lr),label('Inicio relativo',lt0),label('Final relativo',lt1),label('Color',lc),label('Profundidad',lp),addLayer,layerList);refreshEdit();fxPanel.append(motionHost);

 const smartHost=el('details');smartHost.append(el('summary','Smart Cutout · modelo local'),el('p','Beta: selecciona una persona o producto tocando una foto o un fotograma. Descarga un PNG independiente; no reemplaza tu original. Requiere el kit local instalado. No recorta video continuo.'));
 const smartSource=el('canvas'),smartOutput=el('canvas'),smartThreshold=numeric(.5,.1,.9,.05);let smartReady=false,smartResult=false;
 for(const cv of [smartSource,smartOutput]){cv.width=1;cv.height=1;cv.style.cssText='display:none;width:100%;max-width:240px;height:auto;margin:8px auto;touch-action:manipulation';cv.setAttribute('aria-label',cv===smartSource?'Toca el sujeto':'Recorte transparente')}
 smartOutput.style.background='repeating-conic-gradient(#eee 0% 25%,#bbb 0% 50%) 50% / 16px 16px';
 const clearSmart=()=>{smartReady=false;smartResult=false;for(const cv of [smartSource,smartOutput]){cv.width=1;cv.height=1;cv.style.display='none'}};
 const prepareSmart=btn('Elegir foto o fotograma',async()=>{if(busy||!files[i])return say('Asigna un archivo a esta escena.');clearSmart();setRunning(true);controller=new AbortController();stop.disabled=false;let item;try{item=await loadVisual(files[i],controller.signal);await seekVisual(item.node,Number(startTime.value),controller.signal);if(disposed||controller.signal.aborted)return;const w=item.node.videoWidth||item.node.naturalWidth,h=item.node.videoHeight||item.node.naturalHeight;if(!w||!h)throw Error('No hay imagen disponible.');const k=Math.min(1,900/Math.max(w,h));smartSource.width=Math.max(1,Math.round(w*k));smartSource.height=Math.max(1,Math.round(h*k));smartSource.getContext('2d').drawImage(item.node,0,0,smartSource.width,smartSource.height);smartSource.style.display='block';smartReady=true;say('Toca dentro de la persona o del producto.')}catch(e){say(e.message)}finally{item?.dispose();controller=null;setRunning(false)}});
 let point=null;
 const smartSelect=async(x,y)=>{if(busy||!smartReady)return;point={x,y};smartResult=false;smartOutput.style.display='none';setRunning(true);controller=new AbortController();stop.disabled=false;let session;try{say('Cargando modelo local y calculando recorte…');session=await openSmartCutout({signal:controller.signal});if(disposed||controller.signal.aborted)return;const result=session.select(smartSource,x,y,Number(smartThreshold.value));if(disposed||controller.signal.aborted)return;smartOutput.width=result.width;smartOutput.height=result.height;smartOutput.getContext('2d').drawImage(result,0,0);smartOutput.style.display='block';smartResult=true;say('Recorte preparado. Revisa los bordes antes de descargar.')}catch(e){say(e.message)}finally{session?.close();controller=null;setRunning(false)}};
 smartSource.onclick=e=>{if(!smartReady||busy)return;const r=smartSource.getBoundingClientRect();void smartSelect((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};
 const smartRetry=btn('Recalcular sensibilidad',()=>{if(point&&smartReady)void smartSelect(point.x,point.y);else say('Toca el sujeto primero.')});
 const smartDownload=btn('Descargar recorte inteligente PNG',async()=>{if(busy||!smartResult)return say('Calcula el recorte primero.');const blob=await new Promise(resolve=>smartOutput.toBlob(resolve,'image/png'));if(!blob||disposed)return say('No se pudo crear el PNG.');const u=URL.createObjectURL(blob),a=el('a');a.href=u;a.download='smart-cutout.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),15000);say('PNG preparado. Puedes asignarlo a una escena nueva.')});
 smartHost.append(prepareSmart,smartSource,label('Sensibilidad del recorte',smartThreshold),smartRetry,smartOutput,smartDownload);fxPanel.append(smartHost);
 const remove=btn('Quitar archivo',()=>{files[i]=null;clearSmart();trackPoints=[];plan.scenes[i].track=[];trackInfo.textContent='Sin trayectoria asistida';plan.scenes[i].mediaName='';file.value='';info.textContent='Sin archivo';update();void preview()});
  box.append(el('p',s.direction||'Toma personalizada'),label('Texto principal',title),label('Subtítulo',caption),label('Segundos',seconds),label('Movimiento',motion),fxPanel,label('Foto o clip',file),info,remove,btn('Eliminar escena',()=>{if(plan.scenes.length===1)return say('Conserva una escena como mínimo.');plan.scenes.splice(i,1);files.splice(i,1);clearPreview();update();drawScenes();void preview()}));sceneHost.append(box)
 })}
 bulk.onchange=()=>{pool=[...bulk.files].filter(f=>f.size<=80*1024*1024&&(/^(image|video)\//.test(f.type)||/\.(mp4|mov|webm|m4v|jpg|jpeg|png|webp)$/i.test(f.name))).slice(0,24);poolRoles=pool.map(f=>classifyName(f.name));bulkHost.replaceChildren();pool.forEach((f,i)=>{const row=el('select');for(const role of ['other','product','detail','application','result','lifestyle']){const o=el('option',role);o.value=role;row.append(o)}row.value=poolRoles[i];row.onchange=()=>{poolRoles[i]=row.value};bulkHost.append(label(f.name,row))});say(pool.length+' archivos seleccionados. Confirma sus roles para guiar al director.')};
 const auto=btn('Crear montaje automático',async()=>{if(busy)return;if(!pool.length)return say('Selecciona primero tus archivos.');if(files.some(Boolean)&&!confirm('El montaje reemplaza las escenas actuales. ¿Continuar?'))return;setRunning(true);controller=new AbortController();stop.disabled=false;
 try{const assets=[];const sample=el('canvas');sample.width=64;sample.height=64;const ctx=sample.getContext('2d',{willReadFrequently:true});
 for(const [i,file] of pool.entries()){let item;try{if(controller.signal.aborted)throw Error('Cancelado');item=await loadVisual(file,controller.signal);let quality=-1,bestStart=0;const node=item.node;const times=node.tagName==='VIDEO'&&Number.isFinite(node.duration)?[0,Math.min(node.duration*.35,30),Math.min(node.duration*.7,45)]:[0];for(const time of times){await seekVisual(node,time,controller.signal);ctx.drawImage(node,0,0,64,64);const q=scorePixels(ctx.getImageData(0,0,64,64).data);if(q>quality){quality=q;bestStart=time}}assets.push({name:file.name,role:poolRoles[i],quality,original:i,start:bestStart});}catch(e){if(controller.signal.aborted)throw e;}finally{item?.dispose()}}
 if(disposed)return;const ids=[...new Set([skill.value,...[...combos].filter(([,cb])=>cb.checked).map(([id])=>id)])].filter(Boolean);
 const out=directorPlan({title:brief.value,mode:mode.value,skillIds:ids,assets,bpm:Number(bpm.value),duration:Number(target.value)});clearPreview();plan=normalizePlan({...out.plan,audioName:sound?.name||''});files=out.picks.map(i=>pool[assets[i].original]);setForm();dirty();say('Montaje creado con '+files.length+' cortes. Revisa roles, encuadre y texto antes de renderizar.');
 }catch(e){say(e.message)}finally{controller=null;setRunning(false);void preview()}});
 const beat=btn('Ajustar cortes al tempo',()=>{try{const n=Number(bpm.value);if(n<60||n>220)throw Error('Introduce un tempo entre 60 y 220 BPM.');plan=normalizePlan({...plan,bpm:n,scenes:snapDurations(plan.scenes,n)});update();drawScenes();say('Cortes ajustados a la cuadrícula de tempo; revisa la fase de la música.')}catch(e){say(e.message)}});
 const analyzeBeat=btn('Estimar BPM del audio',async()=>{if(busy||!sound)return say('Selecciona audio primero.');let ac;setRunning(true);try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)throw Error('Audio no compatible.');ac=new AC();const buffer=await ac.decodeAudioData(await sound.arrayBuffer());if(disposed)return;const n=detectBPM(buffer);if(!n)throw Error('No se detectó un tempo fiable.');bpm.value=String(n);update();say('Tempo estimado: '+n+' BPM. Puedes corregirlo manualmente.')}catch(e){say(e.message)}finally{try{await ac?.close()}catch{}setRunning(false)}});
 const voiceAnalyze=async(cuts=false)=>{if(busy||!sound)return say('Selecciona tu archivo de narración primero.');if(!cuts&&!voiceScript.value.trim())return say('Pega el guion exacto de tu narración.');if(cuts&&!confirm('Ajustar los cortes cercanos a pausas de la voz conservará la duración total, pero cambiará algunas escenas. ¿Continuar?'))return;let ac;setRunning(true);
 try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)throw Error('Este navegador no puede analizar audio local.');ac=new AC();const buffer=await ac.decodeAudioData(await sound.arrayBuffer());if(disposed)return;const regions=speechRegions(buffer,plan.duration);if(!regions.length)throw Error('No se detectó voz suficiente. Usa una narración clara sin música.');if(cuts){const scenes=alignCuts(plan.scenes,regions);const changed=scenes.filter((s,i)=>Math.abs(s.seconds-plan.scenes[i].seconds)>.0001).length;if(!changed)return say('No hay pausas cercanas a los cortes actuales. No se modificó el montaje.');plan=normalizePlan({...plan,scenes});update();drawScenes();say(changed+' escenas ajustadas a pausas. Revisa los cortes y los clips; no se modificó el audio.')}else{const cues=alignScript(voiceScript.value,regions,plan.duration);plan=normalizePlan({...plan,captions:cues});srt.value=toSRT(plan.captions);update();say(cues.length+' subtítulos estimados. Corrige texto y tiempos en el SRT si es necesario.')}}catch(e){say(e.message)}finally{try{await ac?.close()}catch{}setRunning(false);paint()}};
 const exportSrt=btn('Descargar SRT',()=>{if(!plan.captions.length)return say('Todavía no hay subtítulos.');const u=URL.createObjectURL(new Blob([toSRT(plan.captions)],{type:'text/plain;charset=utf-8'})),a=el('a');a.href=u;a.download='voiceover.srt';a.click();setTimeout(()=>URL.revokeObjectURL(u),15000)});
 voiceHost.append(btn('Sincronizar guion con voz',()=>voiceAnalyze(false)),btn('Ajustar cortes a las pausas',()=>voiceAnalyze(true)),exportSrt);
 const applySrt=btn('Importar subtítulos SRT',()=>{try{const cues=parseSRT(srt.value);if(!cues.length)throw Error('No hay subtítulos válidos.');plan=normalizePlan({...plan,captions:cues});voiceScript.value=plan.captions.map(c=>c.text).join(' ');update();say(cues.length+' subtítulos importados.')}catch(e){say(e.message)}});
 const clearSrt=btn('Quitar subtítulos SRT',()=>{plan=normalizePlan({...plan,captions:[]});srt.value='';voiceScript.value='';update()});
 const add=btn('Añadir escena',()=>{try{plan=normalizePlan({...plan,scenes:[...plan.scenes,{title:'',caption:'',seconds:3,motion:'zoom'}]});files.push(null);update();drawScenes()}catch(e){say(e.message)}});
 const generate=btn('Generar storyboard base',()=>{const selected=skills.find(x=>x.id===skill.value);if(!selected)return say('Selecciona un skill.');if(files.some(Boolean)&&!confirm('Crear un storyboard nuevo quitará los archivos asignados de este borrador.'))return;clearPreview();plan=makePlan(selected,brief.value);plan.audioName=sound?.name||'';files=[];setForm();dirty();say('Storyboard base creado. Personaliza los textos o importa un plan de ChatGPT.');});
 const copyPrompt=btn('Copiar prompt para ChatGPT',async()=>{const selected=skills.find(x=>x.id===skill.value);const prompt='Crea un storyboard original para '+brief.value+' usando '+(selected?.title||'Video Skill')+'. '+(selected?.prompt||'')+' Devuelve solo JSON con title, skillId ('+skill.value+'), style (editorial, glass, split, journal, ugc, illustrated o motion), background, foreground, accent (HEX), scenes (1–24 objetos con title, caption, direction, seconds 0.5–15, motion zoom/pan/still, effects de la lista punch, flash, freeze, photo, split, glass, kinetic, parallax, ramp, spotlight, mask, cutout, grain, match), total máximo 60 segundos. Usa textos en inglés, no inventes testimonios ni datos del producto.';try{await navigator.clipboard.writeText(prompt);say('Prompt copiado.')}catch{json.value=prompt;say('Copia el prompt del campo.')}});
 const importPlan=btn('Importar plan JSON',()=>{try{const next=normalizePlan(JSON.parse(json.value));if(!skills.some(s=>s.id===next.skillId))next.skillId=skill.value;if(files.some(Boolean)&&!confirm('La importación reemplaza las asignaciones del borrador actual.'))return;clearPreview();plan=next;files=[];sound=null;music=null;setForm();dirty();say('Plan importado. Asigna tus archivos.')}catch(e){say('JSON inválido: '+e.message)}});
 const downloadPlan=btn('Descargar plan JSON',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='reel-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000)});
 const saveProject=btn('Guardar proyecto',async()=>{if(busy)return;setRunning(true);try{const snapshot=normalizePlan(plan);await localFiles(id,{files:[...files],audio:sound,music});if(disposed)return;const old=data.VideoLabProjects;data.VideoLabProjects=[...(old||[]).filter(x=>x.id!==id),{id,plan:snapshot,updatedAt:new Date().toISOString()}];if(!save()){if(old===undefined)delete data.VideoLabProjects;else data.VideoLabProjects=old;say('No se guardó el plan.');return}onDirty(false);refreshProjects();say('Proyecto guardado. Archivos multimedia en este dispositivo.')}catch(e){say('No se pudo guardar: '+e.message)}finally{setRunning(false)}});
 const openProject=btn('Abrir proyecto seleccionado',async()=>{if(busy)return;const selected=projects.value;if(!confirm('Abrir otro proyecto reemplaza el borrador visible. ¿Continuar?'))return;setRunning(true);try{const row=(data.VideoLabProjects||[]).find(x=>x.id===selected);const stored=row?await localFiles(row.id):null;if(disposed)return;clearPreview();id=row?.id||crypto.randomUUID();plan=row?normalizePlan(row.plan):makePlan(skills[0]||{id:''},'');files=stored?.files||[];sound=stored?.audio||null;music=stored?.music||null;setForm();onDirty(false);say(row?'Proyecto abierto. Los archivos ausentes deben volver a seleccionarse.':'Nuevo proyecto.')}catch(e){say(e.message)}finally{setRunning(false);void preview()}});
 const controls=el('div');const start=btn('Renderizar video',async()=>{if(busy)return;if(!chooseMime()||typeof canvas.captureStream!=='function'){say('Este navegador no permite exportar video. Descarga el plan JSON.');return}if(plan.scenes.some((s,i)=>s.mediaName&&!files[i])||(plan.audioName&&!sound)||(plan.musicName&&!music)){say('Vuelve a seleccionar los archivos que faltan antes de renderizar.');return}
  const snapshot=normalizePlan(plan);setRunning(true);clearPreview();clearResult();controller=new AbortController();stop.disabled=false;progress.hidden=false;progress.value=0;say('Renderizando. Mantén esta pantalla abierta y visible.');let context;
  try{let buffer=null;if(sound||music||snapshot.soundFX){const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)throw Error('Audio no compatible.');context=new AC();await context.resume();const voice=sound?await context.decodeAudioData(await sound.arrayBuffer()):null,bed=music?await context.decodeAudioData(await music.arrayBuffer()):null,fx=snapshot.soundFX?mixSoundEffects(context,null,snapshot.scenes):null;buffer=mixTracks(context,voice,bed,fx,snapshot.duration,snapshot.audioMix)}
   sizeCanvas(Number(res.value));
   const blob=await renderVideo({canvas,plan:snapshot,files:snapshot.scenes.map((_,i)=>files[i]||null),audioBuffer:buffer,audioContext:context,signal:controller.signal,onProgress:v=>{progress.value=v}});
   if(disposed)return;exportUrl=URL.createObjectURL(blob);const video=el('video');video.controls=true;video.playsInline=true;video.src=exportUrl;video.style.cssText='width:100%;max-width:300px;display:block;margin:auto';const ext=extensionFor(blob.type),a=el('a','Descargar '+ext.toUpperCase());a.href=exportUrl;a.download=snapshot.title.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)+'.'+ext;result.append(video,a);const shareFile=new File([blob],a.download,{type:blob.type.split(';')[0]});if(navigator.canShare?.({files:[shareFile]})){result.append(btn('Compartir / guardar en iPhone',async()=>{try{await navigator.share({files:[shareFile],title:snapshot.title})}catch(e){if(e.name!=='AbortError')say('No se pudo compartir. Usa Descargar.')}}))}say('Video generado: '+ext.toUpperCase()+' · '+(blob.size/1048576).toFixed(1)+' MiB. Revisa la reproducción antes de compartir.');
  }catch(e){say(e.message)}finally{try{await context?.close()}catch{}controller=null;setRunning(false);progress.hidden=true;void preview()}
 });
 const stop=btn('Cancelar render',()=>controller?.abort());stop.disabled=true;
 function setRunning(v){busy=v;setBusy(v);for(const n of panel.querySelectorAll('button,input,select,textarea'))n.disabled=v;stop.disabled=!v||!controller; if(v&&controller)stop.disabled=false}

 audio.onchange=()=>{const f=audio.files[0];if(f?.size>30*1024*1024){audio.value='';say('Máximo 30 MiB de audio.');return}sound=f||null;plan.audioName=sound?.name||'';audioInfo.textContent=plan.audioName||'Sin audio';update()};
 musicInput.onchange=()=>{const f=musicInput.files[0];if(f?.size>30*1024*1024){musicInput.value='';return say('Máximo 30 MiB de música.')}music=f||null;plan.musicName=music?.name||'';musicInfo.textContent=plan.musicName||'Sin música';update()};
 mixHost.append(label('Música propia',musicInput),musicInfo,btn('Quitar música',()=>{music=null;plan.musicName='';musicInput.value='';musicInfo.textContent='Sin música';update()}),label('Voz · volumen',voiceGain),label('Música · volumen',musicGain),label('Efectos · volumen',fxGain),label('Fundido (s)',fadeGain),label('Atenuar ruido en pausas',noiseGate),label('Bajar música al hablar',ducking));
 for(const n of [voiceGain,musicGain,fxGain,fadeGain,noiseGate,ducking])n.onchange=update;format.onchange=()=>{update();sizeCanvas();paint()};
 const clearAudio=btn('Quitar audio',()=>{sound=null;plan.audioName='';audio.value='';audioInfo.textContent='Sin audio';update()});
 for(const n of [brief,skill,preset,bg,fg,accent,mode,bpm,sfx,capMode])n.onchange=update;seek.oninput=paint;seek.onchange=async()=>{if(busy||disposed)return;const at=frameAt(plan,Number(seek.value)),node=previewItems[at.index]?.node;if(node?.tagName==='VIDEO'){try{await seekVisual(node,(at.scene.start||0)+at.local)}catch{}}paint()};
 controls.append(start,stop,progress);panel.append(label('Proyectos guardados',projects),openProject,label('Skill',skill),label('Idea o producto',brief),label('Dirección editorial',mode),combo,label('Duración objetivo (s)',target),label('Subir fotos y clips en lote',bulk),bulkHost,auto,generate,copyPrompt,json,importPlan,downloadPlan,label('Estilo visual',preset),label('Fondo',bg),label('Texto',fg),label('Acento',accent),canvas,seek,timeline,sceneHost,add,label('Voz principal propia',audio),audioInfo,clearAudio,mixHost,label('Tempo BPM (0 = libre)',bpm),analyzeBeat,beat,label('Sonidos de transición originales',sfx),label('Subtítulos',capMode),voiceHost,srt,applySrt,clearSrt,label('Formato de exportación',format),label('Resolución (lado corto)',res),saveProject,controls,status,result);root.append(panel);refreshProjects();setForm();
 onDispose?.(()=>{disposed=true;controller?.abort();clearPreview();clearResult();setBusy(false)});
}
