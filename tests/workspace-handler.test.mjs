import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceHandler} from '../server/workspace.mjs';

const origin='https://thelaunchera.github.io';
const endpoint='https://api.example.net/workspace';
const makeRequest=(method='GET',body=null,headers={})=>new Request(endpoint,{
 method,
 headers:{...(body===null?{}:{'Content-Type':'application/json','Origin':origin}),...headers},
 ...(body===null?{}:{body:JSON.stringify(body)})
});
const valid={ownerId:'owner-123',authorized:true};
function mock({identity=valid,revision=0,payload={},fail=false}={}){
 const queries=[];
 const verifySession=async()=>identity;
 const transaction=async(fn)=>{
  if(fail)throw Error('db unavailable');
  return fn({query:async(sql,args)=>{
   queries.push({sql,args});
   if(sql.startsWith('SELECT payload'))return {rows:[{payload,revision,updated_at:null}]};
   if(sql.startsWith('UPDATE ugc_workspace'))return {rows:args[2]===revision?[{revision:revision+1,updated_at:null}]:[]};
   return {rows:[]};
  }});
 };
 return {handle:workspaceHandler({verifySession,transaction,origin}),queries};
}
test('deny unauthenticated access before any database operation',async()=>{
 const {handle,queries}=mock({identity:null});
 const r=await handle(makeRequest());
 assert.equal(r.status,401);assert.equal(queries.length,0);
});
test('reject cross-origin writes and do not touch database',async()=>{
 const {handle,queries}=mock();
 const r=await handle(makeRequest('PUT',{revision:0,payload:{}},{Origin:'https://attacker.invalid'}));
 assert.equal(r.status,403);assert.equal(queries.length,0);
});
test('reject unsupported methods',async()=>{
 const {handle,queries}=mock();
 assert.equal((await handle(makeRequest('DELETE'))).status,405);
 assert.equal(queries.length,0);
});
test('reject missing JSON content type',async()=>{
 const {handle,queries}=mock();
 assert.equal((await handle(makeRequest('PUT',{revision:0,payload:{}},{'Content-Type':'text/plain'}))).status,415);
 assert.equal(queries.length,0);
});
test('GET returns the stored revision and owner-scoped query',async()=>{
 const {handle,queries}=mock({revision:3,payload:{Ideas:[{Titulo:'example'}]}});
 const r=await handle(makeRequest());
 assert.equal(r.status,200);assert.equal((await r.json()).revision,3);
 assert(queries.some(q=>q.sql.includes('set_config')&&q.args[0]==='owner-123'));
 assert(queries.some(q=>q.sql.includes('WHERE owner_id=$1')&&q.args[0]==='owner-123'));
 assert.equal(r.headers.get('Cache-Control'),'no-store');
});
test('reject stale revision rather than overwriting newer work',async()=>{
 const {handle}=mock({revision:3});
 const r=await handle(makeRequest('PUT',{revision:2,payload:{Ideas:[]}}));
 assert.equal(r.status,409);
});
test('accept matching revision and increment',async()=>{
 const {handle}=mock({revision:3});
 const r=await handle(makeRequest('PUT',{revision:3,payload:{Ideas:[]}}));
 assert.equal(r.status,200);assert.equal((await r.json()).revision,4);
});
test('validate payload and authorization',async()=>{
 const {handle}=mock();
 for(const input of [{revision:-1,payload:{}},{revision:0,payload:[]},{revision:0,payload:null}]){
  assert.equal((await handle(makeRequest('PUT',input))).status,400);
 }
 const bad=mock({identity:{ownerId:'owner-123',authorized:false}});
 assert.equal((await bad.handle(makeRequest())).status,401);
});
test('backend failures do not disclose details',async()=>{
 const {handle}=mock({fail:true});
 const r=await handle(makeRequest());
 assert.equal(r.status,503);assert.equal((await r.json()).error,'Workspace unavailable');
});
test('configuration requires session verification and HTTPS origin',()=>{
 assert.throws(()=>workspaceHandler({verifySession:async()=>valid,transaction:async()=>{},origin:'http://example.com'}));
});
