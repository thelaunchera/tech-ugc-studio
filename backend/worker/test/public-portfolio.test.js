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
