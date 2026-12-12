import { neon } from '@neondatabase/serverless';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status, headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}
});
const configured = env => ['AUTH_ISSUER','AUTH_AUDIENCE','AUTH_JWKS_URL','OWNER_SUBJECT','DATABASE_URL','STUDIO_ORIGIN'].every(k=>typeof env[k]==='string' && env[k].length>0);
const jwksCache = new Map();
async function identity(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ') || auth.length>16384) return null;
  try {
    const url = new URL(env.AUTH_JWKS_URL);
    if(url.protocol!=='https:') return null;
    if(!jwksCache.has(url.href)) jwksCache.set(url.href,createRemoteJWKSet(url));
    const {payload} = await jwtVerify(auth.slice(7),jwksCache.get(url.href),{
      issuer:env.AUTH_ISSUER,audience:env.AUTH_AUDIENCE,algorithms:['RS256','ES256'],requiredClaims:['sub','exp','iat']
    });
    return payload.sub===env.OWNER_SUBJECT ? payload.sub : null;
  } catch { return null; }
}
async function boundedJson(request) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||'')) throw Error('invalid');
  const reader=request.body?.getReader();
  if(!reader) throw Error('invalid');
  const chunks=[]; let size=0;
  try {
    while(true){const {value,done}=await reader.read(); if(done)break; size+=value.byteLength;
      if(size>205000){await reader.cancel();throw Error('large');} chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  } finally {reader.releaseLock();}
}
export function createHandler({authenticate=identity,connect=env=>neon(env.DATABASE_URL)}={}) {
  return async (request,env)=>{
    const path=new URL(request.url).pathname;
    const origin=request.headers.get('Origin');
    if(path==='/health' && request.method==='GET') return json({service:'tech-ugc-api',configured:configured(env)});
    if(origin && origin!==env.STUDIO_ORIGIN) return json({error:'Forbidden'},403);
    const cors=origin===env.STUDIO_ORIGIN && origin ? {'Access-Control-Allow-Origin':origin,'Vary':'Origin'} : {};
    if(request.method==='OPTIONS') return origin===env.STUDIO_ORIGIN && origin
      ? new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET,PUT,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Max-Age':'600'}})
      : json({error:'Forbidden'},403);
    if(path!=='/v1/workspace') return json({error:'Not found'},404,cors);
    if(!['GET','PUT'].includes(request.method)) return json({error:'Method not allowed'},405,cors);
    if(!configured(env)) return json({error:'Service unavailable'},503,cors);
    const subject=await authenticate(request,env);
    if(!subject) return json({error:'Unauthorized'},401,cors);
    try {
      const sql=connect(env);
      if(request.method==='GET'){
        const rows=await sql`SELECT * FROM ugc.read_workspace(${env.AUTH_ISSUER},${subject})`;
        if(!rows.length) return json({error:'Forbidden'},403,cors);
        return json({payload:rows[0].payload,revision:Number(rows[0].revision)},200,cors);
      }
      let body;try{body=await boundedJson(request);}catch{return json({error:'Invalid workspace'},400,cors);}
      if(!body || !body.payload || typeof body.payload!=='object' || Array.isArray(body.payload) ||
        !Number.isSafeInteger(body.revision) || body.revision<0 || new TextEncoder().encode(JSON.stringify(body.payload)).length>200000)
        return json({error:'Invalid workspace'},400,cors);
      const rows=await sql`SELECT * FROM ugc.save_workspace(${env.AUTH_ISSUER},${subject},${JSON.stringify(body.payload)}::jsonb,${body.revision}::bigint)`;
      if(!rows.length) return json({error:'Forbidden'},403,cors);
      if(!rows[0].saved) return json({error:'Revision conflict',revision:Number(rows[0].revision)},409,cors);
      return json({revision:Number(rows[0].revision)},200,cors);
    }catch{return json({error:'Service unavailable'},503,cors);}
  };
}
export default {fetch:createHandler()};
