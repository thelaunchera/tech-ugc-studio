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
 return Object.freeze({
  restore:()=>call('/v1/session'),
  login:async token=>{if(typeof token!=='string'||!token||token.length>16000)throw Error('Sign in required');return call('/v1/session/login','POST',token);},
  logout:()=>call('/v1/session/logout','POST')
 });
}
