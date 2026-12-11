import { db, json, requireAuth } from '@appdeploy/sdk';
import type { RouterRoutes } from '@appdeploy/sdk';
import { editorialStarter } from './editorial-starter';
type Item={owner:string;module:string;values:Record<string,string>};
const recordsTable=(owner:string)=>'ugc_'+owner.replace(/[^A-Za-z0-9]/g,'');
const normalized=(data:Record<string,string>)=>JSON.stringify(
 Object.entries(data).filter(([k,v])=>k!=='id'&&String(v).trim()!=='')
 .map(([k,v])=>[k,String(v).trim()]).sort(([a],[b])=>a.localeCompare(b)));
export const starterRoutes:RouterRoutes={
 'POST /api/starter/initialize':[
  requireAuth(),
  async({user})=>{
   const owner=user!.userId;
   const marker='ugc_editorial_seed_'+owner.replace(/[^A-Za-z0-9]/g,'');
   const [previous]=await db.get<{owner:string;status:string}>('ugc_editorial_setup',[marker],{consistent:true});
   if(previous?.owner===owner&&previous.status==='complete')return json({status:'already_initialized',added:0});
   // Claim one account initialization at a time. A stale claim can be resumed safely.
   const now=Date.now();
   if(!previous){
     const [claim]=await db.tx.add('ugc_editorial_setup',[{
       id:marker,owner,status:'running',claimedAt:now,seedVersion:1
     }]);
     if(!claim)return json({status:'in_progress',added:0});
   }else{
     if(previous.owner!==owner)return json({status:'in_progress',added:0});
     const age=now-Number((previous as {claimedAt?:number}).claimedAt||0);
     if(previous.status==='running'&&age>=0&&age<45000)return json({status:'in_progress',added:0});
     const [claim]=await db.tx.update('ugc_editorial_setup',[{
       id:marker,record:{status:'running',claimedAt:now},if:{claimedAt:(previous as {claimedAt?:number}).claimedAt}
     }],{patch:true});
     if(!claim)return json({status:'in_progress',added:0});
   }
   const existing=new Set<string>();let nextToken:string|undefined;
   do{
    const page=await db.list<Item>(recordsTable(owner),{limit:100,nextToken});
    for(const item of page.items)if(item.owner===owner)existing.add(item.module+'|'+normalized(item.values));
    nextToken=page.nextToken;
   }while(nextToken);
   const pending:Array<{owner:string;module:string;values:Record<string,string>;updatedAt:number}>=[];
   for(const [module,rows] of Object.entries(editorialStarter)){
    for(const row of rows){
      const signature=module+'|'+normalized(row);
      if(!existing.has(signature)){
       pending.push({owner,module,values:row,updatedAt:Date.now()});
       existing.add(signature);
      }
    }
   }
   let added=0;
   // Bounded writes; if a call fails, next request re-reconciles the rows already saved.
   for(let i=0;i<pending.length;i+=20){
     const results=await db.add(recordsTable(owner),pending.slice(i,i+20));
     added+=results.filter(Boolean).length;
     if(results.some(id=>!id))return json({status:'partial',added,remaining:pending.length-added});
   }
   if(previous){
     await db.tx.update('ugc_editorial_setup',[{id:marker,record:{owner,status:'complete',seedVersion:1,updatedAt:Date.now()}}]);
   }else{
     await db.tx.add('ugc_editorial_setup',[{id:marker,owner,status:'complete',seedVersion:1,updatedAt:Date.now()}]);
   }
   return json({status:'initialized',added,total:Object.values(editorialStarter).reduce((sum,rows)=>sum+rows.length,0)});
  }
 ]
};
