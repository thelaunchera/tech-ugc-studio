import {creatorPublicationPanel} from './creator-publication.js';
import {renderPortfolioPage,bindPortfolioVideo,bindPortfolioMotion,playPortfolioText} from "./portfolio-public.js";
export function portfolioEditor(root,{mediaClient=null,vaultClips=[],legacyOnly=false}={}){
const key='ugc-portfolio-draft-v1';
const defaults={name:'',headline:'Making tech feel human.',about:'Screen-led product demos, practical tutorials and creative technology storytelling.',services:'App demos\nUGC videos\nCreative workflows',contact:'',email:'',instagram:'',tiktok:'',youtube:'',linkedin:'',cta:'Let’s work together',showSocial:true,showInquiry:true,showMediaKit:false,showRates:false,showStats:false,formats:'Short-form UGC videos\nScreen-recorded app demos\nVoiceover tutorials',rates:'UGC video (15–30s): from $125\nApp demo (30–60s): from $175\n3-video package: from $350',terms:'Usage rights, exclusivity and additional revisions quoted separately.',stats:'',statsPeriod:'',photo:'',items:[],showAbout:true,showServices:true,showWork:true,showContact:true,backgroundColor:'#FAF8F3',textColor:'#191919',accentColor:'#315887',cardColor:'#FFFFFF',titleFont:'Georgia',bodyFont:'System',headingSize:'56',servicesHeading:'Making digital feel personal.',servicesIntro:'Clear, creative content that helps people see what technology can do for them.',workHeading:'Ideas worth showing.',workIntro:'A curated collection of demos, creative workflows and thoughtful digital stories.',contactFormTitle:'Tell me about your project.',contactFormIntro:'A few details help me understand the scope, goals and timeline.'};
let draft;try{draft={...defaults,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{draft={...defaults}}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const safe=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:''}catch{return ''}};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const socialHosts={instagram:['instagram.com','www.instagram.com'],tiktok:['tiktok.com','www.tiktok.com'],youtube:['youtube.com','www.youtube.com'],linkedin:['linkedin.com','www.linkedin.com']};
const socialURL=(k,v)=>{const url=safe(v);return url&&socialHosts[k].includes(new URL(url).hostname)?url:''};
const emailOK=v=>/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(String(v||'').trim());
const socialHTML=()=>Object.entries({instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',linkedin:'LinkedIn'}).map(([k,label])=>socialURL(k,draft[k])?'<a class="social" href="'+esc(socialURL(k,draft[k]))+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':'').join(' ');
const kitHTML=()=>{if(!draft.showMediaKit)return '';const parts=[['Collaboration formats',draft.formats],['Rates',draft.showRates?draft.rates:''],['Audience & performance',draft.showStats&&String(draft.statsPeriod||'').trim()?draft.stats:''],['Collaboration terms',draft.terms]].filter(([,v])=>String(v||'').trim());return '<section id="media-kit"><h2>Media Kit</h2>'+parts.map(([label,value])=>'<h3>'+label+'</h3><p>'+esc(value)+'</p>'+(label==='Audience & performance'?'<small>Reporting period: '+esc(draft.statsPeriod)+'</small>':'')).join('')+'</section>'};

const color=(value,backup)=>/^#[0-9a-fA-F]{6}$/.test(String(value||''))?value:backup;
const font=(value)=>({Georgia:'Georgia,serif',System:'system-ui,sans-serif',Arial:'Arial,sans-serif',Verdana:'Verdana,sans-serif'})[value]||'system-ui,sans-serif';
const appearance=()=>'<style>body{background:'+color(draft.backgroundColor,'#FAF8F3')+'!important;color:'+color(draft.textColor,'#191919')+'!important;font-family:'+font(draft.bodyFont)+'!important}h1,h2,h3{font-family:'+font(draft.titleFont)+'!important}h1{font-size:clamp(36px,7vw,'+(Math.min(80,Math.max(24,Number(draft.headingSize)||56)))+'px)!important}article{background:'+color(draft.cardColor,'#FFFFFF')+'!important}a{color:'+color(draft.accentColor,'#315887')+'!important}</style>';

const html=(preview=false,local={},interactive=false)=>renderPortfolioPage(draft,{preview,local,interactive});
const panel=el('section');panel.className='portfolio-main';root.append(panel);
let currentTab='inicio',autosaveTimer=0,saveState;
const scheduleSave=()=>{
 if(saveState)saveState.textContent='Guardando borrador local…';
 clearTimeout(autosaveTimer);
 autosaveTimer=setTimeout(()=>{if(save()){if(saveState)saveState.textContent='✓ Guardado en este dispositivo'}else if(saveState)saveState.textContent='No se pudo guardar: descarga un respaldo'},400);
};
window.addEventListener('pagehide',()=>{clearTimeout(autosaveTimer);save()},{once:true});
panel.addEventListener('input',scheduleSave);
panel.addEventListener('change',scheduleSave);
panel.addEventListener('click',e=>{if(e.target.closest('button'))scheduleSave()});

const save=()=>{try{localStorage.setItem(key,JSON.stringify(draft));return true}catch{alert('No se pudo guardar el borrador');return false}};
const field=(parent,label,obj,k,multi=false)=>{const l=el('label',label),i=el(multi?'textarea':'input');i.value=obj[k]||'';i.oninput=()=>{if(obj[k]!==i.value&&'approved'in obj){obj.approved=false;const check=parent.querySelector('input[data-approval]');if(check)check.checked=false}obj[k]=i.value};l.append(i);parent.append(l)};
const db=()=>new Promise((resolve,reject)=>{const req=indexedDB.open('ugc-portfolio-media',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
const media=async(id,file)=>{const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('files',file?'readwrite':'readonly');const req=file?tx.objectStore('files').put(file,id):tx.objectStore('files').get(id);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}};
const previewObservers=new Set();const previews=new Set();const presentationUrls=new Set();let activeEditorVideo=null;
const clearPresentation=()=>{for(const url of presentationUrls)URL.revokeObjectURL(url);presentationUrls.clear()};const clearPreviews=()=>{for(const observer of previewObservers)observer.disconnect();previewObservers.clear();for(const node of panel.querySelectorAll('video')){node.pause();node.removeAttribute('src');node.load()}activeEditorVideo=null;for(const frame of panel.querySelectorAll('iframe'))frame.removeAttribute('srcdoc');clearPresentation();for(const url of previews)URL.revokeObjectURL(url);previews.clear()};
const asDataURL=blob=>new Promise((resolve,reject)=>{
 const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('No se pudo leer el archivo local'));reader.readAsDataURL(blob);
});
const readLocal=async({approvedOnly=false,maxBytes=14*1024*1024,objectUrls=false}={})=>{
 const local={};let total=0;
 const refs=[[draft.photoFile,'profile'],...draft.items.filter(x=>!approvedOnly||x.approved).flatMap(x=>[[x.photoFile,x.photoFile],[x.videoFile,x.videoFile]])];
 for(const [id,key] of refs){
  if(!id||local[key])continue;
  const file=await media(id);
  if(!(file instanceof Blob))throw Error('Archivo local no encontrado. Revisa tu respaldo antes de continuar.');
  if(objectUrls){
   const url=URL.createObjectURL(file);presentationUrls.add(url);local[key]=url;
  }else{
   total+=file.size;
   if(total>maxBytes)throw Error('La descarga HTML admite hasta 14 MB en archivos locales. Para videos grandes hará falta almacenamiento publicado autorizado.');
   const url=await asDataURL(file);
   if(!/^data:(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|quicktime|webm));base64,/i.test(url))throw Error('Formato multimedia no compatible con la exportación.');
   local[key]=url;
  }
 }
 return local;
};
const motionControls=(parent,obj,k,target)=>{const panel=el('details');panel.className='portfolio-design';panel.append(el('summary','Motion Studio · efectos'));const options=[['','Sin movimiento'],['fade','Fade in'],['rise','Scroll reveal'],['mask','Reveal mask'],['scale','Soft scale'],['depth','Reactive depth'],['parallax','Parallax'],['touch','Touch response'],...(k==='headline'?[['typewriter','Typewriter'],['scramble','Scramble text']]:[])];const select=el('select');for(const [value,label] of options){const op=el('option',label);op.value=value;select.append(op)}select.value=obj[k+'Motion']||'';const label=el('label','Efecto');label.append(select);panel.append(label);select.onchange=()=>{obj[k+'Motion']=select.value;save()};for(const [suffix,title,min,max,step,initial] of [['MotionDuration','Duración (ms)',200,2000,100,900],['MotionIntensity','Intensidad',1,30,1,15]]){const l=el('label',title),input=el('input');input.type='range';input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(obj[k+suffix]||initial);const value=el('span',' · '+input.value);l.append(value,input);input.oninput=()=>{obj[k+suffix]=Number(input.value);value.textContent=' · '+input.value};input.onchange=()=>save();panel.append(l)}const test=el('button','Probar efecto');test.type='button';test.onclick=()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const n=target();if(!n||!select.value)return;if(['typewriter','scramble'].includes(select.value)){playPortfolioText(n,select.value,Number(obj[k+'MotionDuration'])||900);return}const d=Number(obj[k+'MotionIntensity'])||15;const frames=select.value==='touch'?[{scale:1},{scale:.98},{scale:1}]:select.value==='mask'?[{clipPath:'inset('+d+'% 0 0 0)',opacity:.4},{clipPath:'inset(0 0 0 0)',opacity:1}]:select.value==='scale'?[{transform:'scale('+(1-d/100)+')',opacity:.5},{transform:'scale(1)',opacity:1}]:['rise','depth','parallax'].includes(select.value)?[{transform:'translateY('+d+'px)',opacity:.35},{transform:'translateY(0)',opacity:1}]:[{opacity:.2},{opacity:1}];n.animate?.(frames,{duration:Number(obj[k+'MotionDuration'])||900,easing:'cubic-bezier(.22,.66,.25,1)'})};panel.append(test);
 const categoryMap={'':'Todas',fade:'Entrada',rise:'Entrada',mask:'Entrada',scale:'Entrada',depth:'Interactivo',parallax:'Interactivo',touch:'Interactivo',typewriter:'Texto',scramble:'Texto'};
 const filter=el('div');filter.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:12px 0';const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:8px';const tiles=[];let category='Todas';
 const sync=()=>{for(const tile of tiles){const active=tile.value===select.value;tile.button.setAttribute('aria-pressed',String(active));tile.button.style.borderColor=active?'#315887':'#d8dfe5';tile.button.style.background=active?'#e2ebf8':'var(--card,#fff)';tile.button.style.color='#191919';tile.box.hidden=category!=='Todas'&&categoryMap[tile.value]!==category;}};const previous=select.onchange;select.onchange=()=>{previous();sync()};
 for(const cat of [...new Set(['Todas',...options.filter(([value])=>value).map(([value])=>categoryMap[value])])]){const b=el('button',cat);b.type='button';b.style.cssText='min-height:44px;padding:7px 12px;border-radius:99px';b.setAttribute('aria-pressed',String(cat===category));b.onclick=()=>{category=cat;for(const other of filter.children)other.setAttribute('aria-pressed',String(other===b));sync()};filter.append(b)}
 for(const [value,name] of options){const box=el('div');box.style.cssText='min-width:0;border:1px solid #dce3e7;border-radius:12px;padding:6px';const button=el('button');button.type='button';button.style.cssText='display:block;width:100%;min-height:96px;padding:7px;border:2px solid #d8dfe5;border-radius:9px';const art=el('div');art.style.cssText='height:58px;border-radius:6px;background:#c9e1f2;display:grid;place-items:center;overflow:hidden;margin-bottom:7px';const sample=el('span',value==='typewriter'||value==='scramble'?'Ideas → Impact':value==='touch'?'◉':value?'✦':'—');sample.style.cssText='display:block;font:600 17px Georgia,serif;color:#191919';art.append(sample);button.append(art,el('span',name));button.onclick=()=>{select.value=value;select.onchange()};const play=el('button','▶ Vista previa');play.type='button';play.style.cssText='width:100%;min-height:44px;margin-top:4px;font-size:12px';play.disabled=!value;play.setAttribute('aria-label','Previsualizar '+name);play.onclick=()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;sample.getAnimations?.().forEach(a=>a.cancel());const duration=Number(obj[k+'MotionDuration'])||900;if(value==='typewriter'||value==='scramble'){playPortfolioText(sample,value,duration);return}const d=Number(obj[k+'MotionIntensity'])||15;const frames=value==='mask'?[{clipPath:'inset('+d+'% 0 0 0)',opacity:.4},{clipPath:'inset(0 0 0 0)',opacity:1}]:value==='scale'?[{transform:'scale(.65)',opacity:.5},{transform:'scale(1)',opacity:1}]:value==='touch'?[{transform:'scale(1)'},{transform:'scale(.8)'},{transform:'scale(1)'}]:['depth','parallax','rise'].includes(value)?[{transform:'translateY('+d+'px)',opacity:.35},{transform:'translateY(0)',opacity:1}]:[{opacity:.2},{opacity:1}];sample.animate?.(frames,{duration,easing:'cubic-bezier(.22,.66,.25,1)'})};box.append(button,play);grid.append(box);tiles.push({value,button,box})}
 panel.insertBefore(filter,label);panel.insertBefore(grid,label);sync();parent.append(panel)};
 const picker=(parent,obj,k,video=false)=>{
 const zone=el('div');zone.className='ugc-upload';
 const title=el('strong',video?'Video del proyecto':'Foto desde tu dispositivo');
 const input=el('input');input.type='file';input.accept=video?'video/mp4,video/quicktime':'image/jpeg,image/png,image/webp,image/heic,image/heif';
 input.setAttribute('aria-label',video?'Subir video desde mi dispositivo':'Subir foto desde mi dispositivo');
 const instruction=el('p',video?'Sube un MP4 o MOV desde tu iPhone. Se reproducirá con controles en la vista previa.':'Sube una foto desde Fotos o Archivos. Se ajustará sin deformarse.');
 instruction.className='muted';
 const status=el('p',obj[k+'File']?'Archivo guardado: '+(obj[k+'Name']||'seleccionado'):'Todavía no has subido un archivo.');
 status.className='ugc-upload-status';
 const visual=el('div');visual.className='ugc-media-preview';
 zone.append(title,instruction,input,status,visual);
 const settings=el('details');settings.className='portfolio-design';settings.append(el('summary','Tamaño, encuadre y bordes'));
 const format=el('select');for(const [value,label] of [['original','Original (sin recorte)'],['1:1','Cuadrado 1:1'],['4:5','Retrato 4:5'],['9:16','Vertical 9:16'],['16:9','Horizontal 16:9']]){const option=el('option',label);option.value=value;format.append(option)}
 format.value=obj[k+'Format']||'original';
 const formatLabel=el('label','Proporción');formatLabel.append(format);settings.append(formatLabel);
 const refreshMedia=()=>{const f=obj[k+'Format']||'original',ratio={'1:1':'1 / 1','4:5':'4 / 5','9:16':'9 / 16','16:9':'16 / 9'}[f];visual.style.width=(obj[k+'Width']??100)+'%';visual.style.marginInline=obj[k+'Align']==='left'?'0 auto':obj[k+'Align']==='right'?'auto 0':'auto';visual.style.aspectRatio=ratio||'auto';visual.style.overflow='hidden';visual.style.borderRadius=(obj[k+'Radius']??8)+'px';visual.style.boxShadow='0 8px 24px rgba(25,25,25,'+((obj[k+'Shadow']??0)/100)+')';const n=visual.firstElementChild;if(n){n.style.width='100%';n.style.height=ratio?'100%':'auto';n.style.maxHeight='none';n.style.objectFit=ratio?'cover':'contain';n.style.objectPosition=(obj[k+'X']??50)+'% '+(obj[k+'Y']??50)+'%';if(!video){n.style.transform='scale('+((obj[k+'Zoom']??100)/100)+')';n.style.transformOrigin=n.style.objectPosition}}};
 const setMedia=(suffix,value)=>{obj[k+suffix]=value;refreshMedia();save()};
 format.onchange=()=>setMedia('Format',format.value);
 for(const [suffix,label,min,max,initial] of [['Width','Ancho (%)',30,100,100],['Radius','Bordes redondeados',0,40,8],['Shadow','Sombra (%)',0,35,0],['X','Posición horizontal',0,100,50],['Y','Posición vertical',0,100,50],...(!video?[['Zoom','Zoom (%)',100,200,100]]:[])]){const l=el('label'),range=el('input');range.type='range';range.min=String(min);range.max=String(max);range.value=String(obj[k+suffix]??initial);const caption=el('span',label+' · '+range.value);l.append(caption,range);range.oninput=()=>{obj[k+suffix]=Number(range.value);caption.textContent=label+' · '+range.value;refreshMedia()};range.onchange=()=>save();settings.append(l)}
 const align=el('select');for(const [value,label] of [['left','Izquierda'],['center','Centro'],['right','Derecha']]){const op=el('option',label);op.value=value;align.append(op)}align.value=obj[k+'Align']||'center';align.onchange=()=>setMedia('Align',align.value);const alignLabel=el('label','Alineación');alignLabel.append(align);settings.append(alignLabel);zone.append(settings);motionControls(zone,obj,k,()=>visual);
 if(video){
 const playback=el('details');playback.className='portfolio-design';playback.append(el('summary','Reproducción y duración'));
 const duration=el('p','Duración: carga un video para conocerla.');playback.append(duration);
 const applyPlayback=()=>{const n=visual.querySelector('video');if(!n)return;n.dataset.clipStart=String(obj.videoStart||0);n.dataset.clipEnd=String(obj.videoEnd||0);n.muted=!!obj.videoMuted||!!obj.videoAutoplay;n.loop=!!obj.videoLoop;n.autoplay=!!obj.videoAutoplay;bindPortfolioVideo(n)};
 const times={};for(const [key,label] of [['videoStart','Inicio (segundos)'],['videoEnd','Final (segundos; vacío = completo)']]){const l=el('label',label),input=el('input');input.type='number';input.min='0';input.step='0.1';input.value=obj[key]||'';times[key]=input;l.append(input);playback.append(l);input.onchange=()=>{const start=Number(times.videoStart.value||0),end=Number(times.videoEnd.value||0),n=visual.querySelector('video');if(start<0||end<0||(end&&end<=start)||(n&&Number.isFinite(n.duration)&&(start>=n.duration||end>n.duration))){alert('Selecciona un intervalo válido dentro del video.');input.value=obj[key]||'';return}obj.videoStart=start;obj.videoEnd=end;applyPlayback();if(n)n.currentTime=start;save()}}
 for(const [key,label] of [['videoMuted','Silenciar por defecto'],['videoLoop','Repetir video'],['videoAutoplay','Reproducción automática sin sonido']]){const l=el('label',label),input=el('input');input.type='checkbox';input.style.width='auto';input.checked=!!obj[key];input.onchange=()=>{obj[key]=input.checked;applyPlayback();save()};l.prepend(input);playback.append(l)}
 const reset=el('button','Restaurar duración original');reset.type='button';reset.onclick=()=>{obj.videoStart=0;obj.videoEnd=0;times.videoStart.value='';times.videoEnd.value='';applyPlayback();const n=visual.querySelector('video');if(n)n.currentTime=0;save()};playback.append(reset);zone.append(playback);
 const observer=new MutationObserver(()=>{const n=visual.querySelector('video');if(!n)return;applyPlayback();const update=()=>{if(Number.isFinite(n.duration)){duration.textContent='Duración original: '+n.duration.toFixed(1)+' s';times.videoStart.max=String(n.duration);times.videoEnd.max=String(n.duration)}};n.addEventListener('loadedmetadata',update,{once:true});update()});observer.observe(visual,{childList:true});
 }

 input.onchange=async()=>{
  const file=input.files?.[0];if(!file)return;
  const allowed=video?['video/mp4','video/quicktime']:['image/jpeg','image/png','image/webp','image/heic','image/heif'];
  if(!allowed.includes(file.type)){status.textContent='Formato no admitido. Usa '+(video?'MP4 o MOV.':'JPG, PNG, WebP o HEIC.');return}
  if(file.size>35*1024*1024){status.textContent='Este archivo supera los 35 MB del editor local. Comprime el video antes de subirlo.';return}
  status.textContent='Guardando archivo en este dispositivo…';
  try{
   const id=crypto.randomUUID(),before={...obj};await media(id,file);
   obj[k+'File']=id;obj[k+'Name']=file.name;delete obj[k];if(video){obj.videoStart=0;obj.videoEnd=0;}
   if('approved'in obj)obj.approved=false;
   if(!save()){Object.keys(obj).forEach(key=>delete obj[key]);Object.assign(obj,before);throw Error('No se pudo guardar el borrador')}
   draw();
  }catch(e){status.textContent='Error al subir: '+e.message}
 };
 if(mediaClient && typeof mediaClient.list==='function' && typeof mediaClient.download==='function'){
  const library=el('details');library.className='portfolio-design';
  library.append(el('summary','Elegir de mi biblioteca'));
  const feedback=el('p','Abre la biblioteca para ver tus archivos.');feedback.setAttribute('role','status');
  const results=el('div');results.style.cssText='display:grid;gap:8px;min-width:0';
  const more=el('button','Cargar más');more.type='button';more.hidden=true;
  const cancel=el('button','Cancelar');cancel.type='button';cancel.hidden=true;
  let offset=0,loaded=false,busy=false,controller=null;
  const allowed=video?['video/mp4','video/quicktime']:['image/jpeg','image/png','image/webp'];
  async function loadPage(){
   if(busy)return;busy=true;more.disabled=true;
   controller=new AbortController();cancel.hidden=false;feedback.textContent='Cargando biblioteca…';
   try{
    const page=await mediaClient.list({offset,signal:controller.signal});
    if(!zone.isConnected||controller.signal.aborted)return;
    for(const item of page.items.filter(m=>allowed.includes(m.mimeType))){
     const row=el('div');row.style.cssText='display:grid;gap:5px;padding:10px;border:1px solid #c6d9e6;border-radius:10px;overflow-wrap:anywhere';
     row.append(el('strong',item.filename),el('small',(item.sizeBytes/1048576).toFixed(1)+' MB'));
     const choose=el('button','Usar este archivo');choose.type='button';
     if(item.sizeBytes>35*1048576){choose.disabled=true;row.append(el('small','Supera el límite actual del editor local (35 MB).'));}
     choose.onclick=async()=>{
      if(busy)return;busy=true;controller=new AbortController();cancel.hidden=false;input.disabled=true;more.disabled=true;choose.disabled=true;
      feedback.textContent='Recuperando archivo privado…';
      const before={...obj};
      try{
       const file=await mediaClient.download(item,{signal:controller.signal});
       if(!zone.isConnected||controller.signal.aborted)return;
       if(!(file instanceof Blob)||file.size>35*1048576||!allowed.includes(file.type))throw Error('Invalid media');
       const id=crypto.randomUUID();await media(id,file);
       if(!zone.isConnected||controller.signal.aborted)return;
       obj[k+'File']=id;obj[k+'Name']=file.name;delete obj[k];if(video){obj.videoStart=0;obj.videoEnd=0;}if('approved'in obj)obj.approved=false;
       if(!save()){Object.keys(obj).forEach(key=>delete obj[key]);Object.assign(obj,before);throw Error('Save failed');}
       try{const map=JSON.parse(localStorage.getItem('ugc-private-media-map-v1')||'{}');map[id]=item.mediaId;localStorage.setItem('ugc-private-media-map-v1',JSON.stringify(map));}catch{}
       draw();
      }catch{feedback.textContent=controller.signal.aborted?'Descarga cancelada. Tu borrador sigue intacto.':'No se pudo recuperar el archivo. Tu borrador sigue intacto.';}
      finally{busy=false;controller=null;cancel.hidden=true;input.disabled=false;more.disabled=false;choose.disabled=false;}
     };
     row.append(choose);results.append(row);
    }
    loaded=true;more.hidden=page.nextOffset===null;offset=page.nextOffset??offset;
    feedback.textContent=results.children.length?'Selecciona '+(video?'un video.':'una foto.'):more.hidden?'No hay archivos compatibles.':'No hay archivos compatibles en esta página. Puedes cargar más.';
   }catch{feedback.textContent=controller.signal.aborted?'Consulta cancelada.':'No se pudo cargar la biblioteca. Intenta nuevamente.';more.hidden=false;more.textContent='Reintentar';}
   finally{busy=false;controller=null;cancel.hidden=true;more.disabled=false;}
  }
  library.addEventListener('toggle',()=>{if(library.open&&!loaded&&!busy)loadPage();else if(!library.open)controller?.abort();});
  more.onclick=()=>{more.textContent='Cargar más';loadPage();};cancel.onclick=()=>controller?.abort();
  library.append(feedback,results,more,cancel);zone.append(library);
 }
 if(obj[k+'File']){
  const storedId=obj[k+'File'];
  const loadStored=()=>media(storedId).then(file=>{
   if(!(file instanceof Blob))throw Error('No encontramos este archivo en el dispositivo');
   if(!zone.isConnected)return;
   const url=URL.createObjectURL(file);previews.add(url);
   const node=el(video?'video':'img');
   node.src=url;node.className='ugc-preview-object';
   if(video){node.controls=true;node.playsInline=true;node.preload='none';node.addEventListener('play',()=>{if(activeEditorVideo&&activeEditorVideo!==node)activeEditorVideo.pause();activeEditorVideo=node})}
   else {node.alt='Vista previa de '+(obj[k+'Name']||'foto');node.loading='lazy';node.decoding='async'}
   visual.replaceChildren(node);refreshMedia();
  }).catch(e=>{status.textContent=e.message});
  if(video){const open=el('button','Abrir vista del video');open.type='button';open.onclick=()=>{open.disabled=true;void loadStored().finally(()=>{open.disabled=false})};visual.append(open)}else if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){observer.disconnect();void loadStored()}},{rootMargin:'100px'});observer.observe(visual);previewObservers.add(observer)}else void loadStored();
  const clear=el('button','Quitar '+(video?'video':'foto'));clear.type='button';
  clear.onclick=()=>{
   const before={...obj};delete obj[k+'File'];delete obj[k+'Name'];if('approved'in obj)obj.approved=false;
   if(save())draw();else Object.assign(obj,before);
  };
  zone.append(clear);
  // Explicit backup; the local editor and preview remain available without a backend.
  if(mediaClient && typeof mediaClient.upload==='function'){
   const backup=el('button','Guardar copia en la nube');backup.type='button';
   const progress=el('progress');progress.max=100;progress.value=0;progress.hidden=true;
   const cloudStatus=el('p','');cloudStatus.className='ugc-upload-status';cloudStatus.setAttribute('role','status');
   const cancel=el('button','Cancelar subida');cancel.type='button';cancel.hidden=true;
   let receipt=null,controller=null;
   const mapKey='ugc-private-media-map-v1';
   function lookup(){try{return JSON.parse(localStorage.getItem(mapKey)||'{}')[storedId]||null}catch{return null}}
   function remember(result){try{const map=JSON.parse(localStorage.getItem(mapKey)||'{}');map[storedId]=result.mediaId;localStorage.setItem(mapKey,JSON.stringify(map));return true}catch{return false}}
   if(lookup()){cloudStatus.textContent='Copia en la nube confirmada.';backup.disabled=true}
   backup.onclick=async()=>{
    if(controller)return;
    controller=new AbortController();backup.disabled=true;clear.disabled=true;input.disabled=true;cancel.hidden=false;progress.hidden=false;progress.value=0;
    cloudStatus.textContent='Preparando subida segura…';
    try{
     const file=await media(storedId);
     if(!(file instanceof Blob))throw Error('No local file');
     const result=receipt?await mediaClient.confirm(receipt,controller.signal):await mediaClient.upload(file,{signal:controller.signal,onProgress:({phase,percent})=>{progress.value=phase==='saved'?99:percent;cloudStatus.textContent=phase==='confirming'?'Verificando archivo…':'Subiendo archivo… '+progress.value+'%'}});
     receipt=null;progress.value=100;
     const persisted=remember(result);cloudStatus.textContent=persisted?'Copia en la nube confirmada.':'Copia confirmada; no se pudo guardar la referencia en este dispositivo.';
     backup.textContent='Copia guardada';
    }catch(error){
     if(error?.receipt)receipt=error.receipt;
     cloudStatus.textContent=controller.signal.aborted?'Subida cancelada. Tu archivo local sigue guardado.':receipt?'Falta confirmar el archivo. Puedes reintentar.':'No se pudo guardar la copia. Tu archivo local sigue guardado.';
     backup.textContent=receipt?'Reintentar confirmación':'Reintentar subida';backup.disabled=false;
    }finally{controller=null;clear.disabled=false;input.disabled=false;cancel.hidden=true}
   };
   cancel.onclick=()=>controller?.abort();
   zone.append(backup,progress,cancel,cloudStatus);
  }
 }
 parent.append(zone);
};
const draw=()=>{clearPreviews();panel.replaceChildren();const profile=el('div');profile.className='portfolio-page';for(const [k,label] of Object.entries({name:'Nombre público',headline:'Titular',about:'Sobre mí (EN)',services:'Servicios (EN)',contact:'Texto de contacto público',email:'Correo comercial público',cta:'Título de contacto (EN)',instagram:'URL Instagram',tiktok:'URL TikTok',youtube:'URL YouTube',linkedin:'URL LinkedIn'}))field(profile,label,draft,k,['about','services'].includes(k));const emailNote=el('p','Configura un correo comercial válido para activar el formulario del portfolio. El botón abrirá el correo del visitante; recibir solicitudes automáticamente requiere un backend privado.');emailNote.className='muted';profile.append(emailNote);const preset=el('button','Aplicar estilo Personal Creator');preset.type='button';preset.onclick=()=>{if(!confirm('Aplicar estilo editorial al borrador? Conserva tus fotos, videos, enlaces y aprobaciones. No publica nada.'))return;Object.assign(draft,{layoutStyle:'personal-editorial',backgroundColor:'#F5F1E9',textColor:'#252822',accentColor:'#536353',cardColor:'#FFFFFF',titleFont:'Georgia',bodyFont:'System',headingSize:'64',mobileHeadingSize:44,mobileHeroPadding:24,sectionSpacing:36,galleryColumns:3,galleryMobileColumns:2,galleryGap:14,heroTextAlign:'left',showHeroSticker:false,sectionOrder:['work','videos','photos','about','services','contact']});if(!draft.name)draft.name='Dailin';if(!draft.headline||draft.headline===defaults.headline)draft.headline='Creative content. Real connections.';if(!draft.about||draft.about===defaults.about)draft.about='I’m Dailin, a Florida-based entrepreneur and UGC creator exploring tech, AI, beauty and everyday lifestyle through creative storytelling.';if(draft.services===defaults.services)draft.services='Tech & AI demos\nUGC videos\nBeauty & lifestyle content\nProduct photography';if(draft.workHeading===defaults.workHeading)draft.workHeading='Content that connects.';if(draft.servicesHeading===defaults.servicesHeading)draft.servicesHeading='What I create.';if(save())draw()};profile.append(preset);const classic=el('button','Volver al diseño clásico');classic.type='button';classic.onclick=()=>{draft.layoutStyle='classic';if(save())draw()};profile.append(classic);const contactCheck=el('button','Comprobar correo de contacto');contactCheck.type='button';const contactResult=el('p');contactResult.setAttribute('role','status');contactCheck.onclick=()=>{contactResult.textContent=emailOK(draft.email)?'Correo válido. El formulario de la versión HTML abre un borrador en la app de correo; no envía mensajes automáticamente.':'Añade un correo comercial válido en Perfil.'};profile.append(contactCheck,contactResult);picker(profile,draft,'photo');
const design=el('details');design.className='portfolio-design';design.append(el('summary','🎨 Diseño: colores y tipografía'));
for(const [key,label] of [['backgroundColor','Color de fondo'],['textColor','Color de letras'],['accentColor','Enlaces y acentos'],['cardColor','Tarjetas']]){
 const l=el('label',label),input=el('input');input.type='color';input.value=color(draft[key],'#FFFFFF');
 input.oninput=()=>{draft[key]=input.value};l.append(input);design.append(l);
}
for(const [key,label,choices] of [['titleFont','Letra de títulos',['Georgia','System','Arial','Verdana']],['bodyFont','Letra normal',['System','Georgia','Arial','Verdana']]]){
 const l=el('label',label),input=el('select');for(const v of choices){const op=el('option',v);op.value=v;input.append(op)}
 input.value=draft[key];input.onchange=()=>draft[key]=input.value;l.append(input);design.append(l);
}
const titleSize=el('label','Tamaño de títulos'),slider=el('input');slider.type='range';slider.min='24';slider.max='80';slider.value=draft.headingSize||'56';slider.oninput=()=>{draft.headingSize=slider.value};titleSize.append(slider);design.append(titleSize);
profile.append(design);const cover=el('details');cover.className='portfolio-design';cover.append(el('summary','Cover · Creative Design Controls'));
 const stickerToggle=el('input');stickerToggle.type='checkbox';stickerToggle.style.width='auto';stickerToggle.checked=draft.showHeroSticker!==false;const stickerLabel=el('label','Mostrar etiqueta de portada');stickerLabel.prepend(stickerToggle);stickerToggle.onchange=()=>{draft.showHeroSticker=stickerToggle.checked;save()};cover.append(stickerLabel);
 const stickerText=el('input');stickerText.type='text';stickerText.maxLength=80;stickerText.value=draft.stickerText??'IDEAS → IMPACT';const textLabel=el('label','Texto de etiqueta (EN)');textLabel.append(stickerText);stickerText.onchange=()=>{draft.stickerText=stickerText.value;save()};cover.append(textLabel);
 for(const [key,label,choices,initial] of [['stickerPosition','Posición de etiqueta',[['top-left','Arriba izquierda'],['top-right','Arriba derecha'],['bottom-left','Abajo izquierda'],['bottom-right','Abajo derecha']],'bottom-right'],['heroTextAlign','Alineación de texto',[['left','Izquierda'],['center','Centro'],['right','Derecha']],'left']]){const l=el('label',label),s=el('select');for(const [value,name] of choices){const op=el('option',name);op.value=value;s.append(op)}s.value=draft[key]||initial;s.onchange=()=>{draft[key]=s.value;save()};l.append(s);cover.append(l)}
 for(const [key,label,initial] of [['stickerColor','Color de etiqueta','#F2D85B'],['stickerTextColor','Color del texto','#191919']]){const l=el('label',label),input=el('input');input.type='color';input.value=/^#[0-9a-f]{6}$/i.test(draft[key]||'')?draft[key]:initial;input.onchange=()=>{draft[key]=input.value;save()};l.append(input);cover.append(l)}
 for(const [key,label,min,max,initial] of [['mobileHeadingSize','Tamaño de título móvil',28,72,54],['mobileHeroPadding','Espacio superior móvil',12,80,36],['stickerOpacity','Opacidad (%)',20,100,100],['stickerRadius','Bordes de etiqueta',0,40,40],['stickerSize','Tamaño de etiqueta',9,20,11]]){const l=el('label',label),input=el('input');input.type='range';input.min=String(min);input.max=String(max);input.value=String(draft[key]??initial);const val=el('span',' · '+input.value);input.oninput=()=>{draft[key]=Number(input.value);val.textContent=' · '+input.value};input.onchange=()=>save();l.append(val,input);cover.append(l)}
 profile.append(cover);const motionTitle=el('h3',draft.headline||'Making tech feel human.');const motionDemo=el('div');motionDemo.append(motionTitle);motionControls(motionDemo,draft,'headline',()=>motionTitle);profile.append(motionDemo);
const copy=el('details');copy.className='portfolio-design';
copy.append(el('summary','✍️ Textos y títulos de la presentación'));
for(const [k,label] of Object.entries({
 servicesHeading:'Título de servicios (EN)',
 servicesIntro:'Introducción a servicios (EN)',
 workHeading:'Título de proyectos (EN)',
 workIntro:'Introducción a proyectos (EN)',
 contactFormTitle:'Título del formulario de contacto (EN)',
 contactFormIntro:'Introducción al formulario (EN)'
}))field(copy,label,draft,k,['servicesIntro','workIntro','contactFormIntro'].includes(k));
profile.append(copy);

const visibility=el('section');visibility.append(el('h3','Secciones visibles'));for(const [k,label] of Object.entries({showAbout:'Sobre mí',showServices:'Servicios',showWork:'Trabajos seleccionados',showContact:'Contacto',showSocial:'Redes sociales',showInquiry:'Formulario de colaboración'})){const l=el('label',label),i=el('input');i.type='checkbox';i.style.width='auto';i.checked=!!draft[k];i.onchange=()=>{draft[k]=i.checked};l.prepend(i);visibility.append(l)}profile.append(visibility);const kit=el('section');kit.append(el('h3','Media Kit'),el('p','El Media Kit se abre en una vista independiente desde un botón al final del portfolio. Las estadísticas deben ser reales y verificadas. Los precios y métricas están ocultos por defecto.'));for(const [k,label] of Object.entries({formats:'Formatos de colaboración (EN)',rates:'Tarifas (EN)',terms:'Condiciones públicas (EN)',stats:'Estadísticas verificadas (EN)',statsPeriod:'Período de estadísticas'}))field(kit,label,draft,k,k!=='statsPeriod');for(const [k,label] of Object.entries({showMediaKit:'Mostrar botón View Media Kit',showRates:'Mostrar tarifas públicamente',showStats:'Mostrar estadísticas verificadas'})){const l=el('label',label),i=el('input');i.type='checkbox';i.style.width='auto';i.checked=!!draft[k];i.onchange=()=>draft[k]=i.checked;l.prepend(i);kit.append(l)}const projects=el('div');projects.className='portfolio-page portfolio-project-list';for(const [i,item] of draft.items.entries()){const collection=item.collection||'featured';if(currentTab==='videos'&&collection!=='videos'||currentTab==='photos'&&collection!=='photos'||currentTab==='trabajos'&&collection!=='featured')continue;const a=el('article');a.append(el('h3',(i+1)+' · '+(item.title||'Sin título')));const categoryLabel=el('label','Categoría interna'),categorySelect=el('select');categorySelect.dataset.portfolioCategory='true';for(const value of ['','Tech','Apps','AI Tools','Tutorials','Lifestyle','Other',...(!['','Tech','Apps','AI Tools','Tutorials','Beauty','Lifestyle','Fitness','Other'].includes(item.category||'')?[item.category]:[])]){const op=el('option',value||'Sin categoría');op.value=value;categorySelect.append(op)}categorySelect.value=item.category||'';categorySelect.onchange=()=>{item.category=categorySelect.value;if(save())draw()};categoryLabel.append(categorySelect);a.append(categoryLabel);for(const [k,label] of Object.entries({title:'Título',description:'Descripción EN'}))field(a,label,item,k,k==='description');const group=el('label','Ubicación en el portfolio'),groupSelect=el('select');for(const [val,label] of [['featured','Featured Work'],['videos','Video Library'],['photos','Photo Gallery']]){const op=el('option',label);op.value=val;groupSelect.append(op)}groupSelect.value=collection;groupSelect.onchange=()=>{item.collection=groupSelect.value;if(save())draw();else item.collection=collection};group.append(groupSelect);a.append(group);if(collection!=='videos')picker(a,item,'photo');if(collection!=='photos'){picker(a,item,'video',true);if(collection==='videos'){a.append(el('p','Portada opcional del video'));picker(a,item,'photo')}}const l=el('label','Derechos verificados y aprobada para publicación'),check=el('input');check.type='checkbox';check.dataset.approval='true';check.style.width='auto';check.checked=!!item.approved;check.onchange=()=>item.approved=check.checked;l.prepend(check);a.append(l);const remove=el('button','Eliminar muestra');remove.onclick=()=>{if(confirm('Eliminar del borrador?')){draft.items.splice(i,1);draw()}};a.append(remove);for(const [delta,label] of [[-1,'↑ Subir'],[1,'↓ Bajar']]){const move=el('button',label);move.disabled=i+delta<0||i+delta>=draft.items.length;move.onclick=()=>{const j=i+delta;if(j<0||j>=draft.items.length)return;[draft.items[i],draft.items[j]]=[draft.items[j],draft.items[i]];draw()};a.append(move)}projects.append(a)}const add=el('button',currentTab==='videos'?'+ Añadir video':currentTab==='photos'?'+ Añadir foto':'+ Añadir proyecto');add.onclick=()=>{draft.items.push({title:'',description:'',photo:'',video:'',approved:false,collection:currentTab==='videos'?'videos':currentTab==='photos'?'photos':'featured'});if(save())draw();else draft.items.pop()};const store=el('button','Save Draft · Guardar borrador');store.onclick=()=>{if(save())alert('Borrador guardado en este dispositivo')};const preview=el('button','Vista previa del borrador');const publicPreview=el('button','Preview · Vista previa pública');const frame=el('iframe');frame.title='Vista previa del portfolio';frame.setAttribute('sandbox','allow-same-origin');
frame.style.cssText='display:block;width:100%;height:700px;border:1px solid #e0e6eb;border-radius:12px;background:#FAF8F3;margin-top:16px;box-shadow:0 2px 12px #1a2d3e0d';
frame.hidden=true;
const previewShell=el('div');previewShell.hidden=true;previewShell.style.cssText='overflow:auto;max-width:100%;background:#e8edf0;padding:10px;border-radius:12px;margin-top:12px';const stage=el('div');stage.style.cssText='position:relative;margin:auto;overflow:hidden';previewShell.append(stage);stage.append(frame);let device='auto',landscape=false,contentHeight=700;const sizes={phone:[390,844],tablet:[820,1180],desktop:[1440,900]};const deviceBar=el('div');deviceBar.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:12px 0';const sizeNote=el('p');sizeNote.className='muted';const buttons=[];const applyViewport=()=>{const dims=sizes[device],available=Math.max(200,previewShell.clientWidth-20);const width=dims?(landscape?Math.max(...dims):dims[0]):available;const scale=Math.min(1,available/width);frame.style.width=width+'px';frame.style.maxWidth='none';frame.style.height=contentHeight+'px';frame.style.margin='0';frame.style.transformOrigin='top left';frame.style.transform='scale('+scale+')';stage.style.width=width*scale+'px';stage.style.height=contentHeight*scale+'px';sizeNote.textContent=Math.round(width)+' px · '+Math.round(scale*100)+'% de escala · simulación de ancho, no dispositivo real';for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(device===id));};for(const [id,label] of [['auto','Actual'],['phone','iPhone'],['tablet','iPad'],['desktop','Desktop']]){const b=el('button',label);b.type='button';b.style.minHeight='44px';b.onclick=()=>{device=id;applyViewport()};buttons.push([id,b]);deviceBar.append(b)}const rotate=el('button','Girar');rotate.type='button';rotate.style.minHeight='44px';rotate.onclick=()=>{landscape=!landscape;rotate.setAttribute('aria-pressed',String(landscape));applyViewport()};deviceBar.append(rotate);const expand=el('button','Ampliar vista');expand.type='button';expand.style.minHeight='44px';let expanded=false;expand.onclick=()=>{expanded=!expanded;previewShell.style.position=expanded?'fixed':'';previewShell.style.inset=expanded?'0':'';previewShell.style.zIndex=expanded?'9999':'';previewShell.style.borderRadius=expanded?'0':'12px';expand.textContent=expanded?'Cerrar vista ampliada':'Ampliar vista';if(expanded)previewShell.prepend(deviceBar,sizeNote);else publishing.insertBefore(deviceBar,previewShell),publishing.insertBefore(sizeNote,previewShell);applyViewport()};deviceBar.append(expand);if(typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(()=>{if(previewShell.isConnected)applyViewport();else ro.disconnect()});ro.observe(previewShell)};
let frameObserver=null;
frame.onload=()=>{
 try{
  if(frameObserver){frameObserver.disconnect();frameObserver=null}
  const doc=frame.contentDocument;if(!doc?.body)return;
  const fit=()=>{if(!frame.isConnected||frame.hidden)return;const visible=doc.querySelector('.kit-view:target')||doc.querySelector('.portfolio-view');const height=visible?Math.ceil(visible.getBoundingClientRect().height):Math.ceil(doc.body.getBoundingClientRect().height);const next=Math.min(Math.max(height+2,160),20000);if(next!==contentHeight){contentHeight=next;applyViewport()}};
  fit();
  for(const video of doc.querySelectorAll('video[data-clip-start]'))bindPortfolioVideo(video);bindPortfolioMotion(doc);
   for(const node of doc.querySelectorAll('img,video')){node.addEventListener('load',fit);node.addEventListener('loadedmetadata',fit)}
  doc.defaultView.addEventListener('hashchange',fit);if(typeof ResizeObserver!=='undefined'){frameObserver=new ResizeObserver(fit);frameObserver.observe(doc.body);const page=doc.querySelector('.portfolio-view');if(page)frameObserver.observe(page);const kit=doc.querySelector('.kit-view');if(kit)frameObserver.observe(kit)}
 }catch{contentHeight=800;applyViewport()}
};const showPreview=async publicOnly=>{
 preview.disabled=publicPreview.disabled=true;frame.removeAttribute('srcdoc');clearPresentation();
 try{
  const local=await readLocal({approvedOnly:publicOnly,objectUrls:true});
  if(!frame.isConnected){clearPresentation();return}contentHeight=700;previewShell.hidden=false;frame.hidden=false;applyViewport();frame.srcdoc=html(!publicOnly,local);
  frame.scrollIntoView({behavior:'smooth',block:'nearest'});
 }catch(e){clearPresentation();alert('No se puede mostrar la vista previa: '+e.message)}
 finally{preview.disabled=publicPreview.disabled=false}
};
preview.onclick=()=>showPreview(false);
publicPreview.onclick=()=>showPreview(true);const exportButton=el('button','Descargar Portfolio con fotos y videos');
exportButton.onclick=async()=>{
 if(!confirm('¿Descargar una copia HTML del portfolio aprobado? Contendrá fotos y videos incrustados y es para compartir solo si tienes los derechos. No publica nada automáticamente en GitHub.'))return;
 exportButton.disabled=true;
 try{
  const local=await readLocal({approvedOnly:true});
  const output=html(false,local,true);
  const u=URL.createObjectURL(new Blob([output],{type:'text/html'}));
  const anchor=el('a');anchor.href=u;anchor.download='tech-ugc-portfolio.html';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(u),60000);
  releaseStatus.textContent='HTML descargado con los archivos aprobados (hasta 14 MB originales). Revisa el archivo antes de compartirlo.';
 }catch(e){releaseStatus.textContent='No se pudo exportar: '+e.message}
 finally{exportButton.disabled=false}
};
const release=el('button','Preparar publicación');const releaseStatus=el('p','Vista previa privada · publicar en internet requiere autorización y alojamiento de archivos.');releaseStatus.className='muted';release.onclick=()=>{if(draft.showMediaKit&&draft.showStats&&String(draft.stats||'').trim()&&!String(draft.statsPeriod||'').trim()){alert('Añade el período de las estadísticas verificadas.');return}if((draft.showContact&&draft.email&&!emailOK(draft.email))||(draft.showSocial&&Object.keys(socialHosts).some(k=>draft[k]&&!socialURL(k,draft[k])))){alert('Revisa el correo comercial y las URLs de redes sociales.');return}if(!draft.headline.trim()||!draft.name.trim()){alert('Completa el nombre público y titular.');return}if(draft.photoFile||draft.items.some(x=>x.approved&&(x.photoFile||x.videoFile))){alert('Los archivos se ven en la vista previa local y en el HTML descargado. Para publicarlos como web bajo GitHub necesitas alojarlos con autorización.');return}const visible=draft.showWork?draft.items.filter(x=>x.approved):[];if((draft.photo&&!safe(draft.photo))||visible.some(x=>!String(x.title||'').trim()||(!safe(x.photo)&&!safe(x.video))||(x.photo&&!safe(x.photo))||(x.video&&!safe(x.video)))){alert('Revisa títulos y enlaces HTTPS públicos de las muestras aprobadas.');return}if(!confirm('¿Preparar una versión pública con estos textos y archivos aprobados? No se publicará todavía.'))return;try{const snapshot={preparedAt:new Date().toISOString(),html:html()};localStorage.setItem('ugc-portfolio-release-candidate-v1',JSON.stringify(snapshot));releaseStatus.textContent='Versión preparada: '+snapshot.preparedAt+' · No publicada.'}catch{releaseStatus.textContent='No se pudo guardar la versión preparada.'}};const review=el('button','Revisar versión preparada');review.onclick=()=>{try{const snapshot=JSON.parse(localStorage.getItem('ugc-portfolio-release-candidate-v1')||'null');if(!snapshot||typeof snapshot.html!=='string'){alert('No hay versión preparada.');return}frame.srcdoc=snapshot.html;frame.hidden=false;releaseStatus.textContent='Revisando versión preparada: '+snapshot.preparedAt+' · No publicada.'}catch{alert('No se pudo recuperar la versión preparada.')}};const layout=el('div');layout.className='portfolio-page';layout.append(el('h3','Portfolio Layout Builder'),el('p','Organiza la presentación sin cambiar los archivos originales.'));
 const names={services:'Services',about:'About',work:'Featured Work',videos:'Video Library',photos:'Photo Gallery',contact:'Contact'};
 const order=[...new Set([...(Array.isArray(draft.sectionOrder)?draft.sectionOrder:[]).filter(k=>Object.hasOwn(names,k)),...Object.keys(names)])];draft.sectionOrder=order;
 const list=el('div');for(const [i,k] of order.entries()){const row=el('article');row.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px';const title=el('strong',names[k]);title.style.flex='1';row.append(title);for(const [delta,label] of [[-1,'↑'],[1,'↓']]){const b=el('button',label);b.type='button';b.style.minHeight='44px';b.disabled=i+delta<0||i+delta>=order.length;b.setAttribute('aria-label','Mover '+names[k]+(delta<0?' arriba':' abajo'));b.onclick=()=>{[order[i],order[i+delta]]=[order[i+delta],order[i]];if(save())draw();else [order[i],order[i+delta]]=[order[i+delta],order[i]]};row.append(b)}list.append(row)}layout.append(list);
 for(const [key,label,min,max,initial] of [['sectionSpacing','Espacio vertical entre secciones',30,100,70],['galleryGap','Espacio entre medios',6,48,18],['galleryColumns','Columnas en escritorio',1,4,3],['galleryMobileColumns','Columnas en iPhone',1,2,2]]){const l=el('label',label),input=el('input');input.type='range';input.min=String(min);input.max=String(max);input.value=String(draft[key]??initial);const val=el('span',' · '+input.value);l.append(val,input);input.oninput=()=>{draft[key]=Number(input.value);val.textContent=' · '+input.value};input.onchange=()=>save();layout.append(l)}
 for(const [key,label] of [['showVideos','Mostrar Video Library'],['showPhotos','Mostrar Photo Gallery']]){const l=el('label',label),input=el('input');input.type='checkbox';input.style.width='auto';input.checked=draft[key]!==false;input.onchange=()=>{draft[key]=input.checked;save()};l.prepend(input);layout.append(l)}
 const resetLayout=el('button','Restaurar distribución original');resetLayout.type='button';resetLayout.onclick=()=>{for(const k of ['sectionOrder','sectionSpacing','galleryGap','galleryColumns','galleryMobileColumns','showVideos','showPhotos'])delete draft[k];if(save())draw()};layout.append(resetLayout);
 const tabs=el('div');tabs.className='portfolio-tabs';tabs.setAttribute('role','navigation');
for(const [id,label] of [['inicio','Inicio'],['perfil','Perfil y diseño'],['trabajos','Proyectos'],['videos','Video Library'],['photos','Photo Gallery'],['media','Media Kit'],['layout','Layout'],['publicar','Publicar']]){
 const b=el('button',label);b.type='button';b.setAttribute('aria-current',currentTab===id?'page':'false');
 b.onclick=()=>{currentTab=id;draw()};tabs.append(b);
}
const intro=el('div');intro.className='portfolio-page';
const primary=el('section');primary.className='portfolio-page';primary.dataset.primaryPortfolio='creator';
primary.style.cssText='padding:18px;margin:0 0 20px;border:1px solid #aebba0;border-radius:14px;background:var(--card,#fff);overflow:hidden';
const liveURL='https://ugc.thelaunchera.com/creator/';
primary.append(el('h3','Dailin Creates UGC · Portafolio principal'),el('p','Versión editorial pública · SOVA, Video Showroom, Photography Lab, AI Creative Lab y Media Kit.'));
const liveActions=el('div');liveActions.className='portfolio-editor-actions';
const openLive=el('a','Abrir portafolio público');openLive.href=liveURL;openLive.target='_blank';openLive.rel='noopener noreferrer';openLive.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border-radius:10px;background:#344531;color:#fff;text-decoration:none;font-weight:650';
const copyLive=el('button','Copiar enlace');copyLive.type='button';const liveStatus=el('p');liveStatus.setAttribute('role','status');copyLive.onclick=async()=>{try{await navigator.clipboard.writeText(liveURL);liveStatus.textContent='Enlace copiado.'}catch{liveStatus.textContent=liveURL}};
const previewLive=el('button','Ver aquí');previewLive.type='button';previewLive.setAttribute('aria-expanded','false');const liveFrame=el('div');liveFrame.hidden=true;
previewLive.onclick=()=>{const open=liveFrame.hidden;liveFrame.hidden=!open;previewLive.setAttribute('aria-expanded',String(open));previewLive.textContent=open?'Cerrar vista':'Ver aquí';if(open&&!liveFrame.firstChild){const iframe=el('iframe');iframe.title='Dailin Creates UGC — portafolio público';iframe.src=liveURL;iframe.loading='lazy';iframe.referrerPolicy='no-referrer';iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');iframe.style.cssText='display:block;width:100%;height:75vh;min-height:420px;border:1px solid #aebba0;border-radius:10px';liveFrame.append(iframe)}};
liveActions.append(openLive,copyLive,previewLive);primary.append(liveActions,liveStatus,liveFrame,el('p','Este es el portafolio oficial para compartir. La biblioteca y el editor de abajo siguen siendo privados; sus cambios no se publican automáticamente.'));
if(!legacyOnly)intro.append(primary);
if(!legacyOnly&&currentTab==='inicio')creatorPublicationPanel(intro,{mediaClient});

intro.append(el('h3','Biblioteca y editor privado'),el('p','Todo lo que necesitas para mostrar tu trabajo a las marcas, paso a paso, sin enlaces de subida ni ajustes innecesarios.'));
const cards=el('div');cards.className='home-quick';
for(const [id,label] of [['perfil','1 · Editar perfil y colores'],['trabajos','2 · Subir proyectos'],['media','3 · Media Kit'],['publicar','4 · Revisar y exportar']]){
 const b=el('button',label);b.type='button';b.onclick=()=>{currentTab=id;draw()};cards.append(b);
}
intro.append(cards,el('p','Los borradores se guardan en este dispositivo. Ningún cambio se publica automáticamente.'));
const projectActions=el('div');projectActions.className='portfolio-editor-actions';projectActions.append(add);
if(currentTab!=='photos'){
 const vault=el('details');vault.className='portfolio-design';vault.append(el('summary','Seleccionar video de Content Vault'),el('p','Reutiliza un archivo local existente. La muestra se añade como borrador privado, sin copiar ni subir el video.'));
 const select=el('select');select.setAttribute('aria-label','Video de Content Vault');const empty=el('option','Selecciona un archivo');empty.value='';select.append(empty);
 const candidates=new Map();for(const clip of vaultClips){if(!clip?.LocalMediaId||candidates.has(clip.LocalMediaId)||draft.items.some(item=>item.videoFile===clip.LocalMediaId))continue;candidates.set(clip.LocalMediaId,clip);const option=el('option',clip.Título||clip['Archivo original']||'Archivo local');option.value=clip.LocalMediaId;select.append(option)}
 const status=el('p');status.setAttribute('role','status');const link=el('button','Añadir video como borrador');link.type='button';link.disabled=!candidates.size;link.onclick=async()=>{const id=select.value,clip=candidates.get(id);if(!clip)return;link.disabled=true;try{const file=await media(id);if(!vault.isConnected)return;if(!(file instanceof Blob)||!['video/mp4','video/quicktime','video/webm'].includes(file.type))throw Error('Selecciona un video compatible disponible en este dispositivo.');if(draft.items.some(item=>item.videoFile===id))throw Error('Este video ya está en tu portfolio.');const item={title:clip.Título||file.name||'Video',description:'',photo:'',video:'',videoFile:id,videoName:file.name||clip['Archivo original']||'Video',approved:false,collection:currentTab==='videos'?'videos':'featured'};draft.items.push(item);if(!save()){draft.items.pop();throw Error('No se pudo guardar el borrador.')}draw()}catch(e){status.textContent=e.message}finally{link.disabled=false}};
 if(!candidates.size)status.textContent='No hay archivos locales nuevos para seleccionar.';vault.append(select,link,status);projectActions.append(vault);
}
const organizer=el('div');organizer.className='portfolio-editor-actions';const filter=el('select');filter.setAttribute('aria-label','Filtrar muestras por categoría');for(const value of ['Todas las categorías','Sin categoría',...new Set(draft.items.map(x=>x.category).filter(Boolean))]){const option=el('option',value);filter.append(option)}const projectCards=Array.from(projects.querySelectorAll(':scope > article'));const count=el('p');count.setAttribute('aria-live','polite');const applyFilter=()=>{let visible=0;for(const card of projectCards){const category=card.querySelector('[data-portfolio-category]')?.value||'';const show=filter.value==='Todas las categorías'||(filter.value==='Sin categoría'?!category:category===filter.value);card.hidden=!show;if(show)visible++}count.textContent=visible+' de '+projectCards.length+' muestras'};filter.onchange=applyFilter;organizer.append(filter,count);projects.prepend(projectActions,organizer);applyFilter();
const publishing=el('div');publishing.className='portfolio-page';
const actions=el('div');actions.className='portfolio-editor-actions';
const closePreview=el('button','Cerrar vista previa');closePreview.type='button';closePreview.onclick=()=>{frame.removeAttribute('srcdoc');frame.hidden=true;clearPresentation()};actions.append(preview,publicPreview,closePreview,release,review,exportButton);
publishing.append(el('h3','Vista previa de tu presentación'),el('p','Revisa la presentación completa como la verá una marca. Descarga el HTML con medios aprobados pequeños cuando esté lista.'),actions,releaseStatus,deviceBar,sizeNote,previewShell);
saveState=el('p','✓ Autoguardado local activo');saveState.className='portfolio-save-status';
panel.append(tabs,saveState);
if(currentTab==='inicio')panel.append(intro);
else if(currentTab==='perfil')panel.append(profile);
else if(['trabajos','videos','photos'].includes(currentTab)){if(currentTab==='videos'||currentTab==='photos')projects.prepend(el('h3',currentTab==='videos'?'Biblioteca de videos':'Galería de fotos'));panel.append(projects)}
else if(currentTab==='layout')panel.append(layout);
else if(currentTab==='media'){const section=el('div');section.className='portfolio-page';section.append(kit);panel.append(section)}
else panel.append(publishing);
if(['perfil','trabajos','videos','photos','media','layout'].includes(currentTab)){
 const footer=el('div');footer.className='portfolio-editor-actions';footer.append(store);
 if(currentTab==='perfil'){const next=el('button','Siguiente: proyectos →');next.type='button';next.onclick=()=>{currentTab='trabajos';draw()};footer.append(next)}
 if(currentTab==='trabajos'){const next=el('button','Siguiente: Media Kit →');next.type='button';next.onclick=()=>{currentTab='media';draw()};footer.append(next)}
 if(currentTab==='media'){const next=el('button','Siguiente: revisar →');next.type='button';next.onclick=()=>{currentTab='publicar';draw()};footer.append(next)}
 panel.append(footer);
}
};draw();return clearPreviews;
}