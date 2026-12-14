// Server-side only. Do not expose OAuth credentials or upload session URLs in logs.
const LIMIT = 100 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm']);
export function validateMedia({name,mime,size}={}) {
  if(typeof name!=='string'||!name.trim()||name.length>255||/[\\/\u0000-\u001f]/.test(name)||!ALLOWED.has(mime)||!Number.isSafeInteger(size)||size<1||size>LIMIT) throw Error('Invalid media');
  return {name:name.trim(),mime,size};
}
function settings(env){
  for(const key of ['DRIVE_CLIENT_ID','DRIVE_CLIENT_SECRET','DRIVE_REFRESH_TOKEN','DRIVE_PHOTOS_FOLDER','DRIVE_VIDEOS_FOLDER']) if(!env[key]) throw Error('Drive not configured');
}
export async function driveAccessToken(env,request=fetch){
  settings(env);
  const response=await request('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',body:new URLSearchParams({client_id:env.DRIVE_CLIENT_ID,client_secret:env.DRIVE_CLIENT_SECRET,refresh_token:env.DRIVE_REFRESH_TOKEN,grant_type:'refresh_token'})});
  if(!response.ok) throw Error('Drive authorization unavailable');
  const data=await response.json();
  if(typeof data.access_token!=='string'||!data.access_token) throw Error('Drive authorization unavailable');
  return data.access_token;
}
export async function beginDriveUpload(env,input,request=fetch,marker=crypto.randomUUID()){
  const media=validateMedia(input);
  const token=await driveAccessToken(env,request);
  const folder=media.mime.startsWith('image/')?env.DRIVE_PHOTOS_FOLDER:env.DRIVE_VIDEOS_FOLDER;
  if(!/^[0-9a-f-]{36}$/i.test(marker)) throw Error('Invalid upload marker');
  const response=await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,mimeType,parents,appProperties,trashed,name',{
    method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-Upload-Content-Type':media.mime,'X-Upload-Content-Length':String(media.size)},
    body:JSON.stringify({name:media.name,mimeType:media.mime,parents:[folder],appProperties:{ugcUpload:marker}})
  });
  if(!response.ok) throw Error('Drive upload initialization failed');
  const location=new URL(response.headers.get('Location')||'');
  if(location.origin!=='https://www.googleapis.com'||!location.pathname.startsWith('/upload/drive/v3/files')) throw Error('Unexpected upload endpoint');
  // Caller must persist the marker and expected metadata in an owner-bound expiring grant
  // BEFORE sending a session URL to the authenticated browser. Do not log the URL.
  return {sessionUrl:location.href,marker,folder,...media};
}
export async function verifyDriveUpload(env,fileId,grant,request=fetch){
  if(typeof fileId!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(fileId)) throw Error('Invalid file');
  const expected=validateMedia(grant);
  const token=await driveAccessToken(env,request);
  const folder=expected.mime.startsWith('image/')?env.DRIVE_PHOTOS_FOLDER:env.DRIVE_VIDEOS_FOLDER;
  const response=await request('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(fileId)+'?fields=id,name,size,mimeType,parents,appProperties,trashed,shared',{redirect:'error',headers:{Authorization:'Bearer '+token}});
  if(!response.ok) throw Error('Drive verification failed');
  const item=await response.json();
  if(item.id!==fileId||item.trashed!==false||item.shared!==false||item.name!==expected.name||item.mimeType!==expected.mime||Number(item.size)!==expected.size||!Array.isArray(item.parents)||item.parents.length!==1||item.parents[0]!==folder||!grant.marker||item.appProperties?.ugcUpload!==grant.marker) throw Error('Drive file does not match upload grant');
  return {driveFileId:item.id,filename:item.name,mimeType:item.mimeType,sizeBytes:Number(item.size)};
}
// Route activation requires explicit configuration and integration QA. No R2 fallback.

export async function readDriveMedia(env,media,range=null,request=fetch){
 const id=media.drive_file_id, mime=media.mime_type, size=Number(media.size_bytes);
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(id)||!ALLOWED.has(mime)||!Number.isSafeInteger(size)||size<1||size>LIMIT)throw Error('Invalid media');
 let token;try{token=await driveAccessToken(env,request)}catch{throw Error('drive_authorization_failed')}
 const folder=mime.startsWith('image/')?env.DRIVE_PHOTOS_FOLDER:env.DRIVE_VIDEOS_FOLDER;
 const endpoint='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id);
 const auth={Authorization:'Bearer '+token};
 const meta=await request(endpoint+'?fields=id,name,size,mimeType,parents,trashed,shared',{headers:auth,redirect:'error'});
 if(!meta.ok)throw Error(meta.status===403||meta.status===404?'drive_file_access_required':'drive_metadata_unavailable');
 const item=await meta.json();
 if(item.id!==id||item.trashed!==false||item.shared!==false||item.mimeType!==mime||Number(item.size)!==size||item.parents?.length!==1||item.parents[0]!==folder)throw Error('drive_metadata_mismatch');
 let start=0,end=size-1;
 if(range!==null){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  if(!m[1]){const n=Number(m[2]);if(!Number.isSafeInteger(n)||n<1)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});start=Math.max(0,size-n);}
  else{start=Number(m[1]);end=m[2]?Math.min(size-1,Number(m[2])):size-1;}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 }
 const headers={...auth,...(range!==null?{Range:'bytes='+start+'-'+end}:{})};
 const response=await request(endpoint+'?alt=media',{headers:{...headers,'Accept-Encoding':'identity'},redirect:'error'});
 if(response.status===403||response.status===404){await response.body?.cancel();throw Error('drive_file_access_required')}
 const length=end-start+1;
 if(response.status!==(range!==null?206:200)||!response.body||Number(response.headers.get('Content-Length'))!==length||(range!==null&&response.headers.get('Content-Range')!=='bytes '+start+'-'+end+'/'+size)){await response.body?.cancel();throw Error('drive_binary_mismatch');}
 return new Response(response.body,{status:response.status,headers:{'Content-Type':mime,'Content-Length':String(length),'Accept-Ranges':'bytes',...(range!==null?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})}});
}

