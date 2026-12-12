import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudioSession} from '../studio-session-client.js';
const origin='https://studio.example.test',email='owner@example.test';
test('OTP requests use same-origin secure cookie transport and explicit acknowledgement',async()=>{
 const calls=[];
 const client=createStudioSession({apiOrigin:origin,request:async(url,opts)=>{
  calls.push({url:String(url),opts});
  return String(url).endsWith('/send')?Response.json({accepted:true},{status:202}):Response.json({authenticated:true});
 }});
 assert.equal(await client.sendCode(email),true);
 assert.equal(await client.verifyCode(email,'123456'),true);
 assert.deepEqual(calls.map(c=>new URL(c.url).pathname),['/v1/session/code/send','/v1/session/code/verify']);
 assert.deepEqual(calls.map(c=>JSON.parse(c.opts.body)),[{email},{email,otp:'123456'}]);
 for(const {opts} of calls){assert.equal(opts.credentials,'include');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,undefined)}
});
test('Invalid input never reaches server and incorrect codes are rejected',async()=>{
 let count=0;
 const client=createStudioSession({apiOrigin:origin,request:async()=>{count++;return Response.json({error:'Invalid code'},{status:401})}});
 await assert.rejects(client.sendCode('bad'),{code:'INVALID_EMAIL'});
 await assert.rejects(client.verifyCode(email,'a'),{code:'INVALID_CODE'});
 assert.equal(count,0);
 await assert.rejects(client.verifyCode(email,'123456'),{code:'INVALID_CODE'});
 assert.equal(count,1);
});
test('No success for unavailable or malformed responses',async()=>{
 for(const response of [Response.json({}, {status:503}),Response.json({accepted:false},{status:202}),Response.json({accepted:true})]){
  const client=createStudioSession({apiOrigin:origin,request:async()=>response});
  await assert.rejects(client.sendCode(email));
 }
});

test('OTP readiness distinguishes active sessions, disabled OTP, and unavailable backend',async()=>{
 for(const [body,status,expected] of [
  [{authenticated:false,otpAvailable:true},401,{authenticated:false,otpAvailable:true}],
  [{authenticated:false,otpAvailable:false},401,{authenticated:false,otpAvailable:false}],
  [{authenticated:false},401,{authenticated:false,otpAvailable:false}],
  [{authenticated:true},200,{authenticated:true,otpAvailable:false}]
 ]){
  const client=createStudioSession({apiOrigin:origin,request:async(url,opts)=>{
   assert.equal(new URL(url).pathname,'/v1/session');
   assert.equal(opts.method,'GET');
   assert.equal(opts.credentials,'include');
   assert.equal(opts.cache,'no-store');
   return Response.json(body,{status});
  }});
  assert.deepEqual(await client.accessStatus(),expected);
 }
 for(const response of [Response.json({}, {status:503}),Response.json({}, {status:401}),Response.json({authenticated:true}, {status:401}),Response.json({authenticated:false})]){
  const client=createStudioSession({apiOrigin:origin,request:async()=>response});
  await assert.rejects(client.accessStatus(),{code:'UNAVAILABLE'});
 }
});
