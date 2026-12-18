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

import {readFileSync} from 'node:fs';
import {mountStudioEntry} from '../studio-owner-access.js';
test('HTML hides private shell before any JavaScript or session lookup',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/<body class="studio-locked">/);
 assert.match(html,/<header hidden inert>/);
 assert.match(html,/<main hidden inert>/);
 assert.match(html,/function startStudio\(session,lock\)/);
 assert.ok(html.indexOf('function startStudio(session,lock)')<html.indexOf("localStorage.getItem('ugc-studio-v1')"));
 assert.ok(html.includes('initialize:startStudio'));
});
test('Private entry stays locked on failed readiness; email is editable and valid cookie unlocks',async()=>{
 const make=()=>({hidden:false,disabled:false,readOnly:false,value:'',textContent:'',events:{},addEventListener(n,f){this.events[n]=f},focus(){},checkValidity(){return true},reportValidity(){}});
 const retry=make();const form=make(),email=make(),otp=make(),codeLabel=make(),submit=make(),resend=make(),back=make(),status=make(),entry=make(),header=make(),main=make(),events={};
 const map={'form':form,'#owner-email':email,'#owner-code':otp,'#owner-code-label':codeLabel,'button[type=submit]':submit,'#owner-resend':resend,'#owner-back':back,'[role=status]':status};
 form.append=node=>assert.equal(node,retry);entry.querySelector=s=>map[s];const classes=new Set();
 const oldDocument=globalThis.document,oldWindow=globalThis.window;
 globalThis.document={createElement:()=>retry,querySelector:s=>({'#studio-entry':entry,'body > header':header,'body > main':main})[s],body:{classList:{add:s=>classes.add(s),remove:s=>classes.delete(s)}},addEventListener:(n,f)=>{events[n]=f}};
 let restoredEvents=0;globalThis.window={addEventListener:(n,f)=>{events[n]=f},dispatchEvent:e=>{if(e.type==='studio-session-restored')restoredEvents++}};
 let initialized=0,sendCalls=0,verifyCalls=0,authenticated=false;
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  mountStudioEntry({session:{accessStatus:async()=>{throw Error('Unavailable')},sendCode:async e=>{assert.equal(e,'owner@example.test');sendCalls++},verifyCode:async(e,c)=>{assert.equal(c,'123456');verifyCalls++;authenticated=true},restore:async()=>authenticated},initialize:()=>{initialized++}});
  await tick();
  assert.equal(header.hidden,true);assert.equal(main.inert,true);assert.equal(initialized,0);
  assert.equal(email.disabled,false);assert.equal(submit.disabled,false);assert.equal(retry.hidden,false);
  email.value='owner@example.test';
  await form.events.submit({preventDefault(){}});
  assert.equal(sendCalls,1);assert.equal(initialized,0);assert.equal(codeLabel.hidden,false);
  otp.value='123456';
  await form.events.submit({preventDefault(){}});
  assert.equal(verifyCalls,1);assert.equal(initialized,1);assert.equal(main.hidden,false);assert.equal(entry.hidden,true);assert.equal(restoredEvents,1);
 }finally{globalThis.document=oldDocument;globalThis.window=oldWindow}
});

import {sameRecords,canResumeWorkspace} from '../studio-sync-state.js';
test('Automatic sync only resumes after consent and matching server snapshot',()=>{
 const localRecords={b:[{z:1,a:2}],a:[]},remote={revision:2,payload:{records:{a:[],b:[{a:2,z:1}]}}};
 const state={enabled:true,localRevision:'2',localRecords,remote};
 assert.equal(sameRecords(localRecords,remote.payload.records),true);
 assert.equal(canResumeWorkspace(state),true);
 for(const change of [{enabled:false},{localRevision:'1'},{localRecords:{a:[1]}},{remote:{revision:0,payload:{}}},{remote:{revision:2,payload:{records:null}}}])assert.equal(canResumeWorkspace({...state,...change}),false);
});

test('optional portfolio editor cannot block initial authentication',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.doesNotMatch(html,/import \{mountCreatorSettings\} from/);assert.match(html,/import\('\.\/creator-settings-panel\.js\?v=portfolio\d+'\)/);assert.match(html,/El resto del Studio sigue disponible/);const gate=readFileSync(new URL('../studio-owner-access.js',import.meta.url),'utf8');assert.match(gate,/Tu sesión está activa, pero el Studio no pudo cargar/);assert.match(gate,/event\.persisted&&!busy/);});

test('creative tools load independently of authentication',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');for(const name of ['academy-practice','video-skills','delivery-tools','campaign-builder','resource-vault']){assert.ok(!html.split('\n').some(line=>line.startsWith('import ')&&line.includes('./'+name+'.js')));assert.ok(html.includes("import('./"+name+".js?v="+(name==="campaign-builder"?"6":name==="delivery-tools"?"5":name==="video-skills"?"4":["resource-vault","academy-practice"].includes(name)?"3":"2")+"')"))}assert.match(html,/optionalMount/)});

test('dashboard exposes all five creative tools directly',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');const hub=html.slice(html.indexOf("const creativeHub="),html.indexOf("const learning=academyProgress"));for(const title of ['Video Skills Studio','Campaign Builder','Creative Resource Vault','Client Delivery','Creator Academy Pro'])assert.ok(hub.includes(title));assert.ok(hub.includes('navigateTo(module)'));assert.ok(hub.includes("academyTab='learning'"));});


import {workspaceRecordPatch} from '../studio-session-client.js';
test('Record patch isolates middle edit and preserves order and other sections',()=>{
 const a={records:{Prompts:[{a:1,b:2},{a:3},{a:4}],CRM:[{name:'lead'}]}};
 const b={records:{Prompts:[{b:2,a:1},{a:30},{a:4}],CRM:[{name:'lead'}]}};
 assert.deepEqual({...workspaceRecordPatch(a,b)},{Prompts:{start:1,remove:1,items:[{a:30}]}});
 assert.deepEqual({...workspaceRecordPatch(a,{records:{Prompts:[],New:[]}})},{Prompts:{start:0,remove:3,items:[]},CRM:null,New:{start:0,remove:0,items:[]}});
});
test('Negotiated client sends a single changed record and preserves legacy fallback',async()=>{
 const original={records:{Prompts:[{Prompt:'x'.repeat(10000)},{Prompt:'old'}],CRM:[{name:'lead'}]}};
 const changed={records:{Prompts:[original.records.Prompts[0],{Prompt:'new'}],CRM:original.records.CRM}};
 for(const capability of [true,false]){
  const sent=[];
  const client=createStudioSession({apiOrigin:origin,request:async(url,opts)=>{
   if(opts.method==='GET')return Response.json({payload:original,revision:8,...(capability?{recordPatch:1}:{})});
   sent.push(JSON.parse(opts.body));return Response.json({revision:9});
  }});
  await client.readWorkspace();await client.saveWorkspace(changed,8);
  assert.deepEqual(sent[0],capability?{patch:{Prompts:{start:1,remove:1,items:[{Prompt:'new'}]}},revision:8}:{payload:changed,revision:8});
 }
});


test('Unchanged large workspace uses a small revision-checked no-op patch',async()=>{
 const payload={records:{Prompts:[{Prompt:'x'.repeat(1100000)}]}};
 const client=createStudioSession({apiOrigin:origin,request:async(url,opts)=>{
  if(opts.method==='GET')return Response.json({payload,revision:8,recordPatch:1});
  assert.deepEqual(JSON.parse(opts.body),{patch:{Prompts:{start:0,remove:0,items:[]}},revision:8});
  return Response.json({revision:9});
 }});
 await client.readWorkspace();
 assert.equal((await client.saveWorkspace(payload,8)).revision,9);
});

import {freshWarmup,warmupElapsed,warmupReport} from '../editugc-warmup.js';
test('EditUGC warm-up is inactive by default and has seven independent report days',()=>{const w=freshWarmup();assert.equal(w.enabled,false);assert.equal(w.approved,false);assert.equal(w.days.length,7);w.days[0].minutes[0]=20;assert.equal(w.days[1].minutes[0],0);assert.equal(warmupElapsed({startedAt:1000},61000),60);assert.match(warmupReport(w.days[0],1),/Instagram: 20 min/);assert.match(warmupReport(w.days[0],1),/1\/7/)});

test('Refresh Studio reloads code without requiring a cloud record read or replacing local records',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');const start=html.indexOf('refreshButton.onclick=async()=>');assert.ok(start>=0);const handler=html.slice(start,html.indexOf('let pendingThumbnail',start));assert.match(handler,/location\.replace\(url\.href\)/);assert.doesNotMatch(handler,/refreshRecords\(/);assert.doesNotMatch(handler,/localStorage\.(setItem|removeItem|clear)/);assert.match(html,/Comprobar registros de la nube/);assert.match(html,/QuotaExceededError/)});
