// No tokens are persisted. The identity provider must supply the initial verified JWT.
export function createStudioSession({apiOrigin,request=fetch}){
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
 async function otp(action,email,code){
  const res=await request(new URL('/v1/session/otp/'+action,base),{method:'POST',credentials:'include',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='send'?{email}:{email,otp:code})});
  if(res.status===401)return false;
  if(!res.ok)throw Error('Session unavailable');
  const data=await res.json();
  return action==='send'?data?.accepted===true:data?.authenticated===true;
 }
 const validPayload=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const validRevision=value=>Number.isSafeInteger(value)&&value>=0;
 async function workspace(change){
  const options={credentials:'include',cache:'no-store',redirect:'error',method:'GET'};
  if(change){
   if(!validPayload(change.payload)||!validRevision(change.revision))throw Error('Invalid workspace');
   options.method='PUT';
   options.headers={'Content-Type':'application/json'};
   options.body=JSON.stringify(change);
  }
  const res=await request(new URL('/v1/workspace',base),options);
  if(res.status===409)throw Object.assign(Error('Workspace changed on another device'),{code:'CONFLICT'});
  if(res.status===401)throw Object.assign(Error('Sign in required'),{code:'SESSION_EXPIRED'});
  if(!res.ok)throw Error('Workspace unavailable');
  const data=await res.json();
  if(!validRevision(data?.revision)||(change?data.revision!==change.revision+1:!validPayload(data.payload)))
   throw Error('Invalid workspace response');
  return data;
 }
 return Object.freeze({
  readWorkspace:()=>workspace(),
  saveWorkspace:(payload,revision)=>workspace({payload,revision}),
  restore:()=>call('/v1/session'),
  requestCode:email=>otp('send',email),
  verifyCode:(email,code)=>otp('verify',email,code),
  login:async token=>{if(typeof token!=='string'||!token||token.length>16000)throw Error('Sign in required');return call('/v1/session/login','POST',token);},
  logout:()=>call('/v1/session/logout','POST')
 });
}