// Read-only production check, available only to an authenticated Studio owner.
// No folder IDs, tokens, email addresses or raw provider responses are returned.
export async function checkDriveReadiness(env,request=(url,options)=>globalThis.fetch(url,options)){
 const uploadsEnabled=env.ENABLE_DRIVE_UPLOADS==='true',readsEnabled=env.ENABLE_DRIVE_READS==='true';
 const result=(state)=>({state,uploadsEnabled,readsEnabled});
 try{settings(env)}catch{return result('configuration_required')}
 if(env.DRIVE_PHOTOS_FOLDER===env.DRIVE_VIDEOS_FOLDER)return result('folders_invalid');
 let token;
 try{token=await driveAccessToken(env,request)}catch{return result('authorization_failed')}
 try{
  for(const id of [env.DRIVE_PHOTOS_FOLDER,env.DRIVE_VIDEOS_FOLDER]){
   const res=await request('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=id,mimeType,trashed,shared,capabilities(canAddChildren,canListChildren)',{headers:{Authorization:'Bearer '+token},redirect:'manual'});
   if(!res.ok)return result('folders_unavailable');
   const file=await res.json();
   if(file.id!==id||file.mimeType!=='application/vnd.google-apps.folder'||file.trashed!==false||file.shared!==false||file.capabilities?.canAddChildren!==true||file.capabilities?.canListChildren!==true)return result('folders_invalid');
  }
  return result('ready');
 }catch{return result('folders_unavailable')}
}

 // Import only direct children of the configured private folders. Never follow shortcuts.
 export async function discoverExternalMedia(env,request=fetch){
  settings(env);
  let token;try{token=await driveAccessToken(env,request)}catch{return {state:'authorization_failed',files:[]}}
  const files=[];let partial=false;
  for(const [folder,prefix] of [[env.DRIVE_PHOTOS_FOLDER,'image/'],[env.DRIVE_VIDEOS_FOLDER,'video/']]){
   if(!/^[A-Za-z0-9_-]{1,200}$/.test(folder))return {state:'folders_invalid',files:[]};
   let pageToken='';
   for(let page=0;page<10;page++){
    const url=new URL('https://www.googleapis.com/drive/v3/files');
    url.search=new URLSearchParams({q:"'"+folder+"' in parents and trashed = false",fields:'nextPageToken,files(id,name,size,mimeType,parents,trashed,shared)',pageSize:'100',orderBy:'createdTime desc',...(pageToken?{pageToken}:{})}).toString();
    const res=await request(url.href,{headers:{Authorization:'Bearer '+token},redirect:'error'});
    if(!res.ok)return {state:res.status===403||res.status===404?'drive_access_required':'drive_unavailable',files:[]};
    const data=await res.json();
    if(!Array.isArray(data.files))return {state:'drive_unavailable',files:[]};
    for(const item of data.files){
     if(!item||item.trashed!==false||item.shared!==false||item.parents?.length!==1||item.parents[0]!==folder||!item.mimeType?.startsWith(prefix)||!/^[A-Za-z0-9_-]{1,200}$/.test(item.id||''))continue;
     try{const valid=validateMedia({name:item.name,mime:item.mimeType,size:Number(item.size)});files.push({id:item.id,...valid})}catch{}
    }
    pageToken=data.nextPageToken||'';if(!pageToken)break;if(page===9)partial=true;
   }
  }
  return {state:'ready',files,partial};
 }

// Only fixed diagnostic codes are returned; never expose provider error bodies or credentials.
export async function diagnoseDrivePhoto(env,media,read=readDriveMedia){
 try{const response=await read(env,media,'bytes=0-0');await response.body?.cancel();return response.status===206?'ready':'drive_binary_mismatch'}catch(e){return ['drive_file_access_required','drive_metadata_unavailable','drive_metadata_mismatch','drive_binary_mismatch','drive_authorization_failed'].includes(e?.message)?e.message:'drive_transport_unavailable'}
}
