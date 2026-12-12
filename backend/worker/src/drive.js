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
export async function beginDriveUpload(env,input,request=fetch){
  const media=validateMedia(input);
  const token=await driveAccessToken(env,request);
  const folder=media.mime.startsWith('image/')?env.DRIVE_PHOTOS_FOLDER:env.DRIVE_VIDEOS_FOLDER;
  const marker=crypto.randomUUID();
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
// Not exposed as an HTTP route until the database grant, owner check, atomic consumption
// and rate limits are implemented and tested. No public sharing or R2 fallback.
