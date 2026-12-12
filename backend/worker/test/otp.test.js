import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../src/index.js';
const origin='https://studio.example.test', email='owner@example.test';
const env={STUDIO_ORIGIN:origin,AUTH_ISSUER:'https://auth.example.neon.tech/auth',AUTH_AUDIENCE:'fixture',AUTH_JWKS_URL:'https://auth.example.test/jwks',OWNER_SUBJECT:'owner-fixture',DATABASE_URL:'fixture',ENABLE_SESSIONS:'true',ENABLE_OTP_LOGIN:'true'};
const make=({allowed=true,providerId=env.OWNER_SUBJECT,verified=true,sendStatus=200,sendBody={success:true}}={})=>{
 const calls=[],sessions=[],diagnostics=[];
 const handle=createHandler({connect:()=>async(strings,...values)=>{
  const q=strings.join('?');
  if(q.includes('ugc.reserve_login')){assert.match(values[0],/^[a-f0-9]{64}$/);return allowed?[{issuer:env.AUTH_ISSUER,subject:env.OWNER_SUBJECT}]:[]}
  if(q.includes('ugc.record_otp_delivery')){diagnostics.push({state:values[2],http:values[3]});return []}
  if(q.includes('ugc.create_session')){sessions.push(values);return [{}]}
  throw Error('Unexpected query');
 },authRequest:async(url,options)=>{
  calls.push({url,body:JSON.parse(options.body)});
  assert.equal(options.redirect,'manual');assert.equal(options.headers.Origin,origin);
  if(String(url).endsWith('/send-verification-otp'))return Response.json(sendBody,{status:sendStatus});
  return Response.json({user:{id:providerId,email,emailVerified:verified},token:'fixture'});
 }});
 const post=(route,body,config=env,requestOrigin=origin)=>handle(new Request(origin+'/v1/session/code/'+route,{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(body)}),config);
 return {post,calls,sessions,diagnostics};
};
test('OTP is gated, same-origin, and format checked',async()=>{
 const {post,calls}=make();
 assert.equal((await post('send',{email},{...env,ENABLE_OTP_LOGIN:'false'})).status,503);
 assert.equal((await post('send',{email},env,'https://other.example.test')).status,403);
 assert.equal((await post('verify',{email,otp:'x'})).status,400);
 assert.equal(calls.length,0);
});
test('Denied reservation never calls identity provider; send response is uniform',async()=>{
 const {post,calls,sessions}=make({allowed:false});
 assert.equal((await post('send',{email})).status,202);
 assert.equal((await post('verify',{email,otp:'123456'})).status,401);
 assert.equal(calls.length,0);assert.equal(sessions.length,0);
});
test('Verified matching owner exchanges OTP for a secure local session',async()=>{
 const {post,calls,sessions}=make();
 assert.equal((await post('send',{email})).status,202);
 assert.equal(String(calls[0].url),env.AUTH_ISSUER+'/email-otp/send-verification-otp');
 const response=await post('verify',{email,otp:'123456'});
 assert.equal(calls[1].url,env.AUTH_ISSUER+'/sign-in/email-otp');
 assert.equal(response.status,200);
 assert.match(response.headers.get('Set-Cookie'),/HttpOnly; SameSite=Strict; Max-Age=2592000/);
 assert.equal(sessions.length,1);
 assert.deepEqual(await response.json(),{authenticated:true});
});
test('Wrong provider user or unverified email cannot create local session',async()=>{
 for(const settings of [{providerId:'someone-else'},{verified:false}]){
  const {post,sessions}=make(settings);
  assert.equal((await post('verify',{email,otp:'123456'})).status,401);
  assert.equal(sessions.length,0);
 }
});

test('A rejected or unacknowledged provider request never reports successful sending',async()=>{
 for(const settings of [{sendStatus:429,sendBody:{error:'rate limited'}},{sendStatus:403,sendBody:{error:'forbidden'}},{sendStatus:307,sendBody:{success:true}},{sendBody:{success:false}}]){
  const {post,sessions}=make(settings);
  assert.equal((await post('send',{email})).status,503);
  assert.equal(sessions.length,0);
 }
});

test('Only the approved owner request records sanitized provider status',async()=>{
 const denied=make({allowed:false});
 await denied.post('send',{email});assert.deepEqual(denied.diagnostics,[]);
 const ok=make();await ok.post('send',{email});
 assert.deepEqual(ok.diagnostics,[{state:'requested',http:null},{state:'accepted',http:200}]);
 const fail=make({sendStatus:403});assert.equal((await fail.post('send',{email})).status,503);
 assert.deepEqual(fail.diagnostics,[{state:'requested',http:null},{state:'http_error',http:403}]);
});
