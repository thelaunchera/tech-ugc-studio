import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../src/index.js';
const origin='https://ugc.thelaunchera.com';
const id='11111111-1111-4111-8111-111111111111';
const env={AUTH_ISSUER:'issuer',OWNER_SUBJECT:'owner',DATABASE_URL:'fixture',STUDIO_ORIGIN:origin,ENABLE_SESSIONS:'true',ENABLE_DRIVE_READS:'true'};
const req=(path,opts={})=>new Request(origin+path,opts);
test('public manifest exposes only approved presentation fields; no Drive ID',async()=>{
 const handler=createHandler({connect:()=>async(parts,...args)=>{assert.match(parts.join(' '),/list_public_portfolio/);assert.deepEqual(args,['issuer','owner']);return [{media_id:id,title:'Example',category:'Tech & Apps',kind:'video',mime_type:'video/mp4',drive_file_id:'secret',filename:'private.mov'}]}});
 const response=await handler(req('/v1/public-portfolio'),env);assert.equal(response.status,200);const data=await response.json();assert.deepEqual(data.items,[{visible:true,title:'Example',category:'Tech & Apps',kind:'video',src:'/v1/public-portfolio/media/'+id+'/video.mp4'}]);assert.doesNotMatch(JSON.stringify(data),/secret|private.mov/);
});
test('unapproved media never reaches Drive; valid published media supports Range',async()=>{
 let approved=false,calls=0;const handler=createHandler({connect:()=>async(parts)=>{assert.match(parts.join(' '),/read_public_portfolio_media/);return approved?[{drive_file_id:'fixture',mime_type:'video/mp4',size_bytes:10}]:[]},readMedia:async(e,m,range)=>{calls++;assert.equal(range,'bytes=0-1');return new Response(new Uint8Array([1,2]),{status:206,headers:{'Content-Type':'video/mp4','Content-Range':'bytes 0-1/10','Accept-Ranges':'bytes'}})}});
 const path='/v1/public-portfolio/media/'+id+'/video.mp4';
 assert.equal((await handler(req(path),env)).status,404);assert.equal(calls,0);approved=true;const response=await handler(req(path,{headers:{Range:'bytes=0-1'}}),env);assert.equal(response.status,206);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.equal(calls,1);
});
test('anonymous and cross-origin callers cannot publish or withdraw',async()=>{
 const handler=createHandler({connect:()=>async()=>[],authenticate:async()=>null});
 for(const action of ['publish','unpublish']){const path='/v1/portfolio/'+action;const options={method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'};assert.equal((await handler(req(path,options),env)).status,401);assert.equal((await handler(req(path,{...options,headers:{...options.headers,Origin:'https://other.example'}}),env)).status,403)}
});
test('owner approval is required and withdrawal never deletes Drive files',async()=>{
 let writes=0;const handler=createHandler({connect:()=>async(parts)=>{const s=parts.join(' ');if(s.includes('read_session'))return [{auth_issuer:'issuer',auth_subject:'owner'}];if(s.includes('unpublish_portfolio_media')){writes++;return [{media_id:id}]};throw Error('Unexpected query')},readMedia:async()=>{throw Error('Unexpected Drive access')}});
 const options={method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'__Host-ugc_session='+'a'.repeat(64)},body:JSON.stringify({mediaId:id,title:'Draft',category:'Tech & Apps',kind:'video',approved:false})};assert.equal((await handler(req('/v1/portfolio/publish',options),env)).status,400);assert.equal(writes,0);assert.equal((await handler(req('/v1/portfolio/unpublish',options),env)).status,200);assert.equal(writes,1);
});

test('portrait replacement requires authenticated owner, explicit approval and verified image',async()=>{
 let writes=0;const handler=createHandler({connect:()=>async(parts,...args)=>{const s=parts.join(' ');if(s.includes('read_session'))return [{auth_issuer:'issuer',auth_subject:'owner'}];if(s.includes('read_media'))return [{mime_type:'image/jpeg',drive_file_id:'fixture',size_bytes:10}];if(s.includes('set_portfolio_portrait')){writes++;assert.deepEqual(args,['issuer','owner','hero',id]);return [{media_id:id}]};throw Error('Unexpected query')},readMedia:async()=>new Response(new Uint8Array([1]),{status:206})});
 const send=(body,cookie=true)=>handler(req('/v1/portfolio/portrait',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:'__Host-ugc_session='+'a'.repeat(64)}:{})},body:JSON.stringify(body)}),env);
 assert.equal((await send({mediaId:id,slot:'hero',approved:true},false)).status,401);
 assert.equal((await send({mediaId:id,slot:'hero',approved:false})).status,400);
 assert.equal((await send({mediaId:id,slot:'invalid',approved:true})).status,400);
 assert.equal(writes,0);
 const response=await send({mediaId:id,slot:'hero',approved:true});assert.equal(response.status,200);assert.deepEqual(await response.json(),{published:true,slot:'hero'});assert.equal(writes,1);
});

