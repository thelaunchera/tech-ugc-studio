import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readDriveMedia} from '../src/drive.js';

const env={DRIVE_CLIENT_ID:'fixture',DRIVE_CLIENT_SECRET:'fixture',DRIVE_REFRESH_TOKEN:'fixture',DRIVE_PHOTOS_FOLDER:'photos',DRIVE_VIDEOS_FOLDER:'videos'};
const bytes=Buffer.alloc(305559);
for(let i=0;i<bytes.length;i++)bytes[i]=i%251;
const item={drive_file_id:'fixture',mime_type:'video/mp4',size_bytes:bytes.length};
function drive(overrides={},truncate=false){
 return async(url,{headers})=>{
  if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'fixture'});
  assert.equal(headers.Authorization,'Bearer fixture');
  if(url.includes('?fields='))return Response.json({id:'fixture',parents:['videos'],trashed:false,shared:false,mimeType:'video/mp4',size:bytes.length,...overrides});
  assert.ok(url.endsWith('?alt=media'));
  const [start,end]=headers.Range?headers.Range.slice(6).split('-').map(Number):[0,bytes.length-1];
  const body=bytes.subarray(start,end+1-Number(truncate));
  return new Response(body,{status:headers.Range?206:200,headers:{'Content-Length':String(body.length),'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length}});
 };
}
test('Private MP4 supports initial probe, seek, suffix and full reconstruction',async()=>{
 const read=async range=>{
  const res=await readDriveMedia(env,item,range,drive());
  assert.equal(res.status,range?206:200);
  assert.equal(res.headers.get('Accept-Ranges'),'bytes');
  return Buffer.from(await res.arrayBuffer());
 };
 assert.deepEqual(await read(null),bytes);
 assert.deepEqual(await read('bytes=0-1'),bytes.subarray(0,2));
 assert.deepEqual(await read('bytes=-50'),bytes.subarray(-50));
 const combined=Buffer.concat([await read('bytes=0-65535'),await read('bytes=65536-')]);
 assert.deepEqual(combined,bytes);
});
test('Reject invalid ranges and incomplete downloads',async()=>{
 for(const range of ['bytes=9-1','bytes=0-1,4-6','bytes=-0','bytes='+bytes.length+'-'])
  assert.equal((await readDriveMedia(env,item,range,drive())).status,416);
 await assert.rejects(readDriveMedia(env,item,'bytes=0-100',drive({},true)),/mismatch/);
});
test('Reject shared, moved, deleted or substituted media',async()=>{
 for(const change of [{shared:true},{parents:['other']},{trashed:true},{id:'other'},{size:2},{mimeType:'image/png'}])
  await assert.rejects(readDriveMedia(env,item,null,drive(change)),{message:'drive_metadata_mismatch'});
});

import {checkDriveReadiness} from '../src/drive.js';
test('Drive readiness checks private folders without writes or returning IDs or credentials',async()=>{
 const calls=[];
 const provider=async(url,opts)=>{calls.push(url);if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'secret-fixture'});const id=url.split('/').pop().split('?')[0];return Response.json({id,mimeType:'application/vnd.google-apps.folder',trashed:false,shared:false,capabilities:{canAddChildren:true,canListChildren:true}})};
 assert.deepEqual(await checkDriveReadiness({},provider),{state:'configuration_required',uploadsEnabled:false,readsEnabled:false});
 assert.equal(calls.length,0);
 assert.deepEqual(await checkDriveReadiness(env,provider),{state:'ready',uploadsEnabled:false,readsEnabled:false});
 assert.equal(calls.length,3);
 assert.equal((await checkDriveReadiness({...env,DRIVE_VIDEOS_FOLDER:'photos'},provider)).state,'folders_invalid');
 const shared=async(url,opts)=>url.includes('oauth2.googleapis.com')?Response.json({access_token:'fixture'}):Response.json({id:'photos',mimeType:'application/vnd.google-apps.folder',trashed:false,shared:true,capabilities:{canAddChildren:true,canListChildren:true}});
 assert.equal((await checkDriveReadiness(env,shared)).state,'folders_invalid');
});
