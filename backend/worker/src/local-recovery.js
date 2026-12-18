// Independent, expiring owner recovery capability. Never accepted by account/data APIs.
const OWNER_DIGEST='e0cf57a1325b8289bdfd4c7f5940729e53fdbf0c05cfe7a5e41f77b6cff8b3aa';
const EXPIRES=Date.parse('2027-01-01T00:00:00Z'), NAME='__Host-ugc_recovery';
const response=(body,status,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const cookie=(key,age)=>NAME+'='+key+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
function token(request){const matches=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(NAME+'='));return matches.length===1?matches[0].slice(NAME.length+1):''}
async function valid(key,digest){if(typeof key!=='string'||!/^[0-9a-f]{64}$/.test(key))return false;const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));let different=0;for(let i=0;i<32;i++)different|=bytes[i]^parseInt(digest.slice(i*2,i*2+2),16);return different===0}
export function createLocalRecovery({digest=OWNER_DIGEST,expires=EXPIRES,now=()=>Date.now()}={}){
 return async(request,env)=>{
  const url=new URL(request.url),path=url.pathname,origin=request.headers.get('Origin');
  if(!env.STUDIO_ORIGIN||url.origin!==env.STUDIO_ORIGIN||(origin&&origin!==env.STUDIO_ORIGIN))return response({authenticated:false},403);
  if(path==='/v1/session/recovery/logout'){if(request.method!=='POST'||origin!==env.STUDIO_ORIGIN)return response({authenticated:false},403);return response({authenticated:false},200,{'Set-Cookie':cookie('',0)})}
  if(now()>=expires)return response({authenticated:false},401);
  if(request.method==='GET'){const ok=await valid(token(request),digest);return response({authenticated:ok,localOnly:ok},ok?200:401)}
  if(request.method!=='POST'||origin!==env.STUDIO_ORIGIN)return response({authenticated:false},403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return response({authenticated:false},400);
  let key;try{const reader=request.body?.getReader();if(!reader)throw Error();let n=0,chunks=[];try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>256){await reader.cancel();throw Error()}chunks.push(value)}}finally{reader.releaseLock()}const bytes=new Uint8Array(n);let i=0;for(const b of chunks){bytes.set(b,i);i+=b.length}key=JSON.parse(new TextDecoder().decode(bytes)).key}catch{return response({authenticated:false},400)}
  if(!await valid(key,digest))return response({authenticated:false},401);
  return response({authenticated:true,localOnly:true},200,{'Set-Cookie':cookie(key,Math.max(0,Math.floor((expires-now())/1000)))});
 };
}
export const handleLocalRecovery=createLocalRecovery();
