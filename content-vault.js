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
