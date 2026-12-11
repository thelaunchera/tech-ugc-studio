export function portfolioEditor(root){
const key='ugc-portfolio-draft-v1';
const defaults={name:'',headline:'Making tech feel human.',about:'Screen-led product demos, practical tutorials and creative technology storytelling.',services:'App demos\nUGC videos\nCreative workflows',contact:'',email:'',instagram:'',tiktok:'',youtube:'',linkedin:'',cta:'Let’s work together',showSocial:true,showInquiry:true,showMediaKit:false,showRates:false,showStats:false,formats:'Short-form UGC videos\nScreen-recorded app demos\nVoiceover tutorials',rates:'UGC video (15–30s): from $125\nApp demo (30–60s): from $175\n3-video package: from $350',terms:'Usage rights, exclusivity and additional revisions quoted separately.',stats:'',statsPeriod:'',photo:'',items:[],showAbout:true,showServices:true,showWork:true,showContact:true,backgroundColor:'#FAF8F3',textColor:'#191919',accentColor:'#315887',cardColor:'#FFFFFF',titleFont:'Georgia',bodyFont:'System',headingSize:'56'};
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

const html=(preview=false,local={})=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(draft.name||'Tech UGC')} — Portfolio</title><style>body{margin:0;background:#faf8f3;color:#191919;font:16px system-ui}main{max-width:960px;margin:auto;padding:40px 20px}h1{font:clamp(40px,7vw,76px) Georgia;line-height:1.05}section{border-top:1px solid #ccc;padding:24px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}article{background:white;padding:16px;border-radius:14px}img,video{display:block;width:100%;aspect-ratio:4/3;max-height:480px;object-fit:contain;border-radius:12px;background:#edf1f5}video{aspect-ratio:16/9;background:#16191f}.portrait{width:min(100%,320px);aspect-ratio:1/1;object-fit:cover;border-radius:18px}article{overflow:hidden}article img{object-fit:cover}article video{object-fit:contain}a{color:#315887}.cta{display:inline-block;background:#191919;color:white;padding:14px 22px;border-radius:10px;text-decoration:none}.social{display:inline-block;padding:10px 12px;margin:4px 0;border:1px solid #b8c7d8;border-radius:8px;text-decoration:none}p{white-space:pre-wrap}form{display:grid;gap:14px;max-width:640px}label{display:grid;gap:6px}input,select,textarea,button{font:inherit;padding:12px;border:1px solid #b8c7d8;border-radius:8px;box-sizing:border-box;width:100%}textarea{min-height:110px}button:disabled{opacity:.65}</style>${appearance()}<main><small>TECH UGC · CREATIVE WORKFLOWS</small><h1>${esc(draft.headline)}</h1><h2>${esc(draft.name)}</h2>${(local.profile||safe(draft.photo))?'<img class="portrait" alt="Creator portrait" src="'+esc(local.profile||safe(draft.photo))+'">':''}${draft.showAbout?'<p>'+esc(draft.about)+'</p>':''}${draft.showServices?'<section><h2>Services</h2><p>'+esc(draft.services)+'</p></section>':''}${draft.showWork?`<section><h2>Selected work</h2><div class="grid">${draft.items.filter(x=>preview||x.approved).map(x=>'<article>'+ ((local[x.photoFile]||safe(x.photo))?'<img loading="lazy" alt="'+esc(x.title)+'" src="'+esc(local[x.photoFile]||safe(x.photo))+'">':'')+((local[x.videoFile]||safe(x.video))?'<video controls playsinline preload="metadata" src="'+esc(local[x.videoFile]||safe(x.video))+'"></video>':'')+'<h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p></article>').join('')}</div></section>`:''}${draft.showContact?'<section><h2>'+esc(draft.cta||'Let’s work together')+'</h2><p>'+esc(draft.contact)+'</p>'+(emailOK(draft.email)?'<a class="cta" href="mailto:'+esc(draft.email.trim())+'">Email me</a>':'')+'</section>':''}${kitHTML()}${draft.showInquiry?"<section id=\"collaboration\"><h2>Collaboration inquiry</h2><p>Tell me about your brand and project.</p><form onsubmit=\"return false\"><fieldset disabled><label>Brand<input name=\"brand\" required></label><label>Your name<input name=\"name\" required></label><label>Business email<input name=\"email\" type=\"email\" required></label><label>Website<input name=\"website\" type=\"url\"></label><label>Collaboration type<select name=\"type\"><option>App demo</option><option>UGC video</option><option>Creative workflow</option><option>Other</option></select></label><label>Project brief<textarea name=\"brief\" required></textarea></label><label>Estimated budget (USD)<input name=\"budget\" type=\"number\" min=\"0\"></label><label>Preferred delivery date<input name=\"due\" type=\"date\"></label><p>Online submissions are not available yet. Please use the email contact above if available.</p><button type=\"button\" disabled>Send inquiry</button></fieldset></form></section>":''}${draft.showSocial&&socialHTML()?'<section><h2>Find me online</h2>'+socialHTML()+'</section>':''}</main></html>`;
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
const previews=new Set();
const clearPreviews=()=>{for(const url of previews)URL.revokeObjectURL(url);previews.clear()};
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
   const url=URL.createObjectURL(file);previews.add(url);local[key]=url;
  }else{
   total+=file.size;
   if(total>maxBytes)throw Error('La descarga HTML admite hasta 14 MB en archivos locales. Para videos grandes hará falta almacenamiento publicado autorizado.');
   const url=await asDataURL(file);
   if(!/^data:(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|quicktime));base64,/i.test(url))throw Error('Formato multimedia no compatible con la exportación.');
   local[key]=url;
  }
 }
 return local;
};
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
 input.onchange=async()=>{
  const file=input.files?.[0];if(!file)return;
  const allowed=video?['video/mp4','video/quicktime']:['image/jpeg','image/png','image/webp','image/heic','image/heif'];
  if(!allowed.includes(file.type)){status.textContent='Formato no admitido. Usa '+(video?'MP4 o MOV.':'JPG, PNG, WebP o HEIC.');return}
  if(file.size>35*1024*1024){status.textContent='Este archivo supera los 35 MB del editor local. Comprime el video antes de subirlo.';return}
  status.textContent='Guardando archivo en este dispositivo…';
  try{
   const id=crypto.randomUUID(),before={...obj};await media(id,file);
   obj[k+'File']=id;obj[k+'Name']=file.name;delete obj[k];
   if('approved'in obj)obj.approved=false;
   if(!save()){Object.keys(obj).forEach(key=>delete obj[key]);Object.assign(obj,before);throw Error('No se pudo guardar el borrador')}
   draw();
  }catch(e){status.textContent='Error al subir: '+e.message}
 };
 if(obj[k+'File']){
  const storedId=obj[k+'File'];
  media(storedId).then(file=>{
   if(!(file instanceof Blob))throw Error('No encontramos este archivo en el dispositivo');
   if(!zone.isConnected)return;
   const url=URL.createObjectURL(file);previews.add(url);
   const node=el(video?'video':'img');
   node.src=url;node.className='ugc-preview-object';
   if(video){node.controls=true;node.playsInline=true;node.preload='metadata'}
   else node.alt='Vista previa de '+(obj[k+'Name']||'foto');
   visual.replaceChildren(node);
  }).catch(e=>{status.textContent=e.message});
  const clear=el('button','Quitar '+(video?'video':'foto'));clear.type='button';
  clear.onclick=()=>{
   const before={...obj};delete obj[k+'File'];delete obj[k+'Name'];if('approved'in obj)obj.approved=false;
   if(save())draw();else Object.assign(obj,before);
  };
  zone.append(clear);
 }
 parent.append(zone);
};
const draw=()=>{clearPreviews();panel.replaceChildren();const profile=el('div');profile.className='portfolio-page';for(const [k,label] of Object.entries({name:'Nombre público',headline:'Titular',about:'Sobre mí (EN)',services:'Servicios (EN)',contact:'Texto de contacto público',email:'Correo comercial público',cta:'Título de contacto (EN)',instagram:'URL Instagram',tiktok:'URL TikTok',youtube:'URL YouTube',linkedin:'URL LinkedIn'}))field(profile,label,draft,k,['about','services'].includes(k));picker(profile,draft,'photo');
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
profile.append(design);
const visibility=el('section');visibility.append(el('h3','Secciones visibles'));for(const [k,label] of Object.entries({showAbout:'Sobre mí',showServices:'Servicios',showWork:'Trabajos seleccionados',showContact:'Contacto',showSocial:'Redes sociales',showInquiry:'Formulario de colaboración'})){const l=el('label',label),i=el('input');i.type='checkbox';i.style.width='auto';i.checked=!!draft[k];i.onchange=()=>{draft[k]=i.checked};l.prepend(i);visibility.append(l)}profile.append(visibility);const kit=el('section');kit.append(el('h3','Media Kit'),el('p','Tarifas orientativas editables. Las estadísticas deben ser reales y verificadas. Los precios y métricas están ocultos por defecto.'));for(const [k,label] of Object.entries({formats:'Formatos de colaboración (EN)',rates:'Tarifas (EN)',terms:'Condiciones públicas (EN)',stats:'Estadísticas verificadas (EN)',statsPeriod:'Período de estadísticas'}))field(kit,label,draft,k,k!=='statsPeriod');for(const [k,label] of Object.entries({showMediaKit:'Mostrar Media Kit',showRates:'Mostrar tarifas públicamente',showStats:'Mostrar estadísticas verificadas'})){const l=el('label',label),i=el('input');i.type='checkbox';i.style.width='auto';i.checked=!!draft[k];i.onchange=()=>draft[k]=i.checked;l.prepend(i);kit.append(l)}const projects=el('div');projects.className='portfolio-page portfolio-project-list';for(const [i,item] of draft.items.entries()){const a=el('article');a.append(el('h3','Muestra '+(i+1)));for(const [k,label] of Object.entries({title:'Título',description:'Descripción EN'}))field(a,label,item,k,k==='description');picker(a,item,'photo');picker(a,item,'video',true);const l=el('label','Derechos verificados y aprobada para publicación'),check=el('input');check.type='checkbox';check.dataset.approval='true';check.style.width='auto';check.checked=!!item.approved;check.onchange=()=>item.approved=check.checked;l.prepend(check);a.append(l);const remove=el('button','Eliminar muestra');remove.onclick=()=>{if(confirm('Eliminar del borrador?')){draft.items.splice(i,1);draw()}};a.append(remove);for(const [delta,label] of [[-1,'↑ Subir'],[1,'↓ Bajar']]){const move=el('button',label);move.disabled=i+delta<0||i+delta>=draft.items.length;move.onclick=()=>{const j=i+delta;if(j<0||j>=draft.items.length)return;[draft.items[i],draft.items[j]]=[draft.items[j],draft.items[i]];draw()};a.append(move)}projects.append(a)}const add=el('button','+ Añadir proyecto');add.onclick=()=>{draft.items.push({title:'',description:'',photo:'',video:'',approved:false});draw()};const store=el('button','Save Draft · Guardar borrador');store.onclick=()=>{if(save())alert('Borrador guardado en este dispositivo')};const preview=el('button','Vista previa del borrador');const publicPreview=el('button','Preview · Vista previa pública');const frame=el('iframe');frame.title='Vista previa del portfolio';frame.setAttribute('sandbox','allow-same-origin');frame.style.cssText='width:100%;height:640px;border:1px solid #ddd;margin-top:12px';frame.hidden=true;const showPreview=async publicOnly=>{
 preview.disabled=publicPreview.disabled=true;
 try{
  const local=await readLocal({approvedOnly:publicOnly,objectUrls:true});
  frame.srcdoc=html(!publicOnly,local);frame.hidden=false;
  frame.scrollIntoView({behavior:'smooth',block:'nearest'});
 }catch(e){alert('No se puede mostrar la vista previa: '+e.message)}
 finally{preview.disabled=publicPreview.disabled=false}
};
preview.onclick=()=>showPreview(false);
publicPreview.onclick=()=>showPreview(true);const exportButton=el('button','Descargar Portfolio con fotos y videos');
exportButton.onclick=async()=>{
 if(!confirm('¿Descargar una copia HTML del portfolio aprobado? Contendrá fotos y videos incrustados y es para compartir solo si tienes los derechos. No publica nada automáticamente en GitHub.'))return;
 exportButton.disabled=true;
 try{
  const local=await readLocal({approvedOnly:true});
  const output=html(false,local);
  const u=URL.createObjectURL(new Blob([output],{type:'text/html'}));
  const anchor=el('a');anchor.href=u;anchor.download='tech-ugc-portfolio.html';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(u),60000);
  releaseStatus.textContent='HTML descargado con los archivos aprobados (hasta 14 MB originales). Revisa el archivo antes de compartirlo.';
 }catch(e){releaseStatus.textContent='No se pudo exportar: '+e.message}
 finally{exportButton.disabled=false}
};
const release=el('button','Preparar publicación');const releaseStatus=el('p','Fotos y videos guardados localmente. Puedes verlos en la vista previa y descargarlos en HTML; publicar en GitHub sigue siendo un paso aparte.');release.onclick=()=>{if(draft.showMediaKit&&draft.showStats&&String(draft.stats||'').trim()&&!String(draft.statsPeriod||'').trim()){alert('Añade el período de las estadísticas verificadas.');return}if((draft.showContact&&draft.email&&!emailOK(draft.email))||(draft.showSocial&&Object.keys(socialHosts).some(k=>draft[k]&&!socialURL(k,draft[k])))){alert('Revisa el correo comercial y las URLs de redes sociales.');return}if(!draft.headline.trim()||!draft.name.trim()){alert('Completa el nombre público y titular.');return}if(draft.photoFile||draft.items.some(x=>x.approved&&(x.photoFile||x.videoFile))){alert('Los archivos se ven en la vista previa local y en el HTML descargado. Para publicarlos como web bajo GitHub necesitas alojarlos con autorización.');return}const visible=draft.showWork?draft.items.filter(x=>x.approved):[];if((draft.photo&&!safe(draft.photo))||visible.some(x=>!String(x.title||'').trim()||(!safe(x.photo)&&!safe(x.video))||(x.photo&&!safe(x.photo))||(x.video&&!safe(x.video)))){alert('Revisa títulos y enlaces HTTPS públicos de las muestras aprobadas.');return}if(!confirm('¿Preparar una versión pública con estos textos y archivos aprobados? No se publicará todavía.'))return;try{const snapshot={preparedAt:new Date().toISOString(),html:html()};localStorage.setItem('ugc-portfolio-release-candidate-v1',JSON.stringify(snapshot));releaseStatus.textContent='Versión preparada: '+snapshot.preparedAt+' · No publicada.'}catch{releaseStatus.textContent='No se pudo guardar la versión preparada.'}};const review=el('button','Revisar versión preparada');review.onclick=()=>{try{const snapshot=JSON.parse(localStorage.getItem('ugc-portfolio-release-candidate-v1')||'null');if(!snapshot||typeof snapshot.html!=='string'){alert('No hay versión preparada.');return}frame.srcdoc=snapshot.html;frame.hidden=false;releaseStatus.textContent='Revisando versión preparada: '+snapshot.preparedAt+' · No publicada.'}catch{alert('No se pudo recuperar la versión preparada.')}};const tabs=el('div');tabs.className='portfolio-tabs';tabs.setAttribute('role','navigation');
for(const [id,label] of [['inicio','Inicio'],['perfil','Perfil y diseño'],['trabajos','Proyectos'],['media','Media Kit'],['publicar','Publicar']]){
 const b=el('button',label);b.type='button';b.setAttribute('aria-current',currentTab===id?'page':'false');
 b.onclick=()=>{currentTab=id;draw()};tabs.append(b);
}
const intro=el('div');intro.className='portfolio-page';
intro.append(el('h3','Tu estudio creativo'),el('p','Todo lo que necesitas para mostrar tu trabajo a las marcas, paso a paso, sin enlaces de subida ni ajustes innecesarios.'));
const cards=el('div');cards.className='home-quick';
for(const [id,label] of [['perfil','1 · Editar perfil y colores'],['trabajos','2 · Subir proyectos'],['media','3 · Media Kit'],['publicar','4 · Revisar y exportar']]){
 const b=el('button',label);b.type='button';b.onclick=()=>{currentTab=id;draw()};cards.append(b);
}
intro.append(cards,el('p','Los borradores se guardan en este dispositivo. Ningún cambio se publica automáticamente.'));
const projectActions=el('div');projectActions.className='portfolio-editor-actions';projectActions.append(add);
projects.prepend(projectActions);
const publishing=el('div');publishing.className='portfolio-page';
const actions=el('div');actions.className='portfolio-editor-actions';
actions.append(preview,publicPreview,release,review,exportButton);
publishing.append(el('h3','Vista previa y publicación'),el('p','Tus fotos y videos locales aparecen en la vista previa. Descargar genera un HTML con los archivos incluidos hasta 14 MB; una web pública en GitHub necesita publicar esos archivos por separado con tu aprobación.'),actions,releaseStatus,frame);
saveState=el('p','✓ Autoguardado local activo');saveState.className='portfolio-save-status';
panel.append(tabs,saveState);
if(currentTab==='inicio')panel.append(intro);
else if(currentTab==='perfil')panel.append(profile);
else if(currentTab==='trabajos')panel.append(projects);
else if(currentTab==='media'){const section=el('div');section.className='portfolio-page';section.append(kit);panel.append(section)}
else panel.append(publishing);
if(currentTab==='perfil'||currentTab==='trabajos'||currentTab==='media'){
 const footer=el('div');footer.className='portfolio-editor-actions';footer.append(store);
 if(currentTab==='perfil'){const next=el('button','Siguiente: proyectos →');next.type='button';next.onclick=()=>{currentTab='trabajos';draw()};footer.append(next)}
 if(currentTab==='trabajos'){const next=el('button','Siguiente: Media Kit →');next.type='button';next.onclick=()=>{currentTab='media';draw()};footer.append(next)}
 if(currentTab==='media'){const next=el('button','Siguiente: revisar →');next.type='button';next.onclick=()=>{currentTab='publicar';draw()};footer.append(next)}
 panel.append(footer);
}
};draw();
}