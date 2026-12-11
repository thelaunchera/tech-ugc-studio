import { api } from '@appdeploy/client';
type Row=Record<string,string>&{id:string};
type Media={id:string;name:string;type:string;size:number};
const el=(tag:string,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
async function allMedia():Promise<Media[]>{
  const result:Media[]=[];let cursor:string|null=null;
  do{const r=await api.get('/api/media',{params:cursor?{cursor}:{}});result.push(...r.data.records);cursor=r.data.nextToken||null;}while(cursor);
  return result;
}
export function renderPortfolioMedia(root:HTMLElement,records:Row[],onRefresh:()=>Promise<void>,onEdit?:(row:Row)=>void){
 const section=el('section');section.className='tool-panel';section.append(el('h2','Galería de proyectos y medios'));
 section.append(el('p','Organiza las muestras y elige las fotografías o videos privados ya guardados en Archivos. El contenido solo se hace público al aprobar la muestra y publicar una versión.'));
 const help=el('p','Para vincular una foto o video a un proyecto, primero abre Editar en la muestra de abajo, luego selecciona aquí el archivo y guarda el registro.');
 const status=el('p');status.setAttribute('role','status');
 const gallery=el('div');gallery.className='media-gallery';
 const ordered=[...records].sort((a,b)=>(Number(a.Orden)||0)-(Number(b.Orden)||0));
 const approvedCount=ordered.filter(r=>r.Aprobado==='Sí').length;
 section.append(el('p','Muestras: '+ordered.length+' · Aprobadas: '+approvedCount+' · Pendientes: '+(ordered.length-approvedCount)));
 for(let i=0;i<ordered.length;i++){
   const record=ordered[i],tile=el('article');tile.className='media-tile portfolio-project-tile';
   const visual=el('div');visual.className='portfolio-cover-preview';
   const fallback=el('span',record['Video externo']||record.VideoId||record.Video?'🎬 Video pendiente de vista previa':'Añade una foto o video');
   visual.append(fallback);
   const showImage=(source:string)=>{
     const img=el('img') as HTMLImageElement;img.loading='lazy';img.alt='Vista previa de '+(record.Título||'proyecto');
     img.onload=()=>visual.replaceChildren(img);
     img.onerror=()=>{img.remove();fallback.textContent='No se pudo cargar la imagen privada'};
     img.src=source;
   };
   if(record.MediaId){
     void api.get('/api/media/'+encodeURIComponent(record.MediaId)).then(res=>{
       const media=res.data?.url;
       if(typeof media==='string'&&media.startsWith('https://')&&tile.isConnected)showImage(media);
     }).catch(()=>{fallback.textContent='Vista previa privada no disponible'});
   }else if(record.Imagen&&/^https:\/\//.test(record.Imagen))showImage(record.Imagen);
   tile.append(visual,el('h3',record.Título||'Sin título'),el('p',record.Descripción||''),
     el('p',record.Aprobado==='Sí'?'✓ Muestra aprobada':'○ Borrador privado'),el('p','Posición: '+(record.Orden||String(i+1))));
   const forward=el('button','↓ Bajar'),back=el('button','↑ Subir');
   back.disabled=i===0;forward.disabled=i===ordered.length-1;
   const exchange=async(direction:number)=>{
    const other=ordered[i+direction];if(!other)return;
    const first={...record},second={...other};
    const positionA=record.Orden||String(i+1),positionB=other.Orden||String(i+direction+1);
    if(!confirm('¿Cambiar el orden de estas dos muestras? Se conservarán sus aprobaciones y contenidos.'))return;
    back.disabled=forward.disabled=true;
    try{
      first.Orden=positionB;second.Orden=positionA;
      await api.put('/api/records/'+encodeURIComponent(first.id),{module:'Portfolio',
        values:Object.fromEntries(Object.entries(first).filter(([key])=>key!=='id'))});
      await api.put('/api/records/'+encodeURIComponent(second.id),{module:'Portfolio',
        values:Object.fromEntries(Object.entries(second).filter(([key])=>key!=='id'))});
      await onRefresh();
    }catch(e){status.textContent='No se pudo cambiar el orden: '+String(e)}
  };
   back.onclick=()=>void exchange(-1);forward.onclick=()=>void exchange(1);
   const edit=el('button','Editar proyecto');edit.type='button';
   edit.onclick=()=>{onEdit?.(record);};
   const approval=el('button',record.Aprobado==='Sí'?'Retirar aprobación':'Aprobar muestra');approval.type='button';
   approval.className=record.Aprobado==='Sí'?'danger-button':'portfolio-approve';
   approval.onclick=async()=>{
     const approved=record.Aprobado==='Sí';
     const hasVisual=!!(record.MediaId||record.VideoId||record.Imagen||record.Video||record['Video externo']);
     if(!approved&&!hasVisual){status.textContent='Para aprobar una muestra primero vincula una foto o video real y revisa la descripción.';onEdit?.(record);return}
     if(!approved&&!record.Descripción?.trim()){status.textContent='Añade una descripción antes de aprobar una muestra.';onEdit?.(record);return}
     if(!confirm(approved?'¿Retirar aprobación de esta muestra? No afectará una versión pública ya publicada.':'¿Confirmas que revisaste esta muestra y tienes permiso para publicarla? La aprobación aún no publica el portfolio.'))return;
     approval.disabled=true;
     try{
       const values=Object.fromEntries(Object.entries(record).filter(([key])=>key!=='id'));
       values.Aprobado=approved?'No':'Sí';
       await api.put('/api/records/'+encodeURIComponent(record.id),{module:'Portfolio',values});
       await onRefresh();
     }catch(e){status.textContent='No se pudo cambiar la aprobación: '+String(e);approval.disabled=false}
   };
   tile.append(edit,approval,back,forward);gallery.append(tile);
 }
 const picker=el('div');picker.className='media-chooser';
 const select=el('select') as HTMLSelectElement;select.setAttribute('aria-label','Seleccionar medio privado');
 select.append(new Option('Cargando archivos…',''));
 const image=el('button','Usar como foto');const video=el('button','Usar como video');
 image.disabled=video.disabled=true;
 const attach=(field:string)=>{
   const form=document.getElementById('edit-form') as HTMLFormElement|null;
   const target=form?.elements.namedItem(field) as HTMLInputElement|null;
   if(!form||!target||!select.value){status.textContent='Primero pulsa Editar en una muestra y selecciona un archivo.';return}
   target.value=select.value;
   status.textContent='Archivo seleccionado para '+field+'. Pulsa Guardar en la muestra para conservar el cambio.';
   form.scrollIntoView({behavior:'smooth'});
 };
 image.onclick=()=>attach('MediaId');video.onclick=()=>attach('VideoId');
 picker.append(select,image,video);
 const uploadBox=el('div');uploadBox.className='portfolio-upload';
 uploadBox.append(el('h3','Añadir foto o video desde iPhone'));
 uploadBox.append(el('p','Para fotos y videos pequeños, selecciona desde Fotos o Archivos (hasta 4 MB por archivo). Para videos grandes, guarda el original en Drive o publícalo como no listado en YouTube/Vimeo y pega el enlace en Video externo del proyecto. El enlace debe ser reproducible por quien lo abra; no uses material privado sin aprobación.'));
 const file=el('input') as HTMLInputElement;
 file.type='file';file.accept='image/png,image/jpeg,image/webp,image/heic,image/heif,video/mp4,video/quicktime';
 file.setAttribute('aria-label','Elegir foto o video para el portfolio');
 const upload=el('button','Subir y seleccionar');upload.type='button';upload.className='primary';
 const progress=el('p');progress.setAttribute('role','status');
 const getBase64=(selected:File)=>new Promise<string>((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');
   reader.onerror=()=>reject(reader.error||new Error('No se pudo leer el archivo'));
   reader.readAsDataURL(selected);
 });
 async function refreshMedia(selectedId?:string){
   const files=await allMedia();
   select.replaceChildren(new Option('Selecciona archivo privado',''));
   for(const item of files){
     const option=new Option(item.name+' · '+(item.size/1024/1024).toFixed(2)+' MB',item.id);
     option.dataset.type=item.type;select.append(option);
   }
   if(selectedId)select.value=selectedId;
   const option=select.selectedOptions[0];
   image.disabled=!option?.dataset.type?.startsWith('image/');
   video.disabled=!option?.dataset.type?.startsWith('video/');
   if(!files.length)status.textContent='No hay medios privados todavía.';
 }
 select.onchange=()=>{
   const selected=select.selectedOptions[0];
   image.disabled=!selected?.dataset.type?.startsWith('image/');
   video.disabled=!selected?.dataset.type?.startsWith('video/');
 };
 upload.onclick=async()=>{
   const chosen=file.files?.[0];
   if(!chosen){progress.textContent='Selecciona una foto o video.';return;}
   if(!chosen.size||chosen.size>4*1024*1024){
     progress.textContent='Archivo demasiado grande o vacío. El máximo técnico por subida es 4 MB; conserva el original en Drive.';
     return;
   }
   upload.disabled=true;progress.textContent='Guardando archivo privado: '+chosen.name+'…';
   try{
     const base64=await getBase64(chosen);
     const result=await api.post('/api/media',{name:chosen.name,type:chosen.type,size:chosen.size,base64});
     const id=String(result.data.id||'');
     if(!id)throw new Error('La subida no devolvió un identificador');
     await refreshMedia(id);
     const field=chosen.type.startsWith('video/')?'VideoId':'MediaId';
     const form=document.getElementById('edit-form') as HTMLFormElement|null;
     const target=form?.elements.namedItem(field) as HTMLInputElement|null;
     if(target){
       target.value=id;
       progress.textContent='Subido correctamente y seleccionado para '+field+'. Pulsa Guardar en el proyecto. No se ha publicado.';
       form.scrollIntoView({behavior:'smooth'});
     }else progress.textContent='Archivo guardado privado. Para vincularlo, abre Editar en un proyecto y pulsa Usar como foto o video.';
     file.value='';
   }catch(error){progress.textContent='No se pudo subir: '+String(error)}
   finally{upload.disabled=false}
 };
 uploadBox.append(file,upload,progress);
 section.append(help,uploadBox,gallery,picker,status);root.append(section);
 void refreshMedia().catch(e=>{status.textContent='Error consultando medios: '+String(e)});
}
