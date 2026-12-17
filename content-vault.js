export const vaultTypes=['Clip original','Video editado','Cover','Fotografía','Referencia visual','Audio','Sin clasificar'];
export function vaultCategory(c){return vaultTypes.includes(c.VaultType)?c.VaultType:/referencia/i.test(c.Categoría||'')?'Referencia visual':/cover|portada/i.test(c.Categoría||'')?'Cover':/editado|final/i.test(c.Categoría||'')?'Video editado':/foto|imagen/i.test(c.Categoría||'')?'Fotografía':/audio|voz|music/i.test(c.Categoría||'')?'Audio':/grabaci[oó]n|video|clip/i.test(c.Categoría||'')?'Clip original':'Sin clasificar'}
export function vaultProjects(c,projects){const names=projects.filter(p=>c.ClipId&&((Array.isArray(p.ClipsVinculados)&&p.ClipsVinculados.includes(c.ClipId))||Object.values(p.Storyboard||{}).some(x=>x?.clipId===c.ClipId||x?.referenceClipId===c.ClipId))).map(p=>p.Título).filter(Boolean);if(c.VaultProject)names.push(c.VaultProject);return [...new Set(names)]}
export function vaultMatches(c,projects,{type='',project=''}={}){const names=vaultProjects(c,projects);return (!type||vaultCategory(c)===type)&&(!project||(project==='__unassigned'?!names.length:names.includes(project)))}
export function clipReferences(c,projects,calendar){if(!c.ClipId)return false;return projects.some(p=>Object.values(p.Storyboard||{}).some(s=>s?.clipId===c.ClipId||s?.referenceClipId===c.ClipId))||calendar.some(p=>p.CoverClipId===c.ClipId)}

const mediaUUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const hasPrivateMedia=row=>mediaUUID.test(row?.NativeMediaId||'');
export async function vaultDigest(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')}
export async function findReusableVaultFile(file,rows,readLocal){
 const checksum=await vaultDigest(file);
 const seen=new Set();
 for(const row of rows||[]){if(!row.LocalMediaId||seen.has(row.LocalMediaId)||![row.MediaChecksum,row.CoverChecksum].includes(checksum))continue;seen.add(row.LocalMediaId);try{const old=await readLocal(row.LocalMediaId);if(old instanceof Blob&&old.size===file.size&&old.type===file.type&&await vaultDigest(old)===checksum)return {checksum,localId:row.LocalMediaId}}catch{}}
 return {checksum,localId:null};
}
export function replaceVaultMedia(row,{localId,checksum,file}){
 const next={...row,LocalMediaId:localId,MediaChecksum:checksum,'Archivo original':file.name};
 delete next.NativeMediaId;delete next.CoverChecksum;
 return next;
}
export async function downloadVaultMedia(row,{request=fetch,signal}={}){
 if(!hasPrivateMedia(row))throw Error('No hay copia privada vinculada.');
 const res=await request('/v1/media/'+encodeURIComponent(row.NativeMediaId)+'/content',{credentials:'include',cache:'no-store',redirect:'error',signal:signal||AbortSignal.timeout(30000)});
 const mime=(res.headers.get('content-type')||'').split(';')[0];
 if(res.status!==200||!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'].includes(mime))throw Error('No se confirmó el archivo privado.');
 const max=16*1048576,len=Number(res.headers.get('content-length'));
 if(len>max||!res.body)throw Error('Archivo privado fuera de límite.');
 const reader=res.body.getReader(),chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('Archivo privado fuera de límite.')}chunks.push(value)}}finally{reader.releaseLock()}
 if(!size||(len&&len!==size))throw Error('Descarga incompleta.');
 const blob=new Blob(chunks,{type:mime});
 // The portfolio copy may be optimized, so it is not necessarily byte-identical to the local original.
 return blob;
}

export function vaultMediaChoices(rows,kind='visual'){
 const seen=new Set(),out=[];
 for(const row of rows||[]){if(!row?.LocalMediaId&&!hasPrivateMedia(row))continue;const key=row.LocalMediaId||row.NativeMediaId;if(seen.has(key))continue;const name=String(row['Archivo original']||row.Título||'Archivo');const type=vaultCategory(row);const image=/\.(png|jpe?g|webp|heic|heif|gif)$/i.test(name)||['Fotografía','Cover','Referencia visual'].includes(type);const video=/\.(mp4|mov|m4v|webm)$/i.test(name)||['Clip original','Video editado'].includes(type);if(kind==='image'? !image : !(image||video))continue;seen.add(key);out.push({row,key,label:String(row.Título||name).slice(0,120)})}
 return out;
}
async function readVaultLocal(id){
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('ugc-portfolio-media',1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('files'))q.result.createObjectStore('files')};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 try{return await new Promise((resolve,reject)=>{const q=db.transaction('files','readonly').objectStore('files').get(id);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}finally{db.close()}
}
export async function resolveVaultFile(row,{readLocal=readVaultLocal,request=fetch,signal,kind='visual',maxBytes=80*1048576}={}){
 let file;try{if(row?.LocalMediaId)file=await readLocal(row.LocalMediaId)}catch{}
 if(!(file instanceof Blob)||!file.size){if(!hasPrivateMedia(row))throw Error('El original solo está disponible en el dispositivo donde se guardó.');file=await downloadVaultMedia(row,{request,signal})}
 if(file.size>maxBytes||!(kind==='image'?file.type.startsWith('image/'): /^(image|video)\//.test(file.type)))throw Error('Archivo incompatible o demasiado grande para este editor.');
 if(row.CoverChecksum&&await vaultDigest(file)!==row.CoverChecksum)throw Error('La integridad de la portada no coincide.');
 return new File([file],file.name||row['Archivo original']||row.Título||'archivo',{type:file.type});
}
