import { api } from '@appdeploy/client';

type Row = Record<string,string>;
const normalize=(value:string='')=>value.trim().toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const safe=(value:string|undefined)=>value||'';
async function rows(module:string):Promise<Row[]>{
 const response=await api.get('/api/records',{params:{module}});
 return response.data.records||[];
}
async function transfer(from:string,record:Row,to:string,values:Row,match:(row:Row)=>boolean,move:(module:string)=>Promise<void>):Promise<void>{
 const existing=await rows(to);
 if(existing.some(match)){
  alert('Ya existe un registro relacionado en '+to+'. Revisa el existente antes de crear otro.');
  await move(to);return;
 }
 if(!confirm('Crear en '+to+' sin borrar ni modificar el registro original de '+from+'?'))return;
 await api.post('/api/records',{module:to,values});
 await move(to);
}
const button=(label:string,click:()=>Promise<void>)=>{
 const b=document.createElement('button');b.type='button';b.textContent=label;
 b.onclick=async()=>{b.disabled=true;try{await click()}catch(error){alert('No se pudo transferir: '+String(error))}finally{b.disabled=false}};
 return b;
};
export function addWorkflowActions(card:HTMLElement,module:string,record:Row,move:(module:string)=>Promise<void>):void{
 if(module==='Ideas'){
  card.append(button('Añadir a Producción',async()=>{
   const values={
    Título:safe(record.Título),Hook:safe(record.Hook),Guion:safe(record.Guion),
    Escenas:safe(record.Escenas),Caption:safe(record.Caption),Tipo:safe(record.Pilar),
    Recurso:'',Estado:'Idea'
   };
   if(!values.Título.trim()){alert('La idea necesita título');return}
   await transfer(module,record,'Producción',values,
    row=>normalize(row.Título)===normalize(values.Título)&&normalize(row.Guion)===normalize(values.Guion),move);
  }));
  card.append(button('Añadir al Calendario',async()=>{
   const date=safe(record.Fecha);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){alert('Añade una fecha YYYY-MM-DD a la idea.');return}
   const values={
    Fecha:date,'Hora ET':safe(record['Hora ET']),Tema:safe(record.Título),
    Plataforma:safe(record.Plataforma),Hook:safe(record.Hook),Guion:safe(record.Guion),
    Caption:safe(record.Caption),Estado:'Idea'
   };
   await transfer(module,record,'Calendario',values,
    row=>row.Fecha===values.Fecha&&normalize(row.Tema)===normalize(values.Tema)&&normalize(row.Plataforma)===normalize(values.Plataforma),move);
  }));
 }
 if(module==='Oportunidades'){
  card.append(button('Crear contacto CRM',async()=>{
   const brand=safe(record.Empresa).trim();if(!brand){alert('Falta empresa.');return}
   const values={
    Marca:brand,Website:safe(record.Enlace),Correo:'','Nombre de contacto':'',
    'Contacto público':'',Idea:safe(record.Requisitos),Pitch:'',
    'Fecha de contacto':'',Seguimiento:'',Respuesta:'',Presupuesto:'',
    'Referencia de oportunidad':safe(record.Enlace),'Remuneración original':safe(record.Remuneración),
    'Derechos de uso':safe(record['Derechos de uso']),Estado:'Prospecto'
   };
   await transfer(module,record,'CRM',values,row=>normalize(row.Marca)===normalize(brand),move);
  }));
 }
 if(module==='CRM'){
  card.append(button('Crear campaña',async()=>{
   const brand=safe(record.Marca).trim();
   if(!brand){alert('El contacto necesita una marca.');return}
   const title=prompt('Título para la campaña (no se considera confirmada):',brand+' — propuesta');
   if(!title?.trim())return;
   const values={
    Título:title.trim(),Marca:brand,Plataforma:'',Brief:safe(record.Idea),
    Entregables:'','Fecha de entrega':'','Fecha de seguimiento':safe(record.Seguimiento),
    'Presupuesto USD':'','Derechos de uso':safe(record['Derechos de uso']),
    Revisiones:'','Enlace de entrega':'','Estado de pago':'Sin acordar',
    Estado:'Propuesta',Notas:'Origen CRM. Presupuesto orientativo: '+safe(record.Presupuesto)
   };
   await transfer(module,record,'Campañas',values,
    row=>normalize(row.Marca)===normalize(brand)&&normalize(row.Título)===normalize(values.Título),move);
  }));
 }
 if(module==='Campañas'){
  card.append(button('Añadir entregable',async()=>{
   const title=prompt('Nombre del entregable:',safe(record.Título)+' — vídeo 1');
   if(!title?.trim())return;
   const values={
    Título:title.trim(),Campaña:safe(record.Título),Marca:safe(record.Marca),
    Formato:'',Plataforma:safe(record.Plataforma),Versión:'1',
    'Fecha de entrega':safe(record['Fecha de entrega']),'Enlace de revisión':'',
    Feedback:'','Revisiones realizadas':'','Enlace final':'',
    'Fecha de aprobación':'','Fecha de envío':'',Estado:'Pendiente',Notas:''
   };
   await transfer(module,record,'Entregas',values,
    row=>normalize(row.Título)===normalize(values.Título)&&normalize(row.Campaña)===normalize(values.Campaña)&&normalize(row.Marca)===normalize(values.Marca),move);
  }));
 }
}
