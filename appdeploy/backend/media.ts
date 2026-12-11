import { db, json, error, requireAuth, storage } from '@appdeploy/sdk';
import type { RouterRoutes } from '@appdeploy/sdk';

type Media={owner:string;name:string;type:string;size:number;path:string;createdAt:number};
const table=(owner:string)=>'ugc_media_'+owner.replace(/[^a-zA-Z0-9]/g,'');
const allowed=new Set(['image/png','image/jpeg','image/webp','image/heic','image/heif','video/mp4','video/quicktime']);
function validBase64(data:string,type:string):boolean{
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(data)||data.length%4!==0)return false;
 const head=atob(data.slice(0,60));
 if(type==='image/png')return head.startsWith('\x89PNG\r\n\x1a\n');
 if(type==='image/jpeg')return head.startsWith('\xff\xd8\xff');
 if(type==='image/webp')return head.startsWith('RIFF')&&head.slice(8,12)==='WEBP';
 if(type==='video/mp4'||type==='video/quicktime')return head.slice(4,8)==='ftyp';
 if(type==='image/heic'||type==='image/heif')return head.slice(4,8)==='ftyp';
 return false;
}
export const mediaRoutes:RouterRoutes={
 'GET /api/public-media/:slug/:id':[
  async({params})=>{
   if(!/^[0-9a-f-]{36}$/i.test(params.slug)||!/^[0-9a-f]{64}$/.test(params.id))return error('Not found',404);
   const [published]=await db.get<{owner:string;works:Array<Record<string,string>>}>('ugc_public_portfolios',[params.slug],{consistent:true});
   if(!published||(published as typeof published & {status?:string}).status==='withdrawn'||!published.works.some(work=>work.MediaId===params.id||work.VideoId===params.id))return error('Not found',404);
   const owner=published.owner;
   const [record]=await db.get<Media>(table(owner),[params.id],{consistent:true});
   if(!record||record.owner!==owner)return error('Not found',404);
   const [file]=await storage.read([record.path]);
   if(!file?.content)return error('Not found',404);
   return json({contentType:record.type,base64:file.content});
  }
 ],
 'GET /api/media':[
  requireAuth(),async({user,query})=>{
   const page=await db.list<Media>(table(user!.userId),
     {limit:50,nextToken:query.cursor||undefined,appdeploy_system_id:true});
   const records=page.items.filter(item=>item.owner===user!.userId)
     .map(item=>({id:item.__appdeploy_ddb_id,name:item.name,type:item.type,size:item.size,createdAt:item.createdAt}));
   return json({records,nextToken:page.nextToken||null});
  }
 ],
 'POST /api/media':[
  requireAuth(),async({user,body})=>{
   const input=body as {name?:unknown;type?:unknown;size?:unknown;base64?:unknown};
   if(typeof input?.name!=='string'||typeof input.type!=='string'||typeof input.size!=='number'||
     typeof input.base64!=='string'||!allowed.has(input.type)||input.name.length>255||
     input.size<=0||input.size>4*1024*1024||
     Math.floor(input.base64.length*3/4)<input.size-2||Math.floor(input.base64.length*3/4)>input.size+2||
     !validBase64(input.base64,input.type))return error('Archivo no admitido, dañado o superior al límite técnico de 4 MB por carga',400);
   const owner=user!.userId;
   const bytes=Uint8Array.from(atob(input.base64),c=>c.charCodeAt(0));
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   const id=[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
   const [previous]=await db.get<Media>(table(owner),[id],{consistent:true});
   if(previous&&previous.owner===owner)return json({id,alreadyExists:true});
   const path='private/'+owner+'/'+id;
   const [written]=await storage.write([{path,content:input.base64,contentType:input.type}]);
   if(!written)return error('No se pudo almacenar el archivo',503);
   try{
    const [dbId]=await db.tx.add(table(owner),[{id,owner,name:input.name,
      type:input.type,size:input.size,path,createdAt:Date.now()}]);
    if(!dbId)throw Error('Failed to save media metadata');
    return json({id},201);
   }catch{
    await storage.delete([path]);
    return error('No se pudo registrar el archivo',503);
   }
  }
 ],
 'GET /api/media/:id/backup':[
  requireAuth(),async({user,params})=>{
   const [record]=await db.get<Media>(table(user!.userId),[params.id],{consistent:true});
   if(!record||record.owner!==user!.userId)return error('No encontrado',404);
   const [file]=await storage.read([record.path]);
   if(!file?.content)return error('Archivo privado no disponible',404);
   return json({name:record.name,type:record.type,size:record.size,base64:file.content});
  }
 ],
 'GET /api/media/:id':[
  requireAuth(),async({user,params})=>{
   const [record]=await db.get<Media>(table(user!.userId),[params.id],{consistent:true});
   if(!record||record.owner!==user!.userId)return error('No encontrado',404);
   const [signed]=await storage.url([record.path]);
   return signed?.url?json({url:signed.url,type:record.type,name:record.name}):error('No se pudo abrir el archivo',503);
  }
 ],
 'DELETE /api/media/:id':[
  requireAuth(),async({user,params})=>{
   const [record]=await db.get<Media>(table(user!.userId),[params.id],{consistent:true});
   if(!record||record.owner!==user!.userId)return error('No encontrado',404);
   const [deleted]=await storage.delete([record.path]);
   if(!deleted)return error('No se pudo borrar el archivo privado',503);
   const [removed]=await db.delete(table(user!.userId),[params.id]);
   return removed?json({deleted:true}):error('Archivo borrado, metadatos pendientes de limpieza',503);
  }
 ],
};
