// Prepare a portfolio-ready copy without changing the original on the device.
export const portfolioPhotoAccept='image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png,.webp';
export function isPortfolioPhoto(file){
 return !!file&&(/^(image\/(jpeg|png|webp|heic|heif|heic-sequence|heif-sequence))$/i.test(file.type||'')||((!file.type||file.type==='application/octet-stream')&&/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name||'')));
}
// Safari Files may omit MIME or report a generic binary type for valid video.
export const portfolioVideoAccept='video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm';
export function portfolioVideoMime(file){
 if(!file)return '';
 const mime=String(file.type||'').toLowerCase().split(';')[0];
 if(['video/mp4','video/quicktime','video/webm'].includes(mime))return mime;
 if(!['','application/octet-stream','video/x-m4v','application/mp4'].includes(mime))return '';
 const ext=/\.(mp4|m4v|mov|webm)$/i.exec(file.name||'')?.[1]?.toLowerCase();
 return ext==='mov'?'video/quicktime':ext==='webm'?'video/webm':ext?'video/mp4':'';
}
export function normalizePortfolioVideo(file){
 const mime=portfolioVideoMime(file);
 if(!mime||!(file instanceof Blob)||!file.name||!file.size)throw Error('Selecciona un video MP4, MOV o WebM válido.');
 return file.type===mime?file:new File([file],file.name,{type:mime,lastModified:file.lastModified});
}
export async function preparePortfolioVideo(file){
 const normalized=normalizePortfolioVideo(file);
 const bytes=new Uint8Array(await normalized.slice(0,12).arrayBuffer());
 const valid=normalized.type==='video/webm'?bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163:bytes.length>=8&&String.fromCharCode(...bytes.slice(4,8))==='ftyp';
 if(!valid)throw Error('El contenido del video no coincide con su formato.');
 return normalized;
}
export const portfolioPhotoTargetBytes=768*1024;
export async function preparePortfolioPhoto(file){
 if(!isPortfolioPhoto(file)||!file.size)throw Error('Selecciona una fotografía JPG, PNG, WebP o HEIC.');
 // Files on iOS can omit the MIME type or label images as generic bytes.
 const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const ascii=(start,end)=>String.fromCharCode(...header.slice(start,end));
 const detected=header[0]===255&&header[1]===216&&header[2]===255?'image/jpeg':header[0]===137&&ascii(1,4)==='PNG'?'image/png':ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'?'image/webp':'';
 if(detected&&file.type!==detected)file=new File([file],file.name,{type:detected,lastModified:file.lastModified});
 const supported=['image/jpeg','image/png','image/webp'].includes(file.type),max=3*1048576;
 if(supported&&!detected)throw Error('El contenido de la foto no coincide con JPG, PNG o WebP.');
 if(supported&&file.size<=portfolioPhotoTargetBytes)return file;
 if(file.size>50*1048576)throw Error('La foto original supera 50 MB. Usa una copia más pequeña.');
 if(typeof document==='undefined'||typeof Image==='undefined'){if(supported&&file.size<=max)return file;throw Error('No se pudo preparar esta foto en el dispositivo.')}
 const source=URL.createObjectURL(file),img=new Image();let best=supported&&file.size<=max?file:null;
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('La foto tardó demasiado en abrir. Conserva el original y prueba una copia JPG o PNG.')),20000);img.onload=()=>{clearTimeout(timer);resolve()};img.onerror=()=>{clearTimeout(timer);reject(Error('No se pudo abrir esta foto. Exporta una copia JPG desde Fotos e inténtalo de nuevo.'))};img.src=source});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('No se pudo leer la fotografía.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la foto.');
  // Retain alpha in PNG/WebP originals. Safari may return PNG when WebP encoding is unavailable.
  const transparent=/png|webp/i.test(file.type+' '+file.name),mime=transparent?'image/webp':'image/jpeg';
  for(const edge of [1800,1500,1200,1000,800]){
   const scale=Math.min(1,edge/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.9,.82,.74]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
    if(!blob||!['image/jpeg','image/png','image/webp'].includes(blob.type)||!blob.size||blob.size>max)continue;
    if(transparent&&blob.type==='image/jpeg')continue;
    const ext=blob.type==='image/jpeg'?'jpg':blob.type==='image/webp'?'webp':'png';const name=(file.name||'photo').replace(/\.[^.]+$/,'').slice(0,220)+'.'+ext;
    const prepared=new File([blob],name,{type:blob.type,lastModified:file.lastModified});
    if(!best||prepared.size<best.size)best=prepared;
    if(best.size<=portfolioPhotoTargetBytes)return best;
   }
  }
  if(best)return best;
  throw Error('La foto sigue siendo demasiado grande. Prueba una copia más pequeña.');
 }catch(error){if(best)return best;throw error}
 finally{img.onload=img.onerror=null;URL.revokeObjectURL(source)}
}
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
   if(res.status!==200||res.headers.get('Content-Type')?.split(';')[0]!==item.mimeType||(res.headers.has('Content-Length')&&Number(res.headers.get('Content-Length'))!==item.sizeBytes)||!res.body){await res.body?.cancel();throw Error('Unexpected file response');}
   const reader=res.body.getReader();const chunks=[];let total=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>item.sizeBytes){await reader.cancel();throw Error('Unexpected file size');}chunks.push(value);}}finally{reader.releaseLock();}
   if(total!==item.sizeBytes)throw Error('Incomplete download');
   return new File(chunks,item.filename,{type:item.mimeType});
  },
  async upload(file,{onProgress=()=>{},signal}={}){
   if(isPortfolioPhoto(file))file=await preparePortfolioPhoto(file);
   else if(portfolioVideoMime(file))file=await preparePortfolioVideo(file);
   if(!(file instanceof Blob)||!file.name||file.size<1||file.size>16777216||!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'].includes(file.type))throw Error('Selecciona una foto o video compatible de hasta 16 MiB.');
   if(signal?.aborted)throw Error('Subida cancelada antes de enviar el archivo.');onProgress({phase:'uploading',percent:5});
   const controller=new AbortController();const cancel=()=>controller.abort();if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});const timer=setTimeout(cancel,90000);try{
   const response=await request(new URL('/v1/media/native',base),{method:'POST',headers:{...await authHeaders(),'Content-Type':file.type,'X-Media-Name':encodeURIComponent(file.name)},body:file,signal:controller.signal,credentials:sessionMode?'include':'omit',redirect:'error',cache:'no-store'});
   if(!response.ok)throw Error(response.status===401?'Inicia sesión':response.status===413?'La biblioteca alcanzó su límite de espacio o el archivo es demasiado grande':response.status===400?'El servidor rechazó el formato o tamaño del archivo':response.status===403?'El servidor rechazó el origen de la solicitud':response.status===404?'Ruta de subida no disponible':response.status===503?'Servicio de archivos temporalmente no disponible':'No se pudo guardar el archivo (HTTP '+response.status+').');
   const result=await response.json();if(!result.mediaId||result.sizeBytes!==file.size||result.mimeType!==file.type)throw Error('Guardado no confirmado: los datos del archivo no coinciden. Comprueba la biblioteca antes de reintentar.');
   onProgress({phase:'saved',percent:100});if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('ugc-private-media-saved',{detail:result}));return result;
   }catch(err){if(controller.signal.aborted)throw Error('No se confirmó la subida. Comprueba la biblioteca antes de reintentar.');throw err;}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
  }
 });
}
