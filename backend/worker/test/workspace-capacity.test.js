import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../src/index.js';
const origin='https://studio.example.test';
const env={STUDIO_ORIGIN:origin,AUTH_ISSUER:'https://auth.example.test',OWNER_SUBJECT:'owner-fixture',DATABASE_URL:'fixture',ENABLE_SESSIONS:'true',ENABLE_OTP_LOGIN:'true'};
const cookie='__Host-ugc_session='+'a'.repeat(64);
function fixture(){
 let revision=1,payload={records:{Prompts:[]}},writes=0;
 const handle=createHandler({connect:()=>async(strings,...values)=>{
  const sql=strings.join('?');
  if(sql.includes('ugc.read_session'))return [{auth_issuer:env.AUTH_ISSUER,auth_subject:env.OWNER_SUBJECT}];
  if(sql.includes('ugc.read_workspace'))return [{payload,revision}];
  if(sql.includes('ugc.patch_workspace')){
   writes++;
   if(values[3]!==revision)return [{saved:false,revision}];
   for(const [key,op] of Object.entries(JSON.parse(values[2]))){
    if(op===null)delete payload.records[key];else (payload.records[key]??=[]).splice(op.start,op.remove,...op.items);
   }
   return [{saved:true,revision:++revision}];
  }
  if(sql.includes('ugc.save_workspace')){
   writes++;
   if(values[3]!==revision)return [{saved:false,revision}];
   payload=JSON.parse(values[2]);return [{saved:true,revision:++revision}];
  }
  throw Error('Unexpected query');
 }});
 return {handle,writes:()=>writes};
}
function put(payload,revision=1,headers={}){
 return new Request(origin+'/v1/workspace',{method:'PUT',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json',...headers},body:JSON.stringify({payload,revision})});
}
test('larger authenticated workspace persists and reads back, stale save rejected',async()=>{
 const {handle}=fixture();
 const payload={records:{Prompts:[{Prompt:'x'.repeat(250000)}],Campañas:[]}};
 assert.equal((await handle(put(payload),env)).status,200);
 const read=await handle(new Request(origin+'/v1/workspace',{headers:{Cookie:cookie}}),env);
 assert.deepEqual(await read.json(),{payload,revision:2,recordPatch:1});
 assert.equal((await handle(put({},1),env)).status,409);
});
test('workspace still has a bounded byte limit and rejects unauthorized writes',async()=>{
 const f=fixture();
 assert.equal((await f.handle(put({records:{Prompts:[{Prompt:'x'.repeat(1000001)}]}}),env)).status,400);
 assert.equal((await f.handle(put({},1,{Cookie:''}),env)).status,401);
 assert.equal((await f.handle(put({},1,{Origin:'https://other.example.test'}),env)).status,403);
 assert.equal(f.writes(),0);
});
test('OTP endpoint keeps original request size bound',async()=>{
 const f=fixture();
 const req=new Request(origin+'/v1/session/code/send',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:'a'.repeat(220000)})});
 assert.equal((await f.handle(req,env)).status,400);
});

test('record patch is authenticated, bounded and revision checked',async()=>{
 const f=fixture(),patch={Prompts:{start:0,remove:0,items:[{Prompt:'new'}]}};
 const request=(p,rev=1)=>new Request(origin+'/v1/workspace',{method:'PUT',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({patch:p,revision:rev})});
 assert.equal((await f.handle(request(patch),env)).status,200);
 assert.equal((await f.handle(request(patch),env)).status,409);
 assert.equal((await f.handle(request({Prompts:{start:-1,remove:0,items:[]}},2),env)).status,400);
 assert.equal((await f.handle(request(JSON.parse('{"__proto__":null}'),2),env)).status,400);
 const read=await f.handle(new Request(origin+'/v1/workspace',{headers:{Cookie:cookie}}),env);
 assert.deepEqual(await read.json(),{payload:{records:{Prompts:[{Prompt:'new'}]}},revision:2,recordPatch:1});
});
