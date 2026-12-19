const keys=['ugc-studio-v1','ugc-portfolio-draft-v1','ugc-portfolio-release-candidate-v1','ugc-notification-preferences-v1','ugc-integration-links-v1','ugc-theme','ugc-start-module','ugc-display-name','ugc-nav-favorites','ugc-motion-mode','ugc-workspace-density','ugc-button-style','ugc-dashboard-hero'];
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('ugc-portfolio-media',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function files(){const db=await openDB();try{return await new Promise((resolve,reject)=>{const rows=[];const tx=db.transaction('files','readonly');const r=tx.objectStore('files').openCursor();r.onsuccess=()=>{const c=r.result;if(c){rows.push([c.key,c.value]);c.continue()}};tx.oncomplete=()=>resolve(rows);tx.onabort=tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
function encode(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob)})}
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const signature=r=>JSON.stringify(Object.entries(r).filter(([,v])=>v!==null&&v!==undefined&&v!=='').sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,typeof v==='string'?v.trim():v]));
async function restore(file){
const p=JSON.parse(await file.text());if(!plain(p)||p.format!=='tech-ugc-backup'||p.version!==1||!plain(p.records)||!Array.isArray(p.media))throw Error('Formato de respaldo inválido');
const expected=new Map();const next=new Map();let added=0;const conflicts=[];
for(const [k,v] of Object.entries(p.records)){if(!keys.includes(k)||typeof v!=='string')throw Error('Registro de respaldo inválido');const current=localStorage.getItem(k);expected.set(k,current);
if(k==='ugc-portfolio-release-candidate-v1')continue;
if(k==='ugc-studio-v1'){const incoming=JSON.parse(v),existing=JSON.parse(current||'{}');if(!plain(incoming)||!plain(existing))throw Error('Colecciones inválidas');const merged=Object.create(null);for(const source of [existing,incoming])for(const [name,rows] of Object.entries(source)){if(!Array.isArray(rows)||!rows.every(plain)||['__proto__','constructor','prototype'].includes(name))throw Error('Colección inválida');const dest=merged[name]||[];const seen=new Set(dest.map(signature));for(const row of rows){
 if(source===incoming&&name==='Producción'&&row.DeviceStoryboard===true&&Array.isArray(row.AnimationScenes)){
  const previous=dest.find(item=>item.DeviceStoryboard===true&&item.AnimationSeries===row.AnimationSeries&&item.AnimationEpisode===row.AnimationEpisode&&Array.isArray(item.AnimationScenes));
  if(previous){
   for(const scene of row.AnimationScenes){
    const existingScene=previous.AnimationScenes.find(s=>s.id===scene.id);
    if(!existingScene)previous.AnimationScenes.push(scene);
    else if(!existingScene.LocalMediaId&&scene.LocalMediaId){existingScene.LocalMediaId=scene.LocalMediaId;existingScene.imageReady=true}
   }
   if(!previous.LocalAvatarId&&row.LocalAvatarId)previous.LocalAvatarId=row.LocalAvatarId;
   continue;
  }
 }
 const s=signature(row);if(!seen.has(s)){dest.push(row);seen.add(s);if(source===incoming)added++}}merged[name]=dest}next.set(k,JSON.stringify(merged));continue}
if(k==='ugc-portfolio-draft-v1'){const d=JSON.parse(v);if(!plain(d)||!Array.isArray(d.items)||!d.items.every(plain))throw Error('Borrador inválido')}
if(k==='ugc-notification-preferences-v1'||k==='ugc-integration-links-v1'){if(!plain(JSON.parse(v)))throw Error('Preferencias inválidas')}
if(k==='ugc-nav-favorites'){const a=JSON.parse(v);if(!Array.isArray(a)||a.length>6||a.some(x=>typeof x!=='string'||x.length>80)||new Set(a).size!==a.length)throw Error('Favoritos inválidos')}const enums={'ugc-theme':['light','dark'],'ugc-motion-mode':['system','subtle','off'],'ugc-workspace-density':['comfortable','compact'],'ugc-button-style':['soft','pill','square'],'ugc-dashboard-hero':['glow','solid','editorial','aurora','grid','spotlight']};if(Object.hasOwn(enums,k)&&!enums[k].includes(v))throw Error('Preferencia inválida');if(current===null)next.set(k,v);else if(current!==v)conflicts.push(k);
}
const existingFiles=new Map(await files()),incomingFiles=new Map();for(const m of p.media){if(!plain(m)||typeof m.id!=='string'||!m.id||incomingFiles.has(m.id)||typeof m.data!=='string'||typeof m.type!=='string'||!/^image\/(jpeg|png|webp|heic|heif)$|^video\/(mp4|quicktime|webm)$/.test(m.type)||!m.data.startsWith('data:'+m.type+';base64,'))throw Error('Archivo multimedia inválido o duplicado');const bytes=atob(m.data.split(',')[1]);const blob=new File([Uint8Array.from(bytes,c=>c.charCodeAt(0))],String(m.name||'media'),{type:m.type});incomingFiles.set(m.id,blob);if(existingFiles.has(m.id)){const old=existingFiles.get(m.id);if(await encode(old)!==await encode(blob))throw Error('Conflicto de identificador multimedia: '+m.id)}}
if(!confirm('Importar '+added+' registros nuevos y '+[...incomingFiles.keys()].filter(k=>!existingFiles.has(k)).length+' archivos nuevos. Se conservarán '+conflicts.length+' configuraciones o borradores existentes. La versión preparada para publicación no se restaurará. ¿Continuar?'))return 'Restauración cancelada';
const db=await openDB();const previous=new Map([...next.keys()].map(k=>[k,localStorage.getItem(k)]));try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');for(const [id,blob] of incomingFiles)if(!existingFiles.has(id))tx.objectStore('files').add(blob,id);tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error)});if(typeof localStorage.restoreLocal==='function'){
 await localStorage.restoreLocal(next,expected);
 return 'Restauración guardada. '+added+' registros añadidos y '+incomingFiles.size+' archivos verificados. Abre el Studio local.';
}try{if(next.has('ugc-studio-v1')){const current=localStorage.getItem('ugc-studio-v1');if(current!==null)localStorage.setItem('ugc-before-sync-'+crypto.randomUUID(),current);localStorage.setItem('ugc-sync-dirty-v1','yes');}for(const [k,v] of next)localStorage.setItem(k,v)}catch(e){for(const [k,v] of previous){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}throw Error('No se pudieron guardar los registros; los archivos nuevos pueden permanecer sin referencias. '+e.message)}}finally{db.close()}return 'Restauración guardada. Recarga el Studio antes de seguir editando.';
}
export function backupCenter(root){const section=document.createElement('section');section.id='ugc-full-backup';const title=document.createElement('h3');title.textContent='Respaldo privado de este dispositivo';const info=document.createElement('p');info.textContent='Incluye los registros, borradores y preferencias guardados en este dispositivo y su biblioteca multimedia local. No incluye los originales de Neon, credenciales ni permisos push. Para datos de la cuenta usa también la copia privada de tu cuenta.';const button=document.createElement('button');button.textContent='Exportar respaldo completo';button.type='button';const status=document.createElement('p');status.setAttribute('role','status');const latest=document.createElement('p');const last=localStorage.getItem('ugc-last-backup-export-v1');latest.textContent=last?'Última exportación iniciada: '+new Date(last).toLocaleString('es-US')+'. Comprueba que el archivo esté guardado en Archivos.':'Todavía no hay exportaciones registradas en este dispositivo.';button.onclick=async()=>{button.disabled=true;try{const records=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null));const media=[];for(const [id,blob] of await files()){if(!(blob instanceof Blob))throw Error('Archivo multimedia inválido');media.push({id,name:blob.name||'',type:blob.type,data:await encode(blob)})}const payload={format:'tech-ugc-backup',version:1,createdAt:new Date().toISOString(),records,media};const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='tech-ugc-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);const now=new Date().toISOString();localStorage.setItem('ugc-last-backup-export-v1',now);latest.textContent='Exportación iniciada: '+new Date(now).toLocaleString('es-US')+'. Comprueba el archivo en Descargas o Archivos.';status.textContent='Descarga iniciada: '+media.length+' archivos multimedia. Contiene datos privados sin cifrar: guárdalo en un lugar seguro.'}catch(e){status.textContent='No se pudo exportar: '+e.message}finally{button.disabled=false}};const input=document.createElement('input');input.type='file';input.accept='.json,application/json';const inspect=document.createElement('button');inspect.textContent='Verificar archivo sin restaurarlo';inspect.type='button';
inspect.onclick=async()=>{
 if(!input.files[0]){status.textContent='Selecciona primero el archivo de respaldo que guardaste.';return}
 inspect.disabled=true;status.textContent='Comprobando el contenido del archivo…';
 try{
  const p=JSON.parse(await input.files[0].text());
  if(!plain(p)||p.format!=='tech-ugc-backup'||p.version!==1||!plain(p.records)||!Array.isArray(p.media))throw Error('El archivo no corresponde a un respaldo completo de Tech UGC Studio.');
  let total=0;const types=[];
  for(const [name,raw] of Object.entries(p.records)){
   if(!keys.includes(name)||typeof raw!=='string')throw Error('Registro de configuración no válido.');
   if(name==='ugc-studio-v1'){
    const collections=JSON.parse(raw);
    if(!plain(collections))throw Error('Colecciones inválidas.');
    for(const [k,rows] of Object.entries(collections)){
     if(!Array.isArray(rows)||!rows.every(plain)||['__proto__','constructor','prototype'].includes(k))throw Error('Colección inválida: '+k);
     total+=rows.length;
    }
   }
   if(name==='ugc-portfolio-draft-v1'){
    const d=JSON.parse(raw);if(!plain(d)||!Array.isArray(d.items)||!d.items.every(plain))throw Error('Borrador de Portfolio inválido.');
   }
  }
  const seen=new Set();
  for(const m of p.media){
   if(!plain(m)||typeof m.id!=='string'||!m.id||seen.has(m.id)||typeof m.type!=='string'||typeof m.data!=='string'||!['image/jpeg','image/png','image/webp','image/heic','image/heif','video/mp4','video/quicktime','video/webm'].includes(m.type)||!m.data.startsWith('data:'+m.type+';base64,'))throw Error('Referencia multimedia inválida.');
   seen.add(m.id);types.push(m.type);
  }
  const date=p.createdAt?new Date(p.createdAt):null;
  const dateText=date&&!Number.isNaN(date.getTime())?date.toLocaleString('es-US'):'fecha no disponible';
  status.textContent='✓ Estructura válida · '+total+' registros · '+p.media.length+' archivos multimedia · respaldo: '+dateText+'. No se modificó ningún dato. Esta comprobación no garantiza que cada foto o video pueda reproducirse.';
 }catch(e){status.textContent='No se pudo verificar el respaldo: '+e.message}
 finally{inspect.disabled=false}
};
const recover=document.createElement('button');recover.textContent='Restaurar respaldo';recover.type='button';recover.onclick=async()=>{if(!input.files[0]){status.textContent='Selecciona un respaldo JSON';return}recover.disabled=button.disabled=true;try{status.textContent=await restore(input.files[0]);if(status.textContent.startsWith('Restauración guardada')){
 if(document.getElementById('inventory')){document.getElementById('inventory').textContent=status.textContent;status.scrollIntoView({block:'center'})}
 else location.reload()
}}catch(e){status.textContent=e.name==='QuotaExceededError'?'Falta espacio en el navegador. Conserva el JSON y abre la página en Safari. No borres los datos del sitio.':'No se pudo restaurar: '+e.message}finally{recover.disabled=button.disabled=false}};section.append(title,info,latest,button,input,inspect,recover,status);root.append(section)}

