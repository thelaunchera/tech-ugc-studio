// Browser adapter; host supplies a short-lived authenticated token.
// No credentials or upload session URLs are persisted or logged.
export function createDriveMediaClient({apiOrigin,getToken,sessionMode=false,request=fetch}){
 const base=new URL(apiOrigin);
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Invalid API origin');
 if(!sessionMode&&typeof getToken!=='function')throw Error('Authentication required');
 async function authHeaders(){if(sessionMode)return {};const token=await getToken();if(typeof token!=='string'||!token)throw Error('Please sign in');return {Authorization:'Bearer '+token};}
 async function post(path,body,signal){
  const res=await request(new URL(path,base),{method:'POST',headers:{...await authHeaders(),'Content-Type':'application/json'},body:JSON.stringify(body),signal,credentials:sessionMode?'include':'omit',redirect:'error',cache:'no-store'});
  if(!res.ok)throw Error(res.status===401?'Please sign in':res.status===429?'Upload limit reached. Try again later.':'Unable to save file. Please retry.');
  return res.json();
 }
 async function get(path,signal){
  const res=await request(new URL(path,base),{headers:await authHeaders(),signal,credentials:sessionMode?'include':'omit',redirect:'error',cache:'no-store'});
  if(!res.ok)throw Error(res.status===401?'Please sign in':'Library unavailable. Please retry.');
  return res;
 }
 async function confirm(receipt,signal){
  const result=await post('/v1/media/complete',{grantId:receipt.grantId,fileId:receipt.fileId},signal);
  if(typeof result.mediaId!=='string'||!result.mediaId)throw Error('Unable to confirm file');
  return result;
 }
 return Object.freeze({
  confirm,
  async list({offset=0,signal}={}){
   if(!Number.isSafeInteger(offset)||offset<0||offset>10000)throw Error('Invalid page');
   const data=await (await get('/v1/media?offset='+offset,signal)).json();
   if(!Array.isArray(data.items)||data.items.length>50||!(data.nextOffset===null||Number.isSafeInteger(data.nextOffset)&&data.nextOffset>offset&&data.nextOffset<=10000))throw Error('Invalid library response');
   return data;
  },
  async download(item,{signal}={}){
   if(!item||typeof item.mediaId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.mediaId)||!Number.isSafeInteger(item.sizeBytes)||item.sizeBytes<1||item.sizeBytes>104857600||typeof item.filename!=='string'||!item.filename||item.filename.length>255||!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'].includes(item.mimeType))throw Error('Invalid media');
   const res=await get('/v1/media/'+encodeURIComponent(item.mediaId)+'/content',signal);
   if(res.status!==200||res.headers.get('Content-Type')?.split(';')[0]!==item.mimeType||Number(res.headers.get('Content-Length'))!==item.sizeBytes||!res.body){await res.body?.cancel();throw Error('Unexpected file response');}
   const reader=res.body.getReader();const chunks=[];let total=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>item.sizeBytes){await reader.cancel();throw Error('Unexpected file size');}chunks.push(value);}}finally{reader.releaseLock();}
   if(total!==item.sizeBytes)throw Error('Incomplete download');
   return new File(chunks,item.filename,{type:item.mimeType});
  },
  async upload(file,{onProgress=()=>{},signal}={}){
   if(!(file instanceof Blob)||!file.name||file.size<1||file.size>16777216||!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'].includes(file.type))throw Error('Selecciona una foto o video compatible de hasta 16 MiB.');
   onProgress({phase:'uploading',percent:5});
   const controller=new AbortController();const cancel=()=>controller.abort();if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});const timer=setTimeout(cancel,45000);try{
   const response=await request(new URL('/v1/media/native',base),{method:'POST',headers:{...await authHeaders(),'Content-Type':file.type,'X-Media-Name':encodeURIComponent(file.name)},body:file,signal:controller.signal,credentials:sessionMode?'include':'omit',redirect:'error',cache:'no-store'});
   if(!response.ok)throw Error(response.status===401?'Inicia sesión':response.status===413?'Espacio de biblioteca agotado':response.status===400?'El servidor rechazó el formato o tamaño del archivo':response.status===403?'El servidor rechazó el origen de la solicitud':response.status===404?'Ruta de subida no disponible':response.status===503?'Servicio de archivos temporalmente no disponible':'No se pudo guardar el archivo (HTTP '+response.status+').');
   const result=await response.json();if(!result.mediaId)throw Error('Guardado no confirmado');
   onProgress({phase:'saved',percent:100});if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('ugc-private-media-saved',{detail:result}));return result;
   }catch(err){if(controller.signal.aborted)throw Error('No se confirmó la subida. Comprueba la biblioteca antes de reintentar.');throw err;}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
  }
 });
}
