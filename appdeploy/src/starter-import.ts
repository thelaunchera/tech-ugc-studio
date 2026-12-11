import starter from './starter-data';

const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
const signature=(record:Record<string,string>)=>JSON.stringify(
 Object.entries(record).filter(([k,v])=>k!=='id'&&v!==''&&v!==null&&v!==undefined)
 .map(([k,v])=>[k,String(v).trim()]).filter(([,v])=>v!=='').sort(([a],[b])=>a.localeCompare(b))
);
export function renderStarterImport(root:HTMLElement,api:{
  get:(url:string,opts?:unknown)=>Promise<{data:any}>;
  post:(url:string,body:unknown)=>Promise<unknown>;
},onDone:()=>Promise<void>){
 const section=el('section');section.className='tool-panel';
 section.append(el('h2','Contenido inicial de GitHub'),
  el('p','Transfiere los calendarios, guiones, ideas, prospectos y referencias de ejemplo existentes en GitHub. No son campañas activas ni colaboraciones verificadas.'),
  el('p','La importación conserva todo lo que ya tienes y omite duplicados exactos.'));
 const status=el('p');status.setAttribute('role','status');
 const button=el('button','Importar contenido inicial sin duplicados');button.className='primary';
 button.onclick=async()=>{
  const total=Object.values(starter).reduce((count,rows)=>count+rows.length,0);
  if(!confirm('Importar '+total+' registros públicos de ejemplo de GitHub, sin eliminar registros existentes?'))return;
  button.disabled=true;let added=0,skipped=0,failed=0;
  for(const [module,rows] of Object.entries(starter)){
   try{
    const response=await api.get('/api/records',{params:{module}});
    const seen=new Set(((response.data.records||[]) as Array<Record<string,string>>).map(signature));
    for(const row of rows as Array<Record<string,string>>){
     const sig=signature(row);
     if(seen.has(sig)){skipped++;continue}
     try{await api.post('/api/records',{module,values:row});seen.add(sig);added++}
     catch(e){if(/409|already|existe|duplicate|conflict/i.test(String(e))){skipped++;seen.add(sig)}else failed++}
     status.textContent='Importados '+added+' · Omitidos '+skipped+' · Errores '+failed;
    }
   }catch(e){status.textContent='No se pudo leer '+module+': '+String(e);failed+=(rows as unknown[]).length}
  }
  status.textContent='Finalizado: '+added+' nuevos, '+skipped+' duplicados, '+failed+' errores. Ningún registro existente fue eliminado.';
  button.disabled=false;await onDone();
 };
 section.append(button,status);root.append(section);
}