/* Emergency owner-only UI: export local portfolio candidates without publishing or contacting the cloud. */
export function portfolioDeviceRecovery(root){
 const section=document.createElement('section');section.id='ugc-portfolio-device-recovery';
 const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
 const status=make('p','');status.setAttribute('role','status');
 const list=document.createElement('div');
 const settings=make('button','Guardar ajustes del portafolio');settings.type='button';
 const scan=make('button','Buscar fotos y videos en este dispositivo');scan.type='button';
 const download=(blob,name)=>{const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)};
 settings.onclick=()=>{try{
  const records={};for(const k of ['ugc-creator-settings-draft-v1','ugc-portfolio-draft-v1','ugc-portfolio-release-candidate-v1']){const local=localStorage.getItem(k),session=sessionStorage.getItem(k);if(local!==null||session!==null)records[k]={local,session}}
  if(!Object.keys(records).length){status.textContent='No se encontraron ajustes locales en este dispositivo.';return}
  download(new Blob([JSON.stringify({format:'ugc-portfolio-device-recovery',version:1,createdAt:new Date().toISOString(),records},null,2)],{type:'application/json'}),'ugc-portfolio-ajustes-'+new Date().toISOString().slice(0,10)+'.json');status.textContent='Descarga iniciada. Conserva este archivo privado en Archivos.';
 }catch{status.textContent='No se pudieron leer los ajustes locales.'}};
 scan.onclick=async()=>{scan.disabled=true;list.replaceChildren();status.textContent='Buscando archivos locales…';try{
  const rows=(await files()).filter(([,blob])=>blob instanceof Blob&&/^(image|video)\//.test(blob.type));status.textContent=rows.length+' archivos locales encontrados. No implica que estén publicados.';
  for(const [id,blob] of rows){const row=document.createElement('div');const name=String(blob.name||id).replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,150)||'media';const ext=({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/heic':'.heic','image/heif':'.heif','video/mp4':'.mp4','video/quicktime':'.mov','video/webm':'.webm'})[blob.type]||'';const filename=name.includes('.')?name:name+ext;
   row.append(make('span',filename+' · '+(blob.size/1048576).toFixed(1)+' MB '));const save=make('button','Guardar');save.type='button';save.onclick=()=>download(blob,filename);row.append(save);list.append(row)}
 }catch{status.textContent='No se pudo leer la biblioteca local. No se modificaron archivos.'}finally{scan.disabled=false}};
 section.append(make('h3','Recuperar portafolio de este dispositivo'),make('p','Copia privada de solo lectura. Puede incluir borradores no publicados; revisa cada archivo antes de compartirlo. No publica, no restaura y no usa Neon.'),settings,scan,status,list);root.append(section);
}