test('external sync is owner-only, registers discovered media without publication, and reports access failure',async()=>{
 let writes=0,discoveries=0,allowed=true;
 const handler=createHandler({connect:()=>async(parts,...args)=>{const q=parts.join(' ');if(q.includes('read_session'))return [{auth_issuer:'issuer',auth_subject:'owner'}];if(q.includes('register_external_media')){assert.deepEqual(args.slice(0,2),['issuer','owner']);assert.equal(JSON.parse(args[2])[0].id,'fixture');return writes++===0?[{media_id:id}]:[]}throw Error('Unexpected query')},discoverMedia:async()=>{discoveries++;return allowed?{state:'ready',files:[{id:'fixture',name:'photo.jpg',mime:'image/jpeg',size:10}]}:{state:'drive_access_required',files:[]}}});
 const send=(cookie=true,source=origin)=>handler(req('/v1/media/sync',{method:'POST',headers:{Origin:source,'Content-Type':'application/json',...(cookie?{Cookie:'__Host-ugc_session='+'a'.repeat(64)}:{})},body:'{}'}),env);
 assert.equal((await send(false)).status,401);assert.equal((await send(true,'https://other.example')).status,403);assert.equal(discoveries,0);
 assert.deepEqual(await (await send()).json(),{state:'ready',discovered:1,imported:1,partial:false});
 assert.equal((await (await send()).json()).imported,0);allowed=false;
 const denied=await send();assert.equal(denied.status,503);assert.deepEqual(await denied.json(),{state:'drive_access_required'});assert.equal(writes,2);
});

import {diagnoseDrivePhoto,readDriveMedia} from '../src/drive.js';

test('portrait diagnostics distinguish known errors and redact unexpected provider details',async()=>{
 for(const code of ['drive_file_access_required','drive_metadata_unavailable','drive_metadata_mismatch','drive_binary_mismatch','drive_authorization_failed']){
  assert.equal(await diagnoseDrivePhoto({}, {}, async()=>{throw Error(code)}),code);
 }
 assert.equal(await diagnoseDrivePhoto({}, {}, async()=>{throw Error('sensitive provider response')}),'drive_transport_unavailable');
 assert.equal(await diagnoseDrivePhoto({}, {}, async()=>new Response(new Uint8Array([1]),{status:206})),'ready');
 assert.equal(await diagnoseDrivePhoto({}, {}, async()=>new Response(null,{status:416})),'drive_binary_mismatch');
});
test('portrait diagnostics are unavailable to unauthenticated visitors',async()=>{
 const handler=createHandler({connect:()=>async()=>[],authenticate:async()=>null});
 assert.equal((await handler(req('/v1/media/status'),env)).status,401);
});
test('Drive read distinguishes external permission denial, folder mismatch and successful binary transfer',async()=>{
 const cfg={DRIVE_CLIENT_ID:'fixture',DRIVE_CLIENT_SECRET:'fixture',DRIVE_REFRESH_TOKEN:'fixture',DRIVE_PHOTOS_FOLDER:'photos',DRIVE_VIDEOS_FOLDER:'videos'};
 const media={drive_file_id:'fixture',mime_type:'image/jpeg',size_bytes:2};
 const item={id:'fixture',name:'photo.jpg',size:'2',mimeType:'image/jpeg',parents:['photos'],trashed:false,shared:false};
 const mock=(mode)=>async(url,options)=>{
  if(String(url).includes('oauth2.googleapis.com'))return Response.json({access_token:'fixture'});
  if(String(url).includes('fields='))return mode==='denied'?new Response(null,{status:404}):Response.json({...item,...(mode==='mismatch'?{parents:['other']}: {})});
  assert.equal(options.headers['Accept-Encoding'],'identity');
  return new Response(new Uint8Array([1]),{status:206,headers:{'Content-Length':'1','Content-Range':'bytes 0-0/2'}});
 };
 assert.equal(await diagnoseDrivePhoto(cfg,media,(e,m,r)=>readDriveMedia(e,m,r,mock('denied'))),'drive_file_access_required');
 assert.equal(await diagnoseDrivePhoto(cfg,media,(e,m,r)=>readDriveMedia(e,m,r,mock('mismatch'))),'drive_metadata_mismatch');
 assert.equal(await diagnoseDrivePhoto(cfg,media,(e,m,r)=>readDriveMedia(e,m,r,mock('ok'))),'ready');
});

