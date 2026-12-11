import { api } from '@appdeploy/client';

type SavedRecord = Record<string, string> & { id: string };
type Backup = { format: string; version: number; exportedAt: string; modules: Record<string, Record<string,string>[]> };
const el=(tag:string,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
function download(data:unknown,name:string){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function getRows(module:string):Promise<SavedRecord[]>{
  const res=await api.get('/api/records',{params:{module}});
  return Array.isArray(res.data.records)?res.data.records:[];
}
const shape=(value:unknown):value is Record<string,string>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([key,item])=>key.length>0&&typeof item==='string');
export function renderBackup(root:HTMLElement,modules:string[],afterImport:()=>Promise<void>){
  const section=el('section');section.className='tool-panel';
  section.append(el('h2','Backup & Recovery'),el('p','Exporta una copia de tus registros privados. El respaldo JSON contiene datos sensibles. El archivo no se envía a GitHub ni a Drive automáticamente.'));
  const status=el('p','');status.setAttribute('role','status');
  const exportButton=el('button','Exportar registros JSON');exportButton.className='primary';
  exportButton.onclick=async()=>{
    exportButton.disabled=true;
    try{
      const collections:Record<string,Record<string,string>[]>={};
      let total=0;
      for(const module of modules){
        const records=await getRows(module);
        collections[module]=records.map(({id,...data})=>data);
        total+=records.length;
        status.textContent='Preparando '+module+' · '+total+' registros…';
      }
      const payload:Backup={format:'tech-ugc-appdeploy-backup',version:1,exportedAt:new Date().toISOString(),modules:collections};
      download(payload,'tech-ugc-appdeploy-'+new Date().toISOString().slice(0,10)+'.json');
      status.textContent='Respaldo preparado con '+total+' registros. Comprueba la descarga en Archivos.';
    }catch(e){status.textContent='No se pudo exportar: '+String(e)}finally{exportButton.disabled=false}
  };
  const file=el('input') as HTMLInputElement;file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Seleccionar respaldo JSON');
  const importButton=el('button','Restaurar registros sin sobrescribir');
  importButton.onclick=async()=>{
    if(!file.files?.[0]){status.textContent='Selecciona el archivo de respaldo.';return}
    let payload:Backup;
    try{
      payload=JSON.parse(await file.files[0].text()) as Backup;
      if(!payload||payload.format!=='tech-ugc-appdeploy-backup'||payload.version!==1||!payload.modules||typeof payload.modules!=='object'||Array.isArray(payload.modules))throw Error('Formato incompatible');
      for(const [module,rows] of Object.entries(payload.modules)){
        if(!modules.includes(module)||!Array.isArray(rows)||!rows.every(shape))throw Error('Hay colecciones o filas inválidas en '+module);
      }
    }catch(e){status.textContent='No se puede restaurar: '+String(e);return}
    const count=Object.values(payload.modules).reduce((n,rows)=>n+rows.length,0);
    if(!confirm('¿Importar hasta '+count+' registros? Los duplicados exactos se omitirán y no se sobrescribirán los existentes. No se importan archivos multimedia.'))return;
    importButton.disabled=true;let added=0,duplicates=0,failed=0;
    for(const [module,rows] of Object.entries(payload.modules)){
      for(const row of rows){
        try{await api.post('/api/records',{module,values:row});added++}
        catch(e){const error=String(e);if(/409|existe|duplicate|conflict/i.test(error))duplicates++;else failed++}
        status.textContent='Importados '+added+' · Duplicados '+duplicates+' · Errores '+failed;
      }
    }
    importButton.disabled=false;
    status.textContent='Restauración: '+added+' nuevos, '+duplicates+' omitidos, '+failed+' fallidos. Los registros actuales se conservaron.';
    await afterImport();
  };
  const note=el('p','Para recuperar datos del Studio anterior en GitHub, primero expórtalos allí a JSON. El navegador no puede leer automáticamente datos guardados en otro dominio. Multimedia y borradores del portfolio se migran por separado.');
  note.className='muted';
  section.append(exportButton,file,importButton,status,note);root.append(section);
}
