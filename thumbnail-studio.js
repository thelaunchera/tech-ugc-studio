import {coverDigest,findSavedCover,nativeCoverId,uploadNativeCover,resolveCoverBlob,isCover,isThumbnailCover} from './thumbnail-media.js?v=1';
import {scorePixels} from './video-lab-effects.js?v=2';
import {openSmartCutout} from './video-lab-smart-cutout.js?v=2';

export const BRAND=['#F7F3EA','#2B2B29','#B7A999','#78825E','#D9C3A3'];
export const STYLES=['Editorial','Natural UGC','Product Campaign','Creator Diaries','Tech & Apps','Cinematic'];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
export function sampleTimes(duration,max=24){
 if(!Number.isFinite(duration)||duration<=0)return [];
 const count=Math.min(max,Math.max(1,Math.ceil(duration*2)));
 return Array.from({length:count},(_,i)=>Math.max(0,Math.min(duration-.05,duration*(i+.5)/count)));
}
export function rankFrames(frames,limit=12){
 return [...frames].filter(f=>Number.isFinite(f.score)&&Number.isFinite(f.time)).sort((a,b)=>b.score-a.score||a.time-b.time).slice(0,limit);
}
export function cropGeometry(w,h,W,H,x=.5,y=.5,zoom=1){
 const scale=Math.max(W/w,H/h)*clamp(zoom,1,3),dw=w*scale,dh=h*scale;
 return {x:(W-dw)*clamp(x,0,1),y:(H-dh)*clamp(y,0,1),w:dw,h:dh};
}
export function headlineIdeas(topic,language='en'){
 const t=String(topic||'').trim().slice(0,100);if(!t)return [];
 return language==='es'?[t,'Detrás de '+t,'Mi experiencia: '+t,'Lo que aprendí de '+t,'Un día con '+t,'Así se ve '+t]:[t,'Behind the scenes: '+t,'My experience with '+t,'What I learned: '+t,'A day with '+t,'Meet '+t];
}
export function normalizeDesign(d={}){
 return {title:String(d.title||'').slice(0,140),subtitle:String(d.subtitle||'').slice(0,90),style:STYLES.includes(d.style)?d.style:STYLES[0],color:hex(d.color,BRAND[0]),accent:hex(d.accent,BRAND[3]),font:['Georgia','Arial','system-ui'].includes(d.font)?d.font:'Georgia',size:clamp(Number(d.size)||112,42,180),x:clamp(Number.isFinite(+d.x)?+d.x:.5,0,1),y:clamp(Number.isFinite(+d.y)?+d.y:.3,.08,.85),focusX:clamp(Number.isFinite(+d.focusX)?+d.focusX:.5,0,1),focusY:clamp(Number.isFinite(+d.focusY)?+d.focusY:.5,0,1),zoom:clamp(Number(d.zoom)||1,1,3),shade:clamp(Number.isFinite(+d.shade)?+d.shade:.28,0,.8),behind:!!d.behind};
}
export function coverRecord({id,mediaId,name,project,design}){
 return {ClipId:id,LocalMediaId:mediaId,'Archivo original':name,'Título':design.title||name,'Categoría':'Cover',VaultType:'Cover',VaultProject:project||'',Notas:'Thumbnail Studio · '+design.style};
}
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function db(name,store){return new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(store))r.result.createObjectStore(store)};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function storage(name,store,key,value,remove=false){const d=await db(name,store);try{return await new Promise((resolve,reject)=>{const t=d.transaction(store,value!==undefined||remove?'readwrite':'readonly'),s=t.objectStore(store),r=remove?s.delete(key):value!==undefined?s.put(value,key):s.get(key);t.oncomplete=()=>resolve(r.result);t.onerror=t.onabort=()=>reject(t.error)})}finally{d.close()}}
const vault=(id,value,remove=false)=>storage('ugc-portfolio-media','files',id,value,remove);
const draft=(value)=>storage('ugc-thumbnail-studio','drafts','current',value);
function blobOf(canvas,type='image/png',quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.size?resolve(b):reject(Error('No se pudo crear la imagen.')),type,quality))}
function canvas(w,h){const n=el('canvas');n.width=w;n.height=h;return n}
function wait(node,event,signal){return new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);node.removeEventListener(event,ok);node.removeEventListener('error',fail);signal?.removeEventListener('abort',abort)};const ok=()=>{clean();resolve()},fail=()=>{clean();reject(Error('El formato no se pudo abrir.'))},abort=()=>{clean();reject(Error('Cancelado'))};if(signal?.aborted)return abort();node.addEventListener(event,ok,{once:true});node.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(fail,12000)})}
async function imageFrom(blob,signal){const url=URL.createObjectURL(blob);try{const img=el('img');const p=wait(img,'load',signal);img.src=url;await p;return img}finally{URL.revokeObjectURL(url)}}
export function sourceDimensions(w,h,maxEdge=4096,maxPixels=8400000){if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error('Imagen sin dimensiones');const k=Math.min(1,maxEdge/Math.max(w,h),Math.sqrt(maxPixels/(w*h)));return {width:Math.max(1,Math.floor(w*k)),height:Math.max(1,Math.floor(h*k))}}
function snapshot(node,maxEdge=4096){const {width,height}=sourceDimensions(node.videoWidth||node.naturalWidth||node.width,node.videoHeight||node.naturalHeight||node.height,maxEdge);const c=canvas(width,height),ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(node,0,0,c.width,c.height);return c}
async function fullFrame(file,time,signal){if(file.type.startsWith('image/'))return snapshot(await imageFrom(file,signal));const url=URL.createObjectURL(file),v=el('video');v.muted=true;v.playsInline=true;v.preload='auto';try{const ready=wait(v,'loadeddata',signal);v.src=url;await ready;if(Math.abs(v.currentTime-time)>.025){const p=wait(v,'seeked',signal);v.currentTime=time;await p}return snapshot(v)}finally{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}}
function score(node){const c=canvas(96,96),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(node,0,0,96,96);return scorePixels(ctx.getImageData(0,0,96,96).data)}
async function scan(file,signal,onProgress){
 if(!(file instanceof Blob)||!file.size)throw Error('Selecciona un archivo válido.');
 if(file.type.startsWith('image/')){const c=snapshot(await imageFrom(file,signal),960);return [{time:0,score:score(c),image:c}]}
 const url=URL.createObjectURL(file),v=el('video');v.muted=true;v.playsInline=true;v.preload='auto';
 try{const ready=wait(v,'loadeddata',signal);v.src=url;await ready;const times=sampleTimes(v.duration);if(!times.length)throw Error('No se pudo leer la duración del video.');const scored=[];
 for(const [i,time] of times.entries()){if(signal.aborted)throw Error('Cancelado');if(Math.abs(v.currentTime-time)>.025){const p=wait(v,'seeked',signal);v.currentTime=time;await p}scored.push({time,score:score(v)});onProgress(i+1,times.length)}
 const out=[];for(const f of rankFrames(scored,12)){if(Math.abs(v.currentTime-f.time)>.025){const p=wait(v,'seeked',signal);v.currentTime=f.time;await p}out.push({...f,image:snapshot(v,960)})}return out;
 }finally{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
function wrap(ctx,text,width){const result=[];let line='';for(const word of String(text).split(/\s+/).filter(Boolean)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){result.push(line);line=word}else line=next}if(line)result.push(line);return result}
export function paintCover(target,source,raw,cutout=null){
 const d=normalizeDesign(raw),ctx=target.getContext('2d'),W=target.width,H=target.height,k=W/1080;ctx.save();ctx.imageSmoothingQuality='high';ctx.scale(k,k);const w=1080,h=H/k;
 ctx.fillStyle=BRAND[1];ctx.fillRect(0,0,w,h);if(source){const p=cropGeometry(source.width,source.height,w,h,d.focusX,d.focusY,d.zoom);ctx.drawImage(source,p.x,p.y,p.w,p.h)}
 const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'rgba(0,0,0,'+d.shade+')');gradient.addColorStop(.52,'rgba(0,0,0,0)');gradient.addColorStop(1,'rgba(0,0,0,'+Math.min(.85,d.shade+.1)+')');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 const x=72+d.x*936,y=d.y*h;ctx.textAlign=d.x<.34?'left':d.x>.66?'right':'center';ctx.textBaseline='top';
 if(d.style==='Product Campaign'){ctx.strokeStyle=d.accent;ctx.lineWidth=3;ctx.strokeRect(40,240,1000,h-480)}
 if(d.style==='Tech & Apps'||d.style==='Creator Diaries'){ctx.fillStyle=d.accent;ctx.fillRect(72,240,120,9)}
 if(d.style==='Cinematic'){ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,0,w,140);ctx.fillRect(0,h-140,w,140)}
 const headline=d.style==='Tech & Apps'?d.title.toUpperCase():d.title;
 let size=d.size,lines;const width=Math.min(920,ctx.textAlign==='center'?2*Math.min(x,w-x):ctx.textAlign==='left'?w-x-48:x-48);
 do{ctx.font=(d.style==='Natural UGC'?'500 ':'700 ')+size+'px '+d.font;lines=wrap(ctx,headline,Math.max(100,width));if(lines.length<=4&&y+lines.length*size*1.07<h-230)break;size-=4}while(size>36);
 ctx.fillStyle=d.color;ctx.shadowColor='rgba(0,0,0,.4)';ctx.shadowBlur=12;
 lines.slice(0,5).forEach((line,i)=>ctx.fillText(line,x,y+i*size*1.06,Math.max(100,width)));ctx.shadowBlur=0;
 if(d.subtitle){ctx.font='500 36px Arial';ctx.fillText(d.subtitle,x,Math.min(h-200,y+lines.length*size*1.06+24),Math.max(100,width))}
 if(d.behind&&cutout&&source){const p=cropGeometry(source.width,source.height,w,h,d.focusX,d.focusY,d.zoom);ctx.drawImage(cutout,p.x,p.y,p.w,p.h)}
 ctx.restore();
}
export function mountThumbnailStudio(root,{data,save,onDispose=()=>{},setBusy=()=>{},initialFile=null,initialTitle='',navigate=()=>{}}){
 const panel=el('section');panel.style.cssText='display:grid;gap:12px;min-width:0';root.append(panel);panel.append(el('h3','Create Cover'),el('p','Genera portadas editoriales a partir de tus videos. El análisis visual y el render son locales; no se sube el video a una IA externa.'));
 const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');const say=t=>{if(!disposed)status.textContent=t};panel.append(status);
 let disposed=false,busy=false,abort=null,frames=[],source=null,cutout=null,design=normalizeDesign(),sourceName='',sourceFile=null,timer=null,saveQueue=Promise.resolve(),refs=[],profileList=[],selectedFrame=-1;
 const btn=(label,fn,host=panel)=>{const n=el('button',label);n.type='button';n.onclick=fn;host.append(n);return n};
 const field=(label,n,host=panel)=>{const l=el('label',label);l.append(n);host.append(l);return n};
 const select=(choices)=>{const n=el('select');for(const [v,t] of choices){const o=el('option',t);o.value=v;n.append(o)}return n};
 const upload=field('Video o fotografía',el('input'));upload.type='file';upload.accept='video/*,image/*,.mov,.mp4,.m4v,.webm';
 const clip=field('O elige del Content Vault',select([['','Seleccionar archivo'],...(data.Clips||[]).filter(c=>c.LocalMediaId).map(c=>[c.LocalMediaId,c.Título||'Archivo'])]));
 const project=field('Proyecto de producción (opcional)',select([['','Sin proyecto'],...(data.Producción||[]).map(p=>[p.Título,p.Título])]));
 const topic=field('Tema / hook del video',el('input'));topic.maxLength=140;
 const language=field('Idioma de los titulares',select([['en','English'],['es','Español']]));
 const ideas=el('div');btn('Proponer titulares',()=>{ideas.replaceChildren();for(const t of headlineIdeas(topic.value,language.value))btn(t,()=>{inputs.title.value=t;update()},ideas)});panel.append(ideas);
 const progress=el('progress');progress.hidden=true;panel.append(progress);const cancel=btn('Cancelar análisis',()=>abort?.abort());cancel.disabled=true;
 const frameGrid=el('div');frameGrid.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,120px),1fr));gap:8px;max-width:840px';panel.append(el('h4','Mejores fotogramas'),frameGrid);
 const variants=el('div');variants.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,100px),1fr));gap:8px;max-width:840px';panel.append(el('h4','Seis estilos editoriales'),variants);
 const preview=canvas(1080,1920);preview.style.cssText='width:min(100%,340px);height:auto;margin:auto;display:block;border-radius:10px;touch-action:manipulation';panel.append(el('h4','Editor de portada'),preview);
 const controls=el('div');controls.className='grid';panel.append(controls);const inputs={};
 const inp=(key,label,type,opts={})=>{const n=el('input');n.type=type;Object.assign(n,opts);inputs[key]=field(label,n,controls);n.oninput=update;return n};
 inp('title','Titular','text',{maxLength:140});inp('subtitle','Subtítulo','text',{maxLength:90});
 inputs.font=field('Tipografía',select([['Georgia','Editorial serif'],['Arial','Arial'],['system-ui','System sans']]),controls);inputs.font.onchange=update;
 inp('color','Color de letras','color');inp('accent','Color de acento','color');
 for(const [key,label,min,max,step] of [['size','Tamaño de texto',42,180,2],['x','Posición horizontal del texto',0,1,.01],['y','Posición vertical del texto',.08,.85,.01],['focusX','Encuadre horizontal',0,1,.01],['focusY','Encuadre vertical',0,1,.01],['zoom','Zoom',1,3,.01],['shade','Sombra / contraste',0,.8,.01]])inp(key,label,'range',{min:String(min),max:String(max),step:String(step)});
 const guide=field('Mostrar guías de recorte (solo preview)',el('input'));guide.type='checkbox';guide.style.width='auto';guide.checked=true;guide.onchange=redraw;
 const behind=field('Texto detrás del sujeto',el('input'));behind.type='checkbox';behind.style.width='auto';behind.onchange=()=>{design.behind=behind.checked;redraw();schedule()};
 const cut=btn('Seleccionar sujeto con Smart Cutout',async()=>{if(!source||busy)return;const selection=canvas(Math.min(source.width,576),Math.round(source.height*Math.min(source.width,576)/source.width));if(selection.width*selection.height>1024*1024){say('La imagen es demasiado alta para el modelo.');return}selection.getContext('2d').drawImage(source,0,0,selection.width,selection.height);selection.style.cssText='width:min(100%,260px);height:auto;display:block;margin:auto;cursor:crosshair';cutHost.replaceChildren(el('p','Toca sobre la persona o producto.'),selection);selection.onclick=async e=>{if(busy||disposed)return;const box=selection.getBoundingClientRect();run(true);abort=new AbortController();let model;try{model=await openSmartCutout({signal:abort.signal});if(disposed)return;cutout=model.select(selection,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);behind.checked=design.behind=true;cutHost.replaceChildren();redraw();schedule();say('Recorte aplicado.')}catch(err){say(err.message+' Puedes continuar sin recorte.')}finally{model?.close();abort=null;run(false)}}});const cutHost=el('div');panel.append(cutHost);
 const brand=el('details');brand.append(el('summary','Brand profiles & Inspiration'));panel.append(brand);
 const profile=field('Perfil de marca',select([['','Dailin Creates UGC']]),brand);const profileName=field('Nombre de nuevo perfil',el('input'),brand);profileName.maxLength=60;
 btn('Guardar perfil de colores y tipografía',()=>{const name=profileName.value.trim();if(!name)return say('Escribe un nombre para el perfil.');profileList=[...profileList.filter(p=>p.name!==name),{name,color:design.color,accent:design.accent,font:design.font}].slice(-12);fillProfiles();profile.value=name;schedule();say('Perfil guardado en el borrador local.')},brand);
 profile.onchange=()=>{const p=profileList.find(p=>p.name===profile.value)||{color:BRAND[0],accent:BRAND[3],font:'Georgia'};design=normalizeDesign({...design,...p});fillInputs();redraw();schedule()};
 const ref=field('Referencias visuales (hasta 4 fotos)',el('input'),brand);ref.type='file';ref.accept='image/*';ref.multiple=true;const refGrid=el('div');refGrid.className='grid';brand.append(refGrid);
 const refUrls=new Set();function drawRefs(){for(const url of refUrls)URL.revokeObjectURL(url);refUrls.clear();refGrid.replaceChildren();refs.forEach((b,i)=>{const host=el('div'),img=el('img');const u=URL.createObjectURL(b);refUrls.add(u);img.src=u;img.alt='Referencia '+(i+1);img.style.cssText='width:100%;max-height:150px;object-fit:contain';host.append(img);btn('Quitar',()=>{refs.splice(i,1);drawRefs();schedule()},host);refGrid.append(host)})}
 ref.onchange=async()=>{try{for(const file of [...ref.files].slice(0,4-refs.length)){if(disposed)return;refs.push(await blobOf(snapshot(await imageFrom(file),480),'image/jpeg',.8))}drawRefs();schedule();say('Referencias guardadas para comparar visualmente.')}catch(e){say(e.message)}};
 const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px';panel.append(el('h4','Instagram grid preview'),el('p','Simulación con portadas del calendario privado, no del perfil real. El recorte mostrado es orientativo.'),grid);
 const gridUrls=new Set();let gridSeq=0;
 async function drawGrid(){const seq=++gridSeq;for(const u of gridUrls)URL.revokeObjectURL(u);gridUrls.clear();grid.replaceChildren();const first=canvas(360,480);if(source){const full=canvas(360,640);paintCover(full,source,design,cutout);first.getContext('2d').drawImage(full,0,80,360,480,0,0,360,480)}first.style.cssText='width:100%;background:#ddd';grid.append(first);
 const rows=(data.Calendario||[]).filter(p=>String(p.Plataforma).toLowerCase()==='instagram').sort((a,b)=>String(b.Fecha||'').localeCompare(String(a.Fecha||''))).slice(0,8);for(let i=0;i<8;i++){const box=el('div');box.style.cssText='aspect-ratio:3/4;background:#e8e3db;display:grid;place-items:center;overflow:hidden;font-size:10px;text-align:center';const p=rows[i];box.textContent=p?.Tema||'';grid.append(box);const c=(data.Clips||[]).find(c=>c.ClipId===p?.CoverClipId);if(c?.LocalMediaId)try{const b=await resolveCoverBlob(c,vault);if(disposed||seq!==gridSeq)return;if(b instanceof Blob&&b.type.startsWith('image/')){const u=URL.createObjectURL(b);gridUrls.add(u);const img=el('img');img.src=u;img.alt=p.Tema||'Cover';img.style.cssText='width:100%;height:100%;object-fit:cover';box.replaceChildren(img)}}catch{}}}
 const output=el('div');panel.append(output);
 async function exportBlob(){if(!source)throw Error('Selecciona un fotograma primero.');const full=canvas(1080,1920);paintCover(full,source,design,cutout);return blobOf(full)}
 function filename(){return (design.title||sourceName||'cover').replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)+'.png'}
 const dl=btn('Descargar PNG · 1080 × 1920',async()=>{try{const blob=await exportBlob();if(disposed)return;const u=URL.createObjectURL(blob),a=el('a');a.href=u;a.download=filename();output.replaceChildren(a);a.textContent='Abrir / guardar PNG';a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);say('PNG creado. Usa el enlace para guardarlo si el navegador no descarga automáticamente.')}catch(e){say(e.message)}});
 btn('Compartir / guardar en iPhone',async()=>{try{const b=await exportBlob(),f=new File([b],filename(),{type:'image/png'});if(!navigator.canShare?.({files:[f]}))throw Error('Usa Descargar PNG.');await navigator.share({files:[f],title:design.title||'Cover'})}catch(e){if(e.name!=='AbortError')say(e.message)}});
 const calendar=field('Vincular a publicación del calendario (opcional)',select([['','No vincular'],...(data.Calendario||[]).map((p,i)=>[String(i),(p.Fecha||'')+' · '+(p.Tema||'')+' · '+(p.Plataforma||'')])]));
 async function syncCover(row){if(nativeCoverId(row))return true;const b=await vault(row.LocalMediaId);if(!(b instanceof Blob))throw Error('Abre el dispositivo donde se creó esta portada para sincronizarla.');const checksum=await coverDigest(b);if(row.CoverChecksum&&row.CoverChecksum!==checksum)throw Error('La copia local cambió; vuelve a exportar la portada.');const receipt=await uploadNativeCover(b,row['Archivo original'],{digest:checksum});if(disposed)return false;const old=data.Clips;const current=(old||[]).find(c=>c.ClipId===row.ClipId&&c.LocalMediaId===row.LocalMediaId);if(!current)throw Error('No se encontró el registro local; conserva tu copia.');data.Clips=old.map(c=>c===current?{...c,NativeMediaId:receipt.mediaId,CoverChecksum:receipt.checksum}:c);if(!save()){data.Clips=old;throw Error('El archivo privado existe pero el vínculo no se guardó. Reintenta sin duplicar el archivo.')}return true}
 const pending=field('Portadas locales pendientes de sincronizar',select([['','Seleccionar portada']]));
 function refreshPending(){const current=pending.value;pending.replaceChildren();for(const [v,t] of [['','Seleccionar portada'],...(data.Clips||[]).filter(c=>isThumbnailCover(c)&&c.LocalMediaId&&!nativeCoverId(c)).map(c=>[c.ClipId,c.Título||'Cover'])]){const o=el('option',t);o.value=v;pending.append(o)}pending.value=current||''}
 refreshPending();
 btn('Sincronizar portada pendiente',async()=>{if(busy||!pending.value)return;const row=(data.Clips||[]).find(c=>c.ClipId===pending.value);if(!row)return;run(true);try{say('Guardando y verificando copia privada…');if(await syncCover(row)){say('Copia privada verificada. El vínculo se guardó localmente y está en cola de sincronización.');refreshPending();void drawGrid()}}catch(e){say(e.message)}finally{run(false)}});
 btn('Guardar portada en Content Vault',async()=>{if(busy)return;run(true);let id;try{const b=await exportBlob();const checksum=await coverDigest(b);if(disposed)return;const name=filename(),p=calendar.value!==''?(data.Calendario||[])[Number(calendar.value)]:null,projectName=p?(p.ProductionTitle||p.Tema):project.value;const old=data.Clips,oldCal=data.Calendario;let record=findSavedCover(old,checksum,projectName);if(!record){id='clip-'+crypto.randomUUID();await vault(id,new File([b],name,{type:'image/png'}));if(disposed){await vault(id,undefined,true);return}record={...coverRecord({id:crypto.randomUUID(),mediaId:id,name,project:projectName,design}),CoverChecksum:checksum};data.Clips=[...(old||[]),record]}else if(!nativeCoverId(record)){await vault(record.LocalMediaId,new File([b],name,{type:'image/png'}))}
 if(p)data.Calendario=oldCal.map(x=>x===p?{...x,CoverClipId:record.ClipId}:x);
 if(!save()){if(old===undefined)delete data.Clips;else data.Clips=old;if(oldCal===undefined)delete data.Calendario;else data.Calendario=oldCal;if(id)await vault(id,undefined,true);throw Error('No se guardó el registro. Descarga la portada como respaldo.')}
 refreshPending();say('Portada guardada localmente. Verificando copia privada…');try{if(await syncCover(record)){say('Portada guardada y copia privada verificada. Vínculo en cola de sincronización.');refreshPending()}}catch(e){say('Portada guardada localmente. '+e.message)}void drawGrid()}catch(e){say(e.message)}finally{run(false)}});
 btn('Abrir Content Vault',()=>navigate('Clips'));btn('Abrir calendario',()=>navigate('Calendario'));
 function run(v){if(disposed)return;busy=v;setBusy(v);for(const n of panel.querySelectorAll('input,select,button'))n.disabled=v;cancel.disabled=!v||!abort}
 function fillInputs(){for(const [key,n] of Object.entries(inputs))n.value=String(design[key]);behind.checked=design.behind}
 function fillProfiles(){profile.replaceChildren(...[["","Dailin Creates UGC"],...profileList.map(p=>[p.name,p.name])].map(([v,t])=>{const o=el('option',t);o.value=v;return o}))}
 function redraw(){paintCover(preview,source,design,cutout);if(guide.checked){const c=preview.getContext('2d');c.save();c.strokeStyle='#fff';c.setLineDash([6,5]);c.lineWidth=2;c.strokeRect(2,240,preview.width-4,1440);c.strokeStyle='#F2D85B';c.strokeRect(40,420,preview.width-80,1080);c.restore()}drawVariants();void drawGrid()}
 function drawVariants(){variants.replaceChildren();for(const [i,style] of STYLES.entries()){const b=el('button');b.type='button';b.style.cssText='padding:4px;min-width:0;max-width:190px;width:100%;font-size:11px;overflow-wrap:anywhere;justify-self:start';b.setAttribute('aria-pressed',String(style===design.style));const c=canvas(360,640),next=variant(style,i);paintCover(c,source,next,cutout);c.style.cssText='width:100%;height:auto;display:block';b.append(c,el('span',style));b.onclick=()=>{if(busy||disposed)return;design=next;fillInputs();redraw();schedule()};variants.append(b)}}
 function variant(style,i){return normalizeDesign({...design,style,font:i===0||i===2||i===5?'Georgia':'Arial',size:[132,90,108,120,115,98][i],y:[.22,.65,.3,.18,.28,.69][i],x:[.5,.5,.5,.2,.5,.5][i],shade:[.24,.35,.3,.16,.35,.42][i]})}
 function update(){design=normalizeDesign({...design,...Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.type==='range'?Number(n.value):n.value]))});redraw();schedule()}
 function showFrames(){frameGrid.replaceChildren();frames.forEach((f,i)=>{const b=el('button');b.type='button';b.style.cssText='padding:4px;min-width:0;width:100%;max-width:160px;justify-self:start;font-size:11px';b.setAttribute('aria-pressed',String(i===selectedFrame));const c=canvas(480,640),p=cropGeometry(f.image.width,f.image.height,480,640),ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(f.image,p.x,p.y,p.w,p.h);c.style.cssText='width:100%;height:auto;display:block;border-radius:5px';b.append(c,el('span',f.time.toFixed(1)+' s'));b.onclick=async()=>{if(busy||disposed||i===selectedFrame)return;abort=new AbortController();run(true);try{if(!sourceFile)throw Error('Selecciona de nuevo el archivo original.');const full=await fullFrame(sourceFile,f.time,abort.signal);if(disposed)return;selectedFrame=i;source=full;cutout=null;design.behind=false;behind.checked=false;showFrames();redraw();schedule();say('Fotograma seleccionado · '+full.width+' × '+full.height+' px de origen.')}catch(e){say(e.message)}finally{abort=null;run(false)}};frameGrid.append(b)})}
 async function open(file,title=''){if(busy||!file)return;abort=new AbortController();run(true);progress.hidden=false;try{const next=await scan(file,abort.signal,(i,n)=>{progress.max=n;progress.value=i;say('Analizando fotogramas '+i+'/'+n)});if(disposed)return;const full=await fullFrame(file,next[0].time,abort.signal);if(disposed)return;frames=next;selectedFrame=0;source=full;sourceFile=file;cutout=null;sourceName=file.name||'video';design=normalizeDesign({...design,title:title||topic.value||design.title||sourceName.replace(/\.[^.]+$/,''),behind:false});topic.value=title||topic.value;fillInputs();showFrames();redraw();schedule();say(next.length+' fotogramas seleccionados. Origen del fotograma elegido: '+source.width+' × '+source.height+' px. Elige tu favorito.')}catch(e){say(e.message)}finally{abort=null;progress.hidden=true;run(false)}}
 upload.onchange=()=>void open(upload.files?.[0]);clip.onchange=async()=>{if(!clip.value)return;try{const row=(data.Clips||[]).find(c=>c.LocalMediaId===clip.value);const b=isCover(row)?await resolveCoverBlob(row,vault):await vault(clip.value);if(!(b instanceof Blob))throw Error('Archivo no disponible en este dispositivo.');await open(b,row?.Título)}catch(e){say(e.message)}};
 function schedule(){clearTimeout(timer);timer=setTimeout(persist,600)}
 function persist(){clearTimeout(timer);timer=null;const s=source,c=cutout,record={design:{...design},sourceName,topic:topic.value,project:project.value,language:language.value,profiles:[...profileList],refs:[...refs]};saveQueue=saveQueue.catch(()=>{}).then(async()=>{record.source=s?await blobOf(s):null;record.cutout=c?await blobOf(c):null;await draft(record)}).catch(()=>say('No se pudo guardar el borrador local. Descarga la portada.'))}
 for(const n of [topic,project,language])n.addEventListener('change',schedule);
 onDispose(()=>{if(timer)persist();disposed=true;abort?.abort();setBusy(false);for(const u of [...gridUrls,...refUrls])URL.revokeObjectURL(u);gridSeq++});
 fillInputs();redraw();run(true);
 void (async()=>{try{const old=await draft();if(disposed)return;if(old){profileList=Array.isArray(old.profiles)?old.profiles:[];refs=Array.isArray(old.refs)?old.refs:[];fillProfiles();drawRefs();if(!initialFile){design=normalizeDesign(old.design);sourceName=old.sourceName||'';topic.value=old.topic||'';project.value=old.project||'';language.value=old.language||'en';if(old.source){source=snapshot(await imageFrom(old.source));frames=[{time:0,score:score(source),image:snapshot(source,960)}];selectedFrame=0;showFrames()}if(old.cutout)cutout=snapshot(await imageFrom(old.cutout));if(disposed)return;fillInputs();redraw();say('Borrador local recuperado.')}}}catch{say('No se pudo recuperar el borrador local.')}finally{if(!disposed)run(false)}if(initialFile&&!disposed)await open(initialFile,initialTitle)})();
}
