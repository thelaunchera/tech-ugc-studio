// Preserve array order and ignore JSONB object-key reordering.
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const recordsOnly=p=>p&&Object.keys(p).length===1&&p.records&&typeof p.records==='object'&&!Array.isArray(p.records)&&Object.values(p.records).every(Array.isArray);
export function workspaceRecordPatch(previous,next){
 if(!recordsOnly(previous)||!recordsOnly(next))return null;
 const patch=Object.create(null);
 for(const k of new Set([...Object.keys(previous.records),...Object.keys(next.records)])){
  if(!Object.hasOwn(next.records,k)){patch[k]=null;continue}
  const before=Object.hasOwn(previous.records,k)?previous.records[k]:[],after=next.records[k];
  let start=0,end=0;
  while(start<before.length&&start<after.length&&equal(before[start],after[start]))start++;
  while(end<before.length-start&&end<after.length-start&&equal(before[before.length-1-end],after[after.length-1-end]))end++;
  if(!Object.hasOwn(previous.records,k)||start!==before.length||start!==after.length)patch[k]={start,remove:before.length-start-end,items:after.slice(start,after.length-end)};
 }
 return patch;
}
// No tokens or OTP codes are persisted in browser storage.
export function createStudioSession({apiOrigin,request=fetch}){
 let recoveryOnly=false;
 const base=new URL(apiOrigin);
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Invalid API origin');
 async function call(path,method='GET',token){
  const headers=token?{Authorization:'Bearer '+token}:{};
  const res=await request(new URL(path,base),{method,headers,credentials:'include',cache:'no-store',redirect:'error'});
  if(res.status===401&&path==='/v1/session')return false;
  if(!res.ok)throw Error('Session unavailable');
  const data=await res.json();
  if(typeof data.authenticated!=='boolean')throw Error('Invalid session response');
  return data.authenticated;
 }
 async function accessStatus(){
  const res=await request(new URL('/v1/session',base),{method:'GET',credentials:'include',cache:'no-store',redirect:'error'});
  if(res.status!==200&&res.status!==401)throw Object.assign(Error('Session unavailable'),{code:'UNAVAILABLE'});
  const data=await res.json();
  if(typeof data?.authenticated!=='boolean'||data.authenticated!==(res.status===200))throw Object.assign(Error('Invalid session response'),{code:'UNAVAILABLE'});
  return {authenticated:data.authenticated,otpAvailable:data.otpAvailable===true};
 }
 async function code(route,email,otp){
  if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email.trim()))throw Object.assign(Error('Invalid email'),{code:'INVALID_EMAIL'});
  if(route==='verify'&&(typeof otp!=='string'||!/^\d{6}$/.test(otp)))throw Object.assign(Error('Invalid code'),{code:'INVALID_CODE'});
  const res=await request(new URL('/v1/session/code/'+route,base),{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',cache:'no-store',redirect:'error',body:JSON.stringify(route==='send'?{email:email.trim()}:{email:email.trim(),otp})});
  if(res.status===401)throw Object.assign(Error('Invalid or expired code'),{code:'INVALID_CODE'});
  if(res.status===429)throw Object.assign(Error('Try again later'),{code:'RATE_LIMIT'});
  if(!res.ok)throw Object.assign(Error('Session unavailable'),{code:'UNAVAILABLE'});
  const data=await res.json();
  if(route==='send'?res.status!==202||data.accepted!==true:res.status!==200||data.authenticated!==true)throw Error('Invalid session response');
  return true;
 }
 const validPayload=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const validRevision=value=>Number.isSafeInteger(value)&&value>=0;
 let baseline=null,baselineRevision=null,patchSupported=false;
 async function workspace(change){
  const options={credentials:'include',cache:'no-store',redirect:'error',method:'GET'};
  if(change){
   if(!validPayload(change.payload)||!validRevision(change.revision))throw Error('Invalid workspace');
   options.method='PUT';
   options.headers={'Content-Type':'application/json'};
   const patch=patchSupported&&baselineRevision===change.revision&&change.revision>0?workspaceRecordPatch(baseline,change.payload):null;
   // Even an unchanged large workspace must avoid a full snapshot upload.
   if(patch&&!Object.keys(patch).length){
    const first=Object.keys(change.payload.records)[0];
    if(first!==undefined)patch[first]={start:0,remove:0,items:[]};
   }
   const candidate=patch&&Object.keys(patch).length?JSON.stringify({patch,revision:change.revision}):null;
   const full=JSON.stringify(change);
   options.body=candidate&&candidate.length<full.length?candidate:full;
  }
  const res=await request(new URL('/v1/workspace',base),options);
  if(res.status===409)throw Object.assign(Error('Workspace changed on another device'),{code:'CONFLICT'});
  if(res.status===401)throw Object.assign(Error('Sign in required'),{code:'SESSION_EXPIRED'});
  if(!res.ok)throw Error('Workspace unavailable');
  const data=await res.json();
  if(!validRevision(data?.revision)||(change?data.revision!==change.revision+1:!validPayload(data.payload)))
   throw Error('Invalid workspace response');
  if(!change)patchSupported=data.recordPatch===1;
  baseline=JSON.parse(JSON.stringify(change?change.payload:data.payload));baselineRevision=data.revision;
  return data;
 }
 async function recoveryStatus(){const res=await request(new URL('/v1/session/recovery',base),{credentials:'include',cache:'no-store',redirect:'error'});if(res.status!==200){recoveryOnly=false;return false}const body=await res.json();recoveryOnly=body.authenticated===true&&body.localOnly===true;return recoveryOnly}
 async function enterRecovery(key){if(typeof key!=='string'||!/^[0-9a-f]{64}$/.test(key))throw Error('Clave de recuperación inválida.');const res=await request(new URL('/v1/session/recovery',base),{method:'POST',credentials:'include',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({key})});if(!res.ok||!await recoveryStatus())throw Error('No se pudo validar la clave de recuperación.');return true}
 return Object.freeze({
  get recoveryOnly(){return recoveryOnly},recoveryStatus,enterRecovery,
  sendCode:email=>code('send',email),
  verifyCode:(email,otp)=>code('verify',email,otp),
  readWorkspace:()=>workspace(),
  saveWorkspace:(payload,revision)=>workspace({payload,revision}),
  restore:()=>call('/v1/session'),
  accessStatus,
  login:async token=>{if(typeof token!=='string'||!token||token.length>16000)throw Error('Sign in required');return call('/v1/session/login','POST',token);},
  logout:async()=>{if(!recoveryOnly)return call('/v1/session/logout','POST');const res=await request(new URL('/v1/session/recovery/logout',base),{method:'POST',credentials:'include',cache:'no-store',redirect:'error'});if(!res.ok)throw Error('No se pudo cerrar el acceso local.');recoveryOnly=false;return false}
 });
}
