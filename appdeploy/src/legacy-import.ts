import { api } from '@appdeploy/client';

type Legacy={format:string;version:number;records:Record<string,string>;media:Array<{id:string;name?:string;type:string;data:string}>};
const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
const plain=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const sig=(r:Record<string,string>)=>JSON.stringify(Object.entries(r).filter(([k,v])=>k!=='id'&&v!=='').sort(([a],[b])=>a.localeCompare(b)));
const allowed=new Set(['image/png','image/jpeg','image/webp','image/heic','image/heif','video/mp4','video/quicktime']);
const normalize=(row:Record<string,unknown>)=>Object.fromEntries(Object.entries(row)
 .filter(([k,v])=>k!=='id'&&k!=='__proto__'&&k!=='constructor'&&(typeof v==='string'||typeof v==='number'||typeof v==='boolean'))
 .map(([k,v])=>[k,String(v)])) as Record<string,string>;

export function renderLegacyImport(root:HTMLElement,onDone:()=>Promise<void>){
 const section=el('section');section.className='tool-panel';
 section.append(el('h2','Recuperar Studio original (GitHub)'),
  el('p','Importa el respaldo JSON exportado del Studio original. Recupera registros privados, textos del portfolio y fotos/videos compatibles sin borrar los que ya existen en AppDeploy. No publicará proyectos automáticamente.'));
 const picker=el('input') as HTMLInputElement;picker.type='file';picker.accept='.json,application/json';
 picker.setAttribute('aria-label','Respaldo Tech UGC original');
 const button=el('button','Importar respaldo original');button.className='primary';
 const status=el('p');status.setAttribute('role','status');
 const details=el('p','Para conseguirlo desde el iPhone, abre el Studio anterior en el mismo navegador donde editabas y usa Ajustes → Backup & Recovery → Exportar respaldo. Después selecciona ese JSON aquí. El nuevo dominio no puede leer el localStorage antiguo directamente.');
 details.className='muted';
 button.onclick=async()=>{
  const file=picker.files?.[0];if(!file){status.textContent='Selecciona un archivo JSON primero.';return}
  if(file.size>60*1024*1024&&!confirm('Este respaldo ocupa '+(file.size/1024/1024).toFixed(1)+' MB y puede agotar la memoria del iPhone. ¿Continuar?'))return;
  let original:Legacy;let collections:Record<string,Record<string,string>[]>={};let draft:Record<string,unknown>|null=null;
  try{
   original=JSON.parse(await file.text()) as Legacy;
   if(original.format!=='tech-ugc-backup'||original.version!==1||!plain(original.records)||!Array.isArray(original.media))throw Error('No es un respaldo original compatible');
   const raw=original.records['ugc-studio-v1'];
   if(raw){
    const parsed=JSON.parse(raw);
    if(!plain(parsed))throw Error('Colecciones inválidas');
    for(const [module,rows] of Object.entries(parsed)){
     if(!/^[\p{L}A-Za-z0-9_ -]{1,80}$/u.test(module)||!Array.isArray(rows)||!rows.every(plain))throw Error('Colección o fila inválida: '+module);
     collections[module]=rows.map(r=>normalize(r));
    }
   }
   const draftRaw=original.records['ugc-portfolio-draft-v1'];
   if(draftRaw){
    draft=JSON.parse(draftRaw);
    if(!plain(draft)||!Array.isArray(draft.items)||!draft.items.every(plain))throw Error('Borrador inválido');
    collections.Portfolio=[...(collections.Portfolio||[]),...(draft.items as Record<string,unknown>[]).map(item=>({
      Título:String(item.title||''),Tipo:'UGC',Enlace:'',Estado:'Borrador',
      Descripción:String(item.description||''),Imagen:String(item.photo||''),Video:String(item.video||''),
      Aprobado:'No',Orden:'', 'Derechos de uso':''
    })).filter(item=>item.Título||item.Descripción)];
   }
   for(const media of original.media){
    if(!plain(media)||typeof media.type!=='string'||typeof media.data!=='string'||
     !allowed.has(media.type)||!media.data.startsWith('data:'+media.type+';base64,'))throw Error('Medio inválido');
   }
  }catch(e){status.textContent='No se pudo abrir el respaldo: '+String(e);return}
  const count=Object.values(collections).reduce((n,rows)=>n+rows.length,0);
  if(!confirm('¿Importar '+count+' registros y hasta '+original.media.length+' medios originales? No se borrará ningún dato existente. Las muestras del portfolio quedarán sin aprobar.'))return;
  button.disabled=true;let added=0,skipped=0,failed=0,mediaAdded=0;
  try{
   for(const [module,rows] of Object.entries(collections)){
    let prior:Record<string,string>[]=[];
    try{const response=await api.get('/api/records',{params:{module}});prior=response.data.records||[]}
    catch{failed+=rows.length;continue}
    const seen=new Set(prior.map(sig));
    for(const row of rows){
     if(!Object.keys(row).length||seen.has(sig(row))){skipped++;continue}
     try{await api.post('/api/records',{module,values:row});added++;seen.add(sig(row))}
     catch(e){if(/409|duplicate|existe|conflict/i.test(String(e)))skipped++;else failed++}
     status.textContent='Registros '+added+' · Repetidos '+skipped+' · Errores '+failed;
    }
   }
   if(draft){
    try{
     const current=await api.get('/api/portfolio/config');
     if(current.data.revision===0){
      const base=current.data.profile as Record<string,string|boolean>;
      const merged={...base};
      for(const key of Object.keys(base))if(typeof draft[key]===typeof base[key])merged[key]=draft[key] as string|boolean;
      await api.put('/api/portfolio/config',{profile:merged,revision:0});
     }else{status.textContent='Perfil de AppDeploy ya editado: se preservó sin sobrescribir.'}
    }catch{failed++}
   }
   for(const media of original.media){
    const base64=media.data.split(',')[1]||'';
    const size=Math.floor(base64.length*3/4)-(base64.endsWith('==')?2:base64.endsWith('=')?1:0);
    if(size>4*1024*1024){failed++;continue}
    try{const r=await api.post('/api/media',{name:media.name||media.id||'original',type:media.type,size,base64});
     if(!r.data.alreadyExists)mediaAdded++;
    }catch{failed++}
    status.textContent='Archivos importados '+mediaAdded+' · Errores '+failed;
   }
   status.textContent='Importación: '+added+' registros nuevos, '+skipped+' repetidos, '+mediaAdded+' archivos nuevos, '+failed+' errores (incluidos medios grandes incompatibles). No se publicó nada.';
   await onDone();
  }finally{button.disabled=false}
 };
 section.append(picker,button,status,details);root.append(section);
}
