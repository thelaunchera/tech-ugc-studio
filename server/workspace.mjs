// Hosting-neutral handler. Adapters must verify sessions and provide a transactional DB.
export function workspaceHandler({verifySession, transaction, origin}) {
 if (typeof verifySession!=='function' || typeof transaction!=='function' || !/^https:\/\/[^/]+$/.test(origin||'')) throw new Error('Missing secure configuration');
 return async function handle(request) {
  const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  try {
   if (!['GET','PUT'].includes(request.method)) return reply({error:'Method not allowed'},405);
   if (request.method==='PUT' && request.headers.get('Origin')!==origin) return reply({error:'Forbidden'},403);
   if (request.method==='PUT' && !/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||'')) return reply({error:'Expected JSON'},415);
   const session=await verifySession(request);
   if (typeof session?.ownerId!=='string' || !session.ownerId.trim() || session.ownerId.length>256 || session.authorized!==true) return reply({error:'Unauthorized'},401);
   let input;
   if(request.method==='PUT'){
    const raw=await request.text();
    if(new TextEncoder().encode(raw).length>1900000)return reply({error:'Payload too large'},413);
    try{input=JSON.parse(raw)}catch{return reply({error:'Invalid JSON'},400)}
    if(!input||!Number.isSafeInteger(input.revision)||input.revision<0||!input.payload||typeof input.payload!=='object'||Array.isArray(input.payload))return reply({error:'Invalid workspace'},400);
   }
   return await transaction(async db=>{
    await db.query("SELECT set_config('ugc.owner_id', $1, true)",[session.ownerId]);
    await db.query("INSERT INTO ugc_workspace(owner_id) VALUES($1) ON CONFLICT DO NOTHING",[session.ownerId]);
    if(request.method==='GET'){
     const result=await db.query("SELECT payload,revision,updated_at FROM ugc_workspace WHERE owner_id=$1",[session.ownerId]);
     return reply(result.rows[0]??{payload:{},revision:0,updated_at:null});
    }
    const result=await db.query("UPDATE ugc_workspace SET payload=$1::jsonb,revision=revision+1,updated_at=now() WHERE owner_id=$2 AND revision=$3 RETURNING revision,updated_at",[JSON.stringify(input.payload),session.ownerId,input.revision]);
    return result.rows.length?reply(result.rows[0]):reply({error:'Revision conflict'},409);
   });
  }catch{return reply({error:'Workspace unavailable'},503)}
 };
}