test('native media upload is owner-only, rejects cross-origin and spoofed file types, needs no Drive',async()=>{
 const jpeg=new Uint8Array([255,216,255,217]);let saves=0;
 const handler=createHandler({connect:()=>async(parts,...args)=>{const q=parts.join(' ');if(q.includes('read_session'))return [{auth_issuer:'issuer',auth_subject:'owner'}];if(q.includes('save_native_media')){saves++;assert.deepEqual(args,['issuer','owner','portrait.jpg','image/jpeg','/9j/2Q==']);return [{media_id:id,filename:'portrait.jpg',mime_type:'image/jpeg',size_bytes:4}]};throw Error(q)},readMedia:async()=>{throw Error('Drive must not be used')}});
 const send=(cookie=true,source=origin,body=jpeg)=>handler(req('/v1/media/native',{method:'POST',headers:{Origin:source,'Content-Type':'image/jpeg','X-Media-Name':'portrait.jpg',...(cookie?{Cookie:'__Host-ugc_session='+'a'.repeat(64)}:{})},body}),{...env,ENABLE_DRIVE_READS:'false',ENABLE_DRIVE_UPLOADS:'false'});
 assert.equal((await send(false)).status,401);assert.equal((await send(true,'https://other.example')).status,403);assert.equal((await send(true,origin,new Uint8Array([1,2,3]))).status,400);assert.equal(saves,0);
 const result=await send();assert.equal(result.status,201);assert.equal((await result.json()).mediaId,id);assert.equal(saves,1);
});
test('native photos are served only after publication and support authenticated private reads and byte ranges without Drive',async()=>{
 let approved=false;const handler=createHandler({connect:()=>async(parts,...args)=>{const q=parts.join(' ');if(q.includes('read_session'))return [{auth_issuer:'issuer',auth_subject:'owner'}];if(q.includes('read_public_portfolio_media'))return approved?[{drive_file_id:'native-'+id,mime_type:'image/jpeg',size_bytes:4}]:[];if(q.includes('read_media'))return [{drive_file_id:'native-'+id,mime_type:'image/jpeg',size_bytes:4}];if(q.includes('read_native_media_range')){assert.deepEqual(args,['issuer','owner','native-'+id,true,0,1]);if(!approved)return [];return [{payload:'/w=='}]}if(q.includes('read_native_media')){assert.equal(args[2],'native-'+id);if(args[3]&&!approved)return [];return [{payload:'/9j/2Q=='}]}throw Error(q)},readMedia:async()=>{throw Error('Drive must not be used')}});
 const config={...env,ENABLE_DRIVE_READS:'false',ENABLE_DRIVE_UPLOADS:'false'},path='/v1/public-portfolio/media/'+id+'/photo.jpg',priv='/v1/media/'+id+'/content';
 assert.equal((await handler(req(path),config)).status,404);assert.equal((await handler(req(priv),config)).status,401);
 const privateResult=await handler(req(priv,{headers:{Cookie:'__Host-ugc_session='+'a'.repeat(64)}}),config);assert.equal(privateResult.status,200);assert.deepEqual([...new Uint8Array(await privateResult.arrayBuffer())],[255,216,255,217]);
 approved=true;const full=await handler(req(path),config);assert.equal(full.status,200);assert.equal(full.headers.get('Content-Type'),'image/jpeg');
 const part=await handler(req(path,{headers:{Range:'bytes=0-0'}}),config);assert.equal(part.status,206);assert.equal(part.headers.get('Content-Range'),'bytes 0-0/4');assert.deepEqual([...new Uint8Array(await part.arrayBuffer())],[255]);assert.equal(part.headers.get('Cache-Control'),'no-store');
 assert.equal((await handler(req(path,{headers:{Range:'bytes=99-'}}),config)).status,416);
});

test('video replacement is owner-only, approved and probes the new file before atomic update',async()=>{const next='22222222-2222-4222-8222-222222222222';let writes=0,available=true;const handler=createHandler({connect:()=>async(parts,...args)=>{const q=parts.join(' ');if(q.includes('read_session'))return [{auth_issuer:'issuer',auth_subject:'owner'}];if(q.includes('read_media'))return [{mime_type:'video/mp4',drive_file_id:'fixture',size_bytes:10}];if(q.includes('replace_portfolio_video')){writes++;assert.deepEqual(args,['issuer','owner',id,next]);return [{media_id:next}]}throw Error(q)},readMedia:async()=>new Response(new Uint8Array([1]),{status:available?206:404})});const send=(approved=true,cookie=true)=>handler(req('/v1/portfolio/replace-video',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:'__Host-ugc_session='+'a'.repeat(64)}:{})},body:JSON.stringify({previousMediaId:id,mediaId:next,approved})}),env);assert.equal((await send(true,false)).status,401);assert.equal((await send(false)).status,400);available=false;assert.equal((await send()).status,409);assert.equal(writes,0);available=true;assert.equal((await send()).status,200);assert.equal(writes,1)});

test('poster endpoint returns only a database-approved image',async()=>{const photo='22222222-2222-4222-8222-222222222222';let approved=false;const handler=createHandler({connect:()=>async(parts,...args)=>{assert.match(parts.join(' '),/read_portfolio_poster/);assert.deepEqual(args,['issuer','owner',id,photo]);return approved?[{mime_type:'image/jpeg',payload:'/9j/2Q=='}]:[]}});const path='/v1/public-portfolio/poster/'+id+'/'+photo;assert.equal((await handler(req(path),env)).status,404);approved=true;const response=await handler(req(path),env);assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[255,216,255,217])});
