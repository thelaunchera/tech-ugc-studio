// Private, local storyboard assembly. No upload or publication.
export function mountSceneSequence(host,{row,shots,getClips,readMedia,onDispose,setBusy}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const panel=el('section');panel.className='guide-shot-panel';panel.append(el('h4','Montaje de escenas'),el('p','Reproduce las tomas en orden y descarga un montaje para editar. Los originales no se modifican.'));
 const list=el('ol'),status=el('p');status.setAttribute('role','status');
 const video=el('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.style.cssText='display:block;width:100%;max-height:480px;background:#191919;border-radius:12px';
 const play=el('button','▶ Reproducir secuencia'),stop=el('button','Detener'),exportButton=el('button','Descargar montaje MP4'),originals=el('button','Descargar tomas originales');for(const b of [play,stop,exportButton,originals])b.type='button';
 const actions=el('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px';actions.append(play,stop,exportButton,originals);
 panel.append(list,actions,video,status);host.append(panel);
 let generation=0,url='',disposed=false,busy=false,abort=null;
 const sequence=()=>shots.map((shot,i)=>({shot,i,clip:getClips().find(c=>c.ClipId===row.Storyboard?.[i]?.clipId)}));
 function draw(){list.replaceChildren();for(const entry of sequence())list.append(el('li',(entry.i+1)+'. '+entry.shot+' — '+(entry.clip?'Clip asociado':'Pendiente')))}
 draw();
 function clear(){generation++;video.pause();video.onended=null;video.removeAttribute('src');video.load();if(url){URL.revokeObjectURL(url);url=''}}
 function halt(){if(abort)abort.abort();clear()}
 stop.onclick=()=>{halt();status.textContent='Secuencia detenida.'};
 async function loadAll(){const entries=sequence();if(!entries.length||entries.some(e=>!e.clip?.LocalMediaId))throw Error('Asocia un clip de video a cada escena antes de continuar.');const out=[];for(const e of entries){const blob=await readMedia(e.clip.LocalMediaId);if(!(blob instanceof Blob)||!blob.type.startsWith('video/'))throw Error('Falta el archivo de video local de la escena '+(e.i+1)+'.');out.push({...e,blob})}return out}
 function download(blob,name){const u=URL.createObjectURL(blob);const a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
 function safeName(){return String(row.Título||'montaje').replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,80)||'montaje'}
 play.onclick=async()=>{if(busy)return;clear();const ticket=generation;try{const entries=await loadAll();if(ticket!==generation||disposed)return;let i=0;const next=async()=>{if(ticket!==generation||disposed)return;if(i>=entries.length){status.textContent='Secuencia completa.';return}video.pause();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(entries[i].blob);video.src=url;status.textContent='Escena '+(i+1)+' de '+entries.length;i++;video.onended=()=>void next();try{await video.play()}catch{status.textContent+=' · Pulsa reproducir para continuar.'}};await next()}catch(e){status.textContent=e.message}};
 originals.onclick=async()=>{if(busy)return;try{const entries=await loadAll();const links=el('div');links.append(el('p','Descarga cada toma en orden y luego impórtalas en CapCut o Edits.'));for(const e of entries){const ext=e.blob.type.includes('quicktime')?'mov':e.blob.type.includes('webm')?'webm':'mp4';const b=el('button','Descargar escena '+(e.i+1));b.type='button';b.onclick=()=>download(e.blob,safeName()+'-'+String(e.i+1).padStart(2,'0')+'.'+ext);links.append(b)}panel.querySelector('.scene-downloads')?.remove();links.className='scene-downloads';panel.append(links)}catch(e){status.textContent=e.message}};
 exportButton.onclick=async()=>{
  if(busy)return;const canvas=el('canvas');const Audio=window.AudioContext||window.webkitAudioContext;
  const mime=typeof MediaRecorder!=='undefined'&&['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime||!canvas.captureStream||!Audio){status.textContent='Este navegador no permite exportar MP4 con audio. Usa Descargar tomas originales para editarlas sin perder calidad.';return}
  if(!confirm('El montaje se genera en tiempo real. Mantén el Studio abierto y la pantalla activa. Se ajustará a 720 × 1280 con bandas negras si hace falta.'))return;
  halt();busy=true;setBusy(true);play.disabled=exportButton.disabled=originals.disabled=true;const controller=new AbortController();abort=controller;let ctx,stream,recorder,source,raf=0,clipUrl='';
  const chunks=[];const renderVideo=el('video');renderVideo.playsInline=true;renderVideo.preload='auto';renderVideo.style.cssText='position:fixed;width:1px;height:1px;opacity:.01;pointer-events:none';document.body.append(renderVideo);
  const cancel=()=>{renderVideo.pause();cancelAnimationFrame(raf)};controller.signal.addEventListener('abort',cancel,{once:true});
  const waitEvent=(name,timeout=0)=>new Promise((resolve,reject)=>{let timer;const cleanup=()=>{clearTimeout(timer);renderVideo.removeEventListener(name,ok);renderVideo.removeEventListener('error',fail);controller.signal.removeEventListener('abort',fail)};const ok=()=>{cleanup();resolve()};const fail=()=>{cleanup();reject(Error('Exportación detenida o video incompatible.'))};renderVideo.addEventListener(name,ok,{once:true});renderVideo.addEventListener('error',fail,{once:true});controller.signal.addEventListener('abort',fail,{once:true});if(timeout)timer=setTimeout(fail,timeout);if(controller.signal.aborted)fail()});
  try{
   ctx=new Audio();await ctx.resume();const entries=await loadAll();if(controller.signal.aborted)throw Error('Exportación cancelada.');
   canvas.width=720;canvas.height=1280;const g=canvas.getContext('2d');const dest=ctx.createMediaStreamDestination();source=ctx.createMediaElementSource(renderVideo);source.connect(dest);
   stream=canvas.captureStream(30);for(const track of dest.stream.getAudioTracks())stream.addTrack(track);
   recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3500000,audioBitsPerSecond:128000});
   const finished=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=resolve;recorder.onerror=()=>reject(Error('El navegador no pudo codificar el montaje.'))});finished.catch(()=>{});
   const paint=()=>{g.fillStyle='#000';g.fillRect(0,0,720,1280);if(renderVideo.videoWidth&&renderVideo.videoHeight){const scale=Math.min(720/renderVideo.videoWidth,1280/renderVideo.videoHeight),w=renderVideo.videoWidth*scale,h=renderVideo.videoHeight*scale;g.drawImage(renderVideo,(720-w)/2,(1280-h)/2,w,h)}};
   for(let i=0;i<entries.length;i++){if(controller.signal.aborted)throw Error('Exportación cancelada.');if(clipUrl)URL.revokeObjectURL(clipUrl);clipUrl=URL.createObjectURL(entries[i].blob);const ready=waitEvent('loadeddata',20000);renderVideo.src=clipUrl;await ready;paint();if(i===0)recorder.start(1000);status.textContent='Exportando escena '+(i+1)+' de '+entries.length+'…';const ended=waitEvent('ended',Math.max(30000,(renderVideo.duration+20)*1000));ended.catch(()=>{});await renderVideo.play();const drawFrame=()=>{paint();raf=requestAnimationFrame(drawFrame)};drawFrame();await ended;cancelAnimationFrame(raf)}
   recorder.stop();await finished;if(controller.signal.aborted||!chunks.length)throw Error('No se generó un montaje completo.');const output=new Blob(chunks,{type:'video/mp4'});download(output,safeName()+'-montaje.mp4');status.textContent='Montaje MP4 generado. Revisa el archivo descargado antes de editar.';
  }catch(e){status.textContent=e.message||'No se pudo generar el montaje.'}
  finally{cancel();if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(t=>t.stop());source?.disconnect();if(ctx)void ctx.close();renderVideo.removeAttribute('src');renderVideo.load();renderVideo.remove();if(clipUrl)URL.revokeObjectURL(clipUrl);abort=null;busy=false;setBusy(false);play.disabled=exportButton.disabled=originals.disabled=false}
 };
 onDispose(()=>{disposed=true;halt()});
}
