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
   if(!(file instanceof Blob)||!file.name||file.size<1||file.size>104857600||!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'].includes(file.type))throw Error('Choose a supported photo or video up to 100 MB.');
   const grant=await post('/v1/media/begin',{name:file.name,mime:file.type,size:file.size},signal);
   const url=new URL(grant.sessionUrl);
   if(url.origin!=='https://www.googleapis.com'||!url.pathname.startsWith('/upload/drive/v3/files')||typeof grant.grantId!=='string')throw Error('Upload unavailable');
   // One resumable-session PUT for now. Chunk resume is a separate QA gate.
   const uploaded=await new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    const abort=()=>xhr.abort();
    if(signal?.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
    xhr.open('PUT',url.href);
    xhr.timeout=300000;
    xhr.setRequestHeader('Content-Type',file.type);
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress({phase:'uploading',percent:Math.min(99,Math.round(e.loaded/e.total*100))});};
    xhr.onload=()=>{if(xhr.status<200||xhr.status>=300){reject(Error('Upload interrupted. Your local file is safe.'));return;}try{resolve(JSON.parse(xhr.responseText));}catch{reject(Error('Invalid upload receipt'));}};
    xhr.onerror=()=>reject(Error('Upload unavailable. Your local file is safe.'));
    xhr.ontimeout=()=>reject(Error('Upload timed out. Your local file is safe.'));
    xhr.onabort=()=>reject(new DOMException('Cancelled','AbortError'));
    xhr.onloadend=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    xhr.send(file);
   });
   if(typeof uploaded.id!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(uploaded.id))throw Error('Invalid upload receipt');
   const receipt={grantId:grant.grantId,fileId:uploaded.id};
   onProgress({phase:'confirming',percent:99});
   let result;
   try{result=await confirm(receipt,signal);}catch{const error=Error('File uploaded but not yet confirmed. Retry confirmation.');error.receipt=receipt;throw error;}
   onProgress({phase:'saved',percent:100});
   return result;
  }
 });
}
