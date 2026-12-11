import { api } from '@appdeploy/client';

type SavedRecord=Record<string,string>&{id:string};
type MediaBackup={name:string;type:string;size:number;base64:string};
type Backup={
 format:'tech-ugc-appdeploy-backup';version:2;exportedAt:string;
 modules:Record<string,Record<string,string>[]>;
 portfolio?:Record<string,unknown>;
 media?:MediaBackup[];
};
const el=(tag:string,text='')=>{const node=document.createElement(tag);node.textContent=text;return node;};
const shape=(value:unknown):value is Record<string,string>=>!!value&&typeof value==='object'&&
 !Array.isArray(value)&&Object.entries(value).every(([key,item])=>key.length>0&&typeof item==='string');
function download(payload:unknown){
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;
 link.download='tech-ugc-complete-backup-'+new Date().toISOString().slice(0,10)+'.json';
 link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function allMedia(){
 let cursor:string|null=null;
 const found:Array<{id:string;size:number}>=[];
 do{
  const response=await api.get('/api/media',{params:cursor?{cursor}:{}});
  found.push(...response.data.records);
  cursor=response.data.nextToken||null;
 }while(cursor);
 return found;
}
async function allRecords(module:string):Promise<SavedRecord[]>{
 const response=await api.get('/api/records',{params:{module}});
 return Array.isArray(response.data.records)?response.data.records:[];
}
export function renderBackup(root:HTMLElement,modules:string[],afterImport:()=>Promise<void>){
 const section=el('section');section.className='tool-panel';
 section.append(el('h2','Copias de seguridad (opcional)'),
   el('p','No necesitas subir ningún archivo para usar el Studio. Esta sección es opcional y sirve para guardar o restaurar una copia de tus datos privados de AppDeploy. No se sube automáticamente a GitHub ni a Drive.'));
 const include=el('input') as HTMLInputElement;include.type='checkbox';include.checked=true;
 const label=el('label','Incluir fotos y videos privados en el respaldo');label.prepend(include);
 const status=el('p');status.setAttribute('role','status');
 const exportButton=el('button','Exportar respaldo completo');exportButton.className='primary';
 exportButton.onclick=async()=>{
  exportButton.disabled=true;
  try{
   const collections:Record<string,Record<string,string>[]>={};
   let total=0;
   for(const module of modules){
    const rows=await allRecords(module);
    collections[module]=rows.map(({id,...data})=>data);
    total+=rows.length;status.textContent='Preparando '+module+' · '+total+' registros…';
   }
   const config=await api.get('/api/portfolio/config');
   const payload:Backup={format:'tech-ugc-appdeploy-backup',version:2,
     exportedAt:new Date().toISOString(),modules:collections,portfolio:config.data};
   if(include.checked){
    const records=await allMedia();
    const estimate=records.reduce((sum,file)=>sum+file.size,0);
    if(estimate>40*1024*1024&&!confirm('Los medios suman '+(estimate/1024/1024).toFixed(1)+' MB. Un JSON completo puede ocupar más espacio y memoria en iPhone. ¿Continuar?')){
      status.textContent='Respaldo multimedia cancelado. Desmarca la casilla si quieres descargar solo registros.';
      return;
    }
    payload.media=[];
    for(const record of records){
      const file=await api.get('/api/media/'+encodeURIComponent(record.id)+'/backup');
      payload.media.push(file.data as MediaBackup);
      status.textContent='Archivos preparados: '+payload.media.length+' de '+records.length;
    }
   }
   download(payload);
   status.textContent='Archivo de respaldo preparado: '+total+' registros y '+(payload.media?.length||0)+' medios. Comprueba la descarga en Archivos.';
  }catch(error){status.textContent='Error de exportación: '+String(error)}
  finally{exportButton.disabled=false}
 };
 const picker=el('input') as HTMLInputElement;picker.type='file';
 picker.accept='.json,application/json';picker.setAttribute('aria-label','Seleccionar respaldo JSON');
 const restoreButton=el('button','Restaurar sin sobrescribir');
 restoreButton.onclick=async()=>{
  if(!picker.files?.[0]){status.textContent='Selecciona un archivo JSON.';return}
  let payload:Backup;
  try{
    payload=JSON.parse(await picker.files[0].text()) as Backup;
    if(!payload||payload.format!=='tech-ugc-appdeploy-backup'||![1,2].includes(payload.version)||
      !payload.modules||typeof payload.modules!=='object'||Array.isArray(payload.modules))throw Error('Archivo incompatible');
    for(const [module,rows] of Object.entries(payload.modules)){
      if(!modules.includes(module)||!Array.isArray(rows)||!rows.every(shape))throw Error('Colección inválida: '+module);
    }
    if(payload.media&&(!Array.isArray(payload.media)||!payload.media.every(m=>
       m&&typeof m.name==='string'&&typeof m.type==='string'&&typeof m.size==='number'&&typeof m.base64==='string')))throw Error('Medios inválidos');
  }catch(error){status.textContent='No se puede restaurar: '+String(error);return}
  const count=Object.values(payload.modules).reduce((n,rows)=>n+rows.length,0);
  if(!confirm('¿Restaurar '+count+' registros y '+(payload.media?.length||0)+' archivos? No se borrarán registros ni medios existentes.'))return;
  restoreButton.disabled=true;let added=0,duplicates=0,failed=0,mediaAdded=0,mediaSkipped=0;
  try{
   for(const [module,rows] of Object.entries(payload.modules)){
    for(const row of rows){
      try{await api.post('/api/records',{module,values:row});added++}
      catch(error){if(/409|duplicate|existe|conflict/i.test(String(error)))duplicates++;else failed++}
      status.textContent='Registros nuevos '+added+' · Duplicados '+duplicates+' · Errores '+failed;
    }
   }
   if(payload.portfolio&&typeof payload.portfolio==='object'){
    try{
      const current=await api.get('/api/portfolio/config');
      const saved=payload.portfolio as {profile?:Record<string,unknown>};
      if(current.data.revision===0&&!current.data.profile?.name&&saved.profile){
        await api.put('/api/portfolio/config',{profile:saved.profile,revision:0});
      }else status.textContent='Se conservó el portfolio existente; no se sobrescribió su borrador.';
    }catch(error){failed++;status.textContent='No se pudo restaurar el perfil: '+String(error)}
   }
   for(const media of payload.media||[]){
    try{const response=await api.post('/api/media',media);
      if(response.data.alreadyExists)mediaSkipped++;else mediaAdded++;
    }catch{failed++}
    status.textContent='Medios restaurados '+mediaAdded+' · Duplicados '+mediaSkipped+' · Errores '+failed;
   }
  }finally{
    restoreButton.disabled=false;
    status.textContent='Restauración completada: '+added+' registros nuevos, '+duplicates+' duplicados, '+mediaAdded+' medios nuevos, '+mediaSkipped+' medios repetidos y '+failed+' errores. Comprueba los datos importados.';
    await afterImport();
  }
 };
 section.append(label,exportButton,picker,restoreButton,status,
  el('p','El respaldo conserva los datos y los medios guardados en esta aplicación. Los archivos originales de Drive, los permisos push del dispositivo y publicaciones históricas no están incluidos.'));
 root.append(section);
}
