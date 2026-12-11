import { db, json, error, notifications } from '@appdeploy/sdk';
import type { RouterRoutes } from '@appdeploy/sdk';
import { inquiryPushEnabled } from './notification-preferences';

type Published = {owner:string;data:{showInquiry:boolean};version:number};
type InquiryBody = {brand?:unknown;name?:unknown;email?:unknown;website?:unknown;type?:unknown;brief?:unknown;budget?:unknown;due?:unknown;hidden?:unknown;startedAt?:unknown};
const text=(x:unknown,max:number)=>typeof x==='string'&&x.trim().length<=max?x.trim():null;
const hash=async (value:string)=>{
 const bytes=new TextEncoder().encode(value);
 const dig=await crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(dig)].map(b=>b.toString(16).padStart(2,'0')).join('');
};
export const inquiryRoutes:RouterRoutes={
 'POST /api/inquiry/:slug':[
   async({params,body})=>{
     const slug=params.slug;
     if(!/^[0-9a-f-]{36}$/i.test(slug))return error('Not found',404);
     const [portfolio]=await db.get<Published>('ugc_public_portfolios',[slug],{consistent:true});
     if(!portfolio||(portfolio as Published & {status?:string}).status==='withdrawn'||!portfolio.data.showInquiry)return error('Not found',404);
     const b=body as InquiryBody;
     if(b?.hidden)return json({accepted:true});
     const brand=text(b?.brand,140),name=text(b?.name,120),email=text(b?.email,254),
       website=text(b?.website,500),kind=text(b?.type,100),brief=text(b?.brief,6000),
       budget=text(b?.budget,60),due=text(b?.due,30);
     if(!brand||!name||!email||!brief||!email.includes('@')||
       !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return error('Please complete required fields',400);
     if(website&&!/^https?:\/\//i.test(website))return error('Website must start with http:// or https://',400);
     if(typeof b.startedAt!=='number'||!Number.isFinite(b.startedAt)||
        Date.now()-b.startedAt<3500||Date.now()-b.startedAt>2*60*60*1000)return error('Refresh the form and try again',400);
     const owner=portfolio.owner;
     const table='ugc_'+owner.replace(/[^a-zA-Z0-9]/g,'');
     const key='inq_'+await hash(slug+'|'+email.toLowerCase()+'|'+brief.toLowerCase());
     const [exists]=await db.get(table,[key],{consistent:true});
     if(exists)return json({accepted:true});
     const day=new Date().toISOString().slice(0,10);
     const rateKey='r_'+await hash(slug+'|'+email.toLowerCase()+'|'+day);
     const [rate]=await db.get<{count:number}>('ugc_inquiry_rates',[rateKey],{consistent:true});
     if((rate?.count||0)>=3)return error('Submission limit reached for this email today',429);
     const values={
       'Marca':brand,'Nombre':name,'Correo':email,'Website':website||'','Tipo':kind||'Other',
       'Brief':brief,'Presupuesto':budget||'','Fecha de entrega':due||'',
       'Fecha de recepción':new Date().toISOString(),'Seguimiento':'','Estado':'Nueva','Notas':''
     };
     const inbox=db.tx.add(table,[{id:key,owner,module:'Inquiries',values,updatedAt:Date.now()}]);
     const notification=db.tx.add(table,[{id:'notification_'+key,owner,module:'Notificaciones',
       values:{Título:'New collaboration inquiry · '+brand,Categoría:'Inquiries',
        Fecha:new Date().toISOString(),Estado:'Nueva',Notas:'Revisa el inquiry en tu bandeja privada.'},
       updatedAt:Date.now()}]);
     const limit=rate
       ?db.tx.update('ugc_inquiry_rates',[{id:rateKey,record:{count:rate.count+1},if:{count:rate.count}}],{patch:true})
       :db.tx.add('ugc_inquiry_rates',[{id:rateKey,count:1}]);
     try{
       await db.transact([inbox,notification,limit]);
       try{if(await inquiryPushEnabled(owner))await notifications.send({userIds:[owner],notification:{title:'New collaboration inquiry',body:'A brand sent a new request to your Tech UGC portfolio.',url:'/'},data:{kind:'inquiry'},ttlSeconds:600})}
       catch(sendError){console.warn('Push delivery unavailable',String(sendError))}
       return json({accepted:true},201);
     }
     catch{
       const [check]=await db.get(table,[key],{consistent:true});
       if(check)return json({accepted:true});
       return error('The form could not be saved. Please retry later.',503);
     }
   }
 ]
};
