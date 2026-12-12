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
test('Anonymous requests cannot read workspace, session or private media',async()=>{
 const {handle}=fixture();
 for(const path of ['/v1/session','/v1/workspace','/v1/media']){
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

test('OTP only calls provider for reserved owner, rejects wrong code, and persists a valid session',async()=>{
 const e={...env,ENABLE_OWNER_OTP:'true'};
 let reserved=false, sends=0, verifies=0;
 const sessions=new Map();
 const expected=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('owner@example.test'))),b=>b.toString(16).padStart(2,'0')).join('');
 const connect=()=>async(strings,...values)=>{
  const sql=strings.join('?');
  if(sql.includes('ugc.reserve_login')){
   if(values[0]!==expected)return [];
   if(values[1]){if(reserved)return [];reserved=true;}
   else if(!reserved)return [];
   return [{issuer:e.AUTH_ISSUER,subject:e.OWNER_SUBJECT}];
  }
  if(sql.includes('ugc.create_session')){sessions.set(values[2],true);return [{expires_at:'fixture'}];}
  if(sql.includes('ugc.read_session'))return sessions.has(values[0])?[{auth_issuer:e.AUTH_ISSUER,auth_subject:e.OWNER_SUBJECT}]:[];
  throw Error('Unexpected SQL');
 };
 const handle=createHandler({connect,verifyOwnerOtp:async(_env,action,email,otp)=>{
  assert.equal(email,'owner@example.test');
  if(action==='send'){sends++;return true;}
  verifies++;return otp==='123456'?e.OWNER_SUBJECT:null;
 }});
 const post=(action,body,site=origin)=>new Request(origin+'/v1/session/otp/'+action,{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await handle(post('send',{email:'owner@example.test'}),{...e,ENABLE_OWNER_OTP:'false'})).status,503);
 assert.equal((await handle(post('send',{email:'owner@example.test'},'https://other.example.test'),e)).status,403);
 assert.equal((await handle(post('send',{email:'other@example.test'}),e)).status,202);
 assert.equal(sends,0);
 assert.equal((await handle(post('send',{email:'OWNER@example.test'}),e)).status,202);
 assert.equal((await handle(post('send',{email:'owner@example.test'}),e)).status,202);
 assert.equal(sends,1);
 assert.equal((await handle(post('verify',{email:'other@example.test',otp:'123456'}),e)).status,401);
 assert.equal(verifies,0);
 assert.equal((await handle(post('verify',{email:'owner@example.test',otp:'000000'}),e)).status,401);
 const valid=await handle(post('verify',{email:'owner@example.test',otp:'123456'}),e);
 assert.equal(valid.status,200);
 assert.equal(sessions.size,1);
 const cookie=valid.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await handle(req('/v1/session',{headers:{Cookie:cookie}}),e)).status,200);
});

test('Cookie sessions do not require unused JWT configuration',async()=>{
 const {handle}=fixture();
 const cookieEnv={...env,AUTH_AUDIENCE:'',AUTH_JWKS_URL:''};
 assert.equal((await handle(req('/v1/session'),cookieEnv)).status,401);
 assert.equal((await handle(req('/v1/workspace'),cookieEnv)).status,401);
 assert.equal((await handle(req('/v1/session/login',{method:'POST',headers:{Origin:origin,Authorization:'Bearer valid-fixture'}}),cookieEnv)).status,503);
 assert.equal((await handle(req('/v1/session'),{...cookieEnv,OWNER_SUBJECT:''})).status,503);
 assert.equal((await handle(req('/v1/workspace'),{...cookieEnv,ENABLE_SESSIONS:'false'})).status,503);
});
