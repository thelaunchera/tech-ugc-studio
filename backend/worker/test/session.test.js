import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../src/index.js';

const origin='https://studio.example.test';
const env={STUDIO_ORIGIN:origin,AUTH_ISSUER:'https://auth.example.test',AUTH_AUDIENCE:'fixture',AUTH_JWKS_URL:'https://auth.example.test/jwks',OWNER_SUBJECT:'owner-fixture',DATABASE_URL:'fixture',ENABLE_SESSIONS:'true'};
const req=(path,{method='GET',headers={}}={})=>new Request(origin+path,{method,headers});
const fixture=()=>{
 const sessions=new Map();
 const connect=()=>async(strings,...values)=>{
  const sql=strings.join('?');
  if(sql.includes('ugc.create_session')){
   assert.equal(values[0],env.AUTH_ISSUER);
   assert.equal(values[1],env.OWNER_SUBJECT);
   assert.match(values[2],/^[a-f0-9]{64}$/);
   sessions.set(values[2],true);
   return [{expires_at:'fixture'}];
  }
  if(sql.includes('ugc.read_session'))return sessions.get(values[0])?[{auth_issuer:env.AUTH_ISSUER,auth_subject:env.OWNER_SUBJECT}]:[];
  if(sql.includes('ugc.revoke_session')){sessions.delete(values[0]);return [];}
  throw Error('Unexpected query');
 };
 const handle=createHandler({connect,authenticate:async request=>request.headers.get('Authorization')==='Bearer valid-fixture'?env.OWNER_SUBJECT:null});
 return {handle,sessions};
};
test('Missing config and disabled sessions fail closed',async()=>{
 const {handle}=fixture();
 assert.equal((await handle(req('/v1/session'),{...env,DATABASE_URL:''})).status,503);
 assert.equal((await handle(req('/v1/session'),{...env,ENABLE_SESSIONS:'false'})).status,503);
});
test('Anonymous requests cannot read workspace, session or private media readiness',async()=>{
 const {handle}=fixture();
 for(const path of ['/v1/session','/v1/workspace','/v1/media','/v1/media/status']){
  assert.equal((await handle(req(path),env)).status,401);
 }
});
test('Session creation requires trusted origin and verified identity; logout revokes it',async()=>{
 const {handle,sessions}=fixture();
 const login='/v1/session/login';
 assert.equal((await handle(req(login,{method:'POST',headers:{Origin:'https://other.example.test',Authorization:'Bearer valid-fixture'}}),env)).status,403);
 assert.equal((await handle(req(login,{method:'POST',headers:{Origin:origin}}),env)).status,401);
 const result=await handle(req(login,{method:'POST',headers:{Origin:origin,Authorization:'Bearer valid-fixture'}}),env);
 assert.equal(result.status,200);
 const header=result.headers.get('Set-Cookie');
 assert.match(header,/^__Host-ugc_session=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000$/);
 const cookie=header.split(';')[0];
 assert.equal(sessions.size,1);
 assert.equal((await handle(req('/v1/session',{headers:{Cookie:cookie}}),env)).status,200);
 assert.equal((await handle(req('/v1/session/logout',{method:'POST',headers:{Cookie:cookie,Origin:'https://other.example.test'}}),env)).status,403);
 const logout=await handle(req('/v1/session/logout',{method:'POST',headers:{Cookie:cookie,Origin:origin}}),env);
 assert.equal(logout.status,200);
 assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0$/);
 assert.equal(sessions.size,0);
 assert.equal((await handle(req('/v1/session',{headers:{Cookie:cookie}}),env)).status,401);
});

test('Cookie sessions do not require unused JWT configuration',async()=>{
 const {handle}=fixture();const cookieEnv={...env,AUTH_AUDIENCE:'',AUTH_JWKS_URL:''};
 assert.equal((await handle(req('/v1/session'),cookieEnv)).status,401);
 assert.equal((await handle(req('/v1/workspace'),cookieEnv)).status,401);
 assert.equal((await handle(req('/v1/session/login',{method:'POST',headers:{Origin:origin,Authorization:'Bearer valid-fixture'}}),cookieEnv)).status,503);
 assert.equal((await handle(req('/v1/session'),{...cookieEnv,OWNER_SUBJECT:''})).status,503);
});

test('OTP availability stays disabled unless explicitly enabled',async()=>{
 const {handle}=fixture();
 for(const [flag,expected] of [[undefined,false],['false',false],['true',true]]){
  const result=await handle(req('/v1/session'),{...env,ENABLE_OTP_LOGIN:flag});
  assert.equal(result.status,401);
  assert.deepEqual(await result.json(),{authenticated:false,otpAvailable:expected});
 }
});
