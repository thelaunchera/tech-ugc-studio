import {createDriveMediaClient} from './drive-media-client.js';
// All readings are local to this browser. This module never uploads data.
const el=(tag,txt)=>{const node=document.createElement(tag);if(txt!==undefined)node.textContent=txt;return node};
function readWorkspace(){
 const raw=localStorage.getItem('ugc-studio-v1')||'{}';
 const parsed=JSON.parse(raw);
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('El almacenamiento de registros no tiene el formato esperado.');
 return Object.fromEntries(Object.entries(parsed).map(([name,rows])=>{
  if(!Array.isArray(rows))throw Error('La colección '+name+' no tiene el formato esperado.');
  return [name,rows.length];
 }));
}
function readPortfolio(){
 const raw=localStorage.getItem('ugc-portfolio-draft-v1');
 if(!raw)return {projects:0,approved:0,exists:false};
 const draft=JSON.parse(raw);
 if(!draft||!Array.isArray(draft.items))throw Error('El borrador de Portfolio no tiene el formato esperado.');
 return {projects:draft.items.length,approved:draft.items.filter(x=>x?.approved).length,exists:true};
}
function countMedia(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('ugc-portfolio-media',1);
  request.onerror=()=>reject(Error('No se pudo leer la biblioteca de archivos.'));
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('files'))request.result.createObjectStore('files')};
  request.onsuccess=()=>{
   const db=request.result;let count=0,bytes=0;const entries=[];
   try{
    const tx=db.transaction('files','readonly');
    tx.objectStore('files').openCursor().onsuccess=e=>{
     const cursor=e.target.result;
     if(cursor){count++;bytes+=cursor.value?.size||0;entries.push({id:String(cursor.key),size:cursor.value?.size||0});cursor.continue()}
    };
    tx.oncomplete=()=>{db.close();resolve({count,bytes,entries})};
    tx.onerror=()=>{db.close();reject(Error('No se pudieron consultar los archivos.'))};
   }catch(e){db.close();reject(e)}
  };
 });
}
const formatBytes=n=>n<1024?String(n)+' B':n<1024*1024?(n/1024).toFixed(1)+' KB':(n/(1024*1024)).toFixed(1)+' MB';
export function inspectMediaReferences(records,draft,entries){
 const refs=new Set();const add=id=>{if(typeof id==='string'&&id.trim())refs.add(id)};
 for(const rows of Object.values(records||{})){if(!Array.isArray(rows))continue;for(const row of rows){if(!row||typeof row!=='object')continue;add(row.LocalPhotoId);add(row.LocalMediaId);const sample=row['Imagen de muestra'];if(typeof sample==='string'&&sample.startsWith('local-media:'))add(sample.slice(12));}}
 add(draft?.photoFile);for(const item of draft?.items||[]){add(item?.photoFile);add(item?.videoFile)}
 const stored=new Set(entries.map(e=>e.id));return {referenced:entries.filter(e=>refs.has(e.id)).length,missing:[...refs].filter(id=>!stored.has(id)).length,unreferenced:entries.filter(e=>!refs.has(e.id)).length,unreferencedBytes:entries.filter(e=>!refs.has(e.id)).reduce((n,e)=>n+e.size,0)};
}
export async function summarizeAccountMedia(list){let offset=0,bytes=0,count=0;const seen=new Set();do{const page=await list({offset});if(!Array.isArray(page?.items)||page.items.length>50)throw Error('Inventario inválido');for(const item of page.items){if(!item?.mediaId||seen.has(item.mediaId)||!Number.isSafeInteger(item.sizeBytes)||item.sizeBytes<0||!Number.isSafeInteger(bytes+item.sizeBytes))throw Error('Inventario incompleto o inconsistente');seen.add(item.mediaId);bytes+=item.sizeBytes;count++}const next=page.nextOffset;if(next!==null&&(!Number.isSafeInteger(next)||next<=offset||next>10000))throw Error('Paginación inválida');offset=next}while(offset!==null);return {count,bytes}}
export function migrationDiagnostics(root){
 const panel=el('section');panel.id='ugc-migration-diagnostics';
 panel.append(el('h3','Diagnóstico de tus datos'),el('p','Esta revisión se ejecuta solo en este dispositivo. No accede a AppDeploy ni envía archivos a GitHub.'));
 const status=el('p','Puedes revisar cuántos registros y archivos están guardados aquí.');status.setAttribute('role','status');
 const results=el('div');const check=el('button','Revisar datos locales');check.type='button';
 check.onclick=async()=>{
  check.disabled=true;status.textContent='Revisando datos de este dispositivo…';results.replaceChildren();
  try{
   const [counts,portfolio,media]=await Promise.all([Promise.resolve().then(readWorkspace),Promise.resolve().then(readPortfolio),countMedia()]);
   const total=Object.values(counts).reduce((a,b)=>a+b,0);
   const refs=inspectMediaReferences(JSON.parse(localStorage.getItem('ugc-studio-v1')||'{}'),JSON.parse(localStorage.getItem('ugc-portfolio-draft-v1')||'{}'),media.entries);
   const summary=el('p',total+' registros en '+Object.keys(counts).length+' colecciones · '+portfolio.projects+' proyectos del Portfolio ('+portfolio.approved+' aprobados) · '+media.count+' archivos ('+formatBytes(media.bytes)+').');
   results.append(summary,el('p','Archivos referenciados: '+refs.referenced+' · Referencias sin archivo en este dispositivo: '+refs.missing),el('p','Archivos sin referencia reconocida: '+refs.unreferenced+' ('+formatBytes(refs.unreferencedBytes)+'). No se eliminará ninguno. Pueden ser archivos de otros borradores o versiones.'));
   const detail=el('details'),heading=el('summary','Ver registros por sección');detail.append(heading);
   for(const [name,n] of Object.entries(counts).sort(([a],[b])=>a.localeCompare(b)))detail.append(el('p',name+': '+n));
   results.append(detail);try{if(navigator.storage?.estimate){const estimate=await navigator.storage.estimate();if(Number.isFinite(estimate.usage)&&Number.isFinite(estimate.quota)&&estimate.quota>0)results.append(el('p','Almacenamiento estimado del sitio en este navegador: '+formatBytes(estimate.usage)+' de '+formatBytes(estimate.quota)+'. Incluye otros datos locales; no es la cuota de Neon.'))}}catch{}
   const when=localStorage.getItem('ugc-last-backup-export-v1');
   results.append(el('p',when?'Último intento de descarga de respaldo: '+new Date(when).toLocaleString('es-US')+'. Comprueba que el archivo esté en Archivos.':'No se ha registrado una descarga de respaldo desde esta versión del Studio.'));
   results.append(el('p','Sincronización: consulta Integraciones para comprobar los registros remotos. Este diagnóstico solo examina este dispositivo; no verifica Drive ni recupera AppDeploy.'));
   status.textContent='Revisión local completada. No se modificó ningún dato.';
  }catch(e){status.textContent='No se pudo completar la revisión: '+e.message}
  finally{check.disabled=false}
 };
 panel.append(check,status,results);
 const remote=el('section');remote.append(el('h4','Inventario privado de la cuenta'),el('p','Consulta solo los tamaños registrados en la biblioteca. No descarga archivos. El límite configurado para archivos nativos es 512 MiB en total y 16 MiB por archivo. El inventario puede incluir referencias históricas y no mide el uso total de Neon.'));
 const remoteStatus=el('p');remoteStatus.setAttribute('role','status');const inspect=el('button','Consultar inventario de mi cuenta');inspect.type='button';inspect.onclick=async()=>{inspect.disabled=true;remoteStatus.textContent='Consultando inventario…';const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);try{const client=createDriveMediaClient({apiOrigin:location.origin,sessionMode:true});const result=await summarizeAccountMedia(args=>client.list({...args,signal:controller.signal}));if(remote.isConnected)remoteStatus.textContent=result.count+' archivos registrados · '+(result.bytes/1048576).toFixed(2)+' MiB según inventario. No equivale al almacenamiento real facturado ni al espacio restante.'}catch{if(remote.isConnected)remoteStatus.textContent='No se confirmó el inventario completo. No se modificó ningún archivo.'}finally{clearTimeout(timer);inspect.disabled=false}};remote.append(inspect,remoteStatus);panel.append(remote);root.append(panel);
}
