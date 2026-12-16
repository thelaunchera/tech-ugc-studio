// Owner-authenticated native storage; no external service, new quota or public publication.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const COVER_MAX_BYTES=16*1024*1024;
export function isCover(row){return !!row&&(row.VaultType==='Cover'||/cover|portada/i.test(row.Categoría||''))}
export function isThumbnailCover(row){return isCover(row)&&(/^[0-9a-f]{64}$/i.test(row.CoverChecksum||'')||String(row.Notas||'').startsWith('Thumbnail Studio · '))}
export function nativeCoverId(row){return isCover(row)&&/^[0-9a-f]{64}$/i.test(row.CoverChecksum||'')&&UUID.test(row.NativeMediaId||'')?row.NativeMediaId:null}
export async function coverDigest(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
export function findSavedCover(rows,checksum,project){return (rows||[]).find(c=>isCover(c)&&c.ClipId&&c.LocalMediaId&&c.CoverChecksum===checksum&&String(c.VaultProject||'')===String(project||''))}
function validateBlob(blob){if(!(blob instanceof Blob)||blob.type!=='image/png'||!blob.size||blob.size>COVER_MAX_BYTES)throw Error('La portada PNG debe tener entre 1 byte y 16 MiB.')}
const opts={credentials:'include',redirect:'error',cache:'no-store'};
export async function downloadNativeCover(row,{request=fetch,signal}={}){
 signal=signal||AbortSignal.timeout(30000);
 const id=nativeCoverId(row);if(!id)throw Error('No existe una copia privada confirmada.');
 const response=await request('/v1/media/'+encodeURIComponent(id)+'/content',{...opts,signal});
 if(response.status!==200||response.headers.get('Content-Type')?.split(';')[0]!=='image/png')throw Error(response.status===401?'La sesión necesita renovarse.':'No se pudo recuperar la portada privada.');
 const length=Number(response.headers.get('Content-Length'));if(length>COVER_MAX_BYTES)throw Error('La portada excede la cuota por archivo.');
 const blob=await response.blob();validateBlob(blob);
 if(length&&length!==blob.size)throw Error('La descarga de la portada está incompleta.');
 if(row.CoverChecksum&&await coverDigest(blob)!==row.CoverChecksum)throw Error('No se pudo verificar la integridad de la portada.');
 return blob;
}
export async function uploadNativeCover(blob,name,{request=fetch,signal,digest}={}){
 signal=signal||AbortSignal.timeout(90000);
 validateBlob(blob);const checksum=digest||await coverDigest(blob);
 const response=await request('/v1/media/native',{...opts,method:'POST',headers:{'Content-Type':'image/png','X-Media-Name':encodeURIComponent(String(name||'cover.png').slice(0,200))},body:blob,signal});
 if(!response.ok)throw Error(response.status===413?'La biblioteca privada alcanzó su límite de espacio. Tu copia local se conserva.':response.status===401?'La sesión necesita renovarse. Tu copia local se conserva.':'No se confirmó la copia privada. Puedes reintentar sin crear otra portada.');
 const saved=await response.json();
 if(!UUID.test(saved.mediaId||'')||saved.mimeType!=='image/png'||saved.sizeBytes!==blob.size)throw Error('La respuesta de almacenamiento no se pudo verificar.');
 // Confirm full authenticated delivery and byte integrity before linking metadata.
 await downloadNativeCover({VaultType:'Cover',NativeMediaId:saved.mediaId,CoverChecksum:checksum},{request,signal});
 return {mediaId:saved.mediaId,checksum};
}
export async function resolveCoverBlob(row,readLocal,{request=fetch,signal}={}){
 let local;try{if(row?.LocalMediaId)local=await readLocal(row.LocalMediaId)}catch{}
 if(local instanceof Blob&&local.size){if(!row.CoverChecksum||await coverDigest(local)===row.CoverChecksum)return local}
 if(!nativeCoverId(row))throw Error('El archivo aún no está sincronizado y no se encuentra en este dispositivo.');
 return downloadNativeCover(row,{request,signal});
}
