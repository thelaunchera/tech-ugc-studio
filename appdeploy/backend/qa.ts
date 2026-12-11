import { db, json, error, requireAuth, notifications } from '@appdeploy/sdk';
import type {RouterRoutes} from '@appdeploy/sdk';
export const qaRoutes:RouterRoutes={
 'POST /api/qa/self-check':[
  requireAuth(),
  async({user})=>{
   const owner=user!.userId;
   const id=crypto.randomUUID(),table='ugc_qa_'+owner.replace(/[^A-Za-z0-9]/g,'');
   const result:Record<string,string>={auth:'PASS',write:'NOT_RUN',read:'NOT_RUN',delete:'NOT_RUN'};
   try{
    const [saved]=await db.tx.add(table,[{id,owner,createdAt:Date.now(),marker:'ugc-private-qa'}]);
    if(!saved)return error('Test write failed',503);
    result.write='PASS';
    const [found]=await db.get<{owner:string;marker:string}>(table,[id],{consistent:true});
    if(found?.owner!==owner||found.marker!=='ugc-private-qa')return error('Test read mismatch',503);
    result.read='PASS';
   }catch(err){return error('Test database failure: '+String(err),503)}
   finally{
    try{const [removed]=await db.delete(table,[id]);result.delete=removed?'PASS':'FAIL'}catch{result.delete='FAIL'}
   }
   return json({checks:result,at:new Date().toISOString()});
  }
 ],
 'POST /api/qa/notify-self':[
  requireAuth(),
  async({user})=>{
   const result=await notifications.send({userIds:[user!.userId],
    notification:{title:'Tech UGC Studio · Test',body:'Esta es una prueba de notificaciones del Studio.',url:'/'},
    data:{kind:'manual-qa'},ttlSeconds:300});
   return json({attempted:true,sent:result.sent,failed:result.failed,errors:result.errors||[]});
  }
 ]
};
