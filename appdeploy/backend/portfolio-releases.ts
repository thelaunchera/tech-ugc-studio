import { db, json, error, requireAuth } from '@appdeploy/sdk';
import type { RouterRoutes } from '@appdeploy/sdk';

type Config={ owner:string;slug?:string;revision:number };
type Release={owner:string;slug?:string;data:Record<string,unknown>;works:Array<Record<string,string>>;version:number;updatedAt:number;status?:'published'|'withdrawn'};
const configTable=(owner:string)=>'ugc_portfolio_'+owner.replace(/[^A-Za-z0-9]/g,'');
const historyTable='ugc_public_portfolio_history';
const releaseTable='ugc_public_portfolios';
async function owned(owner:string){
 const [cfg]=await db.get<Config>(configTable(owner),['config'],{consistent:true});
 if(!cfg||cfg.owner!==owner||!cfg.slug)return null;
 const [release]=await db.get<Release>(releaseTable,[cfg.slug],{consistent:true});
 return release&&release.owner===owner?{slug:cfg.slug,release}:null;
}
async function archive(slug:string,old:Release){
 const id=slug+'-'+old.version;
 const [exists]=await db.get<Release>(historyTable,[id],{consistent:true});
 if(exists)return exists.owner===old.owner&&exists.version===old.version;
 const [saved]=await db.tx.add(historyTable,[{id,slug,...old}]);
 if(saved)return true;
 const [recovered]=await db.get<Release>(historyTable,[id],{consistent:true});
 return !!recovered&&recovered.owner===old.owner&&recovered.version===old.version;
}
async function change(owner:string,desired:'published'|'withdrawn',target?:Release){
 const record=await owned(owner);
 if(!record)return error('No hay una publicación anterior',404);
 const {slug,release:old}=record;
 if(desired==='withdrawn'&&old.status==='withdrawn')return json({slug,version:old.version,status:'withdrawn'});
 if(target&&target.owner!==owner)return error('No autorizado',403);
 if(!await archive(slug,old))return error('No se pudo conservar la versión previa',503);
 const next:Release={
  owner,data:target?target.data:old.data,works:desired==='withdrawn'?old.works:(target?.works||old.works),
  status:desired,version:old.version+1,updatedAt:Date.now(),slug,
 };
 const [saved]=await db.tx.update(releaseTable,[{id:slug,record:next,if:{version:old.version}}]);
 return saved?json({slug,version:next.version,status:desired}):error('El portfolio cambió durante la operación. Recarga y vuelve a comprobar.',409);
}
export const releaseRoutes:RouterRoutes={
 'GET /api/portfolio/releases':[
  requireAuth(),
  async({user,query})=>{
   const owner=user!.userId,record=await owned(owner);
   if(!record)return json({current:null,versions:[]});
   const {slug,release}=record;
   const count=Math.min(20,Math.max(1,Number(query.limit)||12));
   const ids=Array.from({length:Math.min(count,Math.max(0,release.version-1))},
    (_,i)=>slug+'-'+(release.version-1-i));
   const previous=ids.length?await db.get<Release>(historyTable,ids,{consistent:true}):[];
   return json({
    current:{version:release.version,status:release.status||'published',date:release.updatedAt,samples:release.works.length},
    versions:previous.flatMap(item=>item&&item.owner===owner?[{
      version:item.version,status:item.status||'published',date:item.updatedAt,samples:item.works.length
    }]:[])
   });
  }
 ],
 'POST /api/portfolio/withdraw':[
  requireAuth(),
  async({user})=>change(user!.userId,'withdrawn')
 ],
 'POST /api/portfolio/restore':[
  requireAuth(),
  async({user,body})=>{
   const owner=user!.userId,version=(body as {version?:unknown})?.version;
   if(!Number.isSafeInteger(version)||Number(version)<1)return error('Número de versión inválido',400);
   const record=await owned(owner);
   if(!record)return error('No hay una publicación anterior',404);
   if(Number(version)>=record.release.version)return error('Debes elegir una versión anterior',400);
   const [previous]=await db.get<Release>(historyTable,[record.slug+'-'+version],{consistent:true});
   if(!previous||previous.owner!==owner)return error('No se encontró esa versión',404);
   if(previous.status==='withdrawn')return error('Esa versión estaba retirada; elige una versión publicada',400);
   return change(owner,'published',previous);
  }
 ]
};
