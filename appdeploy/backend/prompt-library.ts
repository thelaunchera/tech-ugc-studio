import {db,json,requireAuth} from '@appdeploy/sdk';
import type {RouterRoutes} from '@appdeploy/sdk';
import {plannedPrompts} from './prompt-catalog';
type Item={owner:string;module:string;values:Record<string,string>};
const table=(owner:string)=>'ugc_'+owner.replace(/[^A-Za-z0-9]/g,'');
export const promptLibraryRoutes:RouterRoutes={
 'POST /api/prompts/initialize':[
  requireAuth(),async({user})=>{
   const owner=user!.userId,id='ugc_prompt_library_'+owner.replace(/[^A-Za-z0-9]/g,'');
   const [mark]=await db.get<{owner:string;status:string;at:number}>('ugc_prompt_setup',[id],{consistent:true});
   if(mark?.owner===owner&&mark.status==='complete')return json({status:'already_initialized',added:0,total:plannedPrompts.length});
   const at=Date.now();
   if(!mark){
    const [ok]=await db.tx.add('ugc_prompt_setup',[{id,owner,status:'running',at}]);
    if(!ok)return json({status:'in_progress',added:0,total:plannedPrompts.length});
   }else{
    if(mark.owner!==owner)return json({status:'in_progress',added:0});
    if(mark.status==='running'&&at-mark.at<60000)return json({status:'in_progress',added:0});
    const [ok]=await db.tx.update('ugc_prompt_setup',[{id,record:{status:'running',at},if:{at:mark.at}}],{patch:true});
    if(!ok)return json({status:'in_progress',added:0});
   }
   const exists=new Set<string>();let cursor:string|undefined;
   do{
    const page=await db.list<Item>(table(owner),{limit:100,nextToken:cursor});
    for(const record of page.items)if(record.owner===owner&&record.module==='Prompts')
      exists.add((record.values.Título||'').trim().toLocaleLowerCase());
    cursor=page.nextToken;
   }while(cursor);
   const pending=plannedPrompts.filter(p=>!exists.has(p.Título.trim().toLocaleLowerCase()));
   let added=0;
   for(let i=0;i<pending.length;i+=12){
    const records=pending.slice(i,i+12).map(values=>({owner,module:'Prompts',values,updatedAt:Date.now()}));
    const saved=await db.add(table(owner),records);
    added+=saved.filter(Boolean).length;
    if(saved.some(id=>!id))return json({status:'partial',added,total:plannedPrompts.length});
   }
   const complete={owner,status:'complete',at:Date.now(),version:1};
   if(mark)await db.tx.update('ugc_prompt_setup',[{id,record:complete}]);
   else await db.tx.update('ugc_prompt_setup',[{id,record:complete}]);
   return json({status:'initialized',added,total:plannedPrompts.length});
  }
 ]
};