import { api } from '@appdeploy/client';
type Row=Record<string,string>&{id:string};
type Media={id:string;name:string;type:string;size:number};
const el=(tag:string,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
async function allMedia():Promise<Media[]>{
  const result:Media[]=[];let cursor:string|null=null;
  do{const r=await api.get('/api/media',{params:cursor?{cursor}:{}});result.push(...r.data.records);cursor=r.data.nextToken||null;}while(cursor);
  return result;
}
export function renderPortfolioMedia(root:HTMLElement,records:Row[],onRefresh:()=>Promise<void>){
 const section=el('section');section.className='tool-panel';section.append(el('h2','Galería de proyectos y medios'));
 section.append(el('p','Organiza las muestras y elige las fotografías o videos privados ya guardados en Archivos. El contenido solo se hace público al aprobar la muestra y publicar una versión.'));
 const help=el('p','Para vincular una foto o video a un proyecto, primero abre Editar en la muestra de abajo, luego selecciona aquí el archivo y guarda el registro.');
 const status=el('p');status.setAttribute('role','status');
 const gallery=el('div');gallery.className='media-gallery';
 for(let i=0;i<records.length;i++){
   const record=records[i],tile=el('article');tile.className='media-tile';
   tile.append(el('h3',record.Título||'Untitled'),el('p',record.Descripción||''),
     el('p','Aprobado: '+(record.Aprobado||'No')),el('p','Posición: '+(record.Orden||String(i+1))));
   const forward=el('button','↓ Bajar'),back=el('button','↑ Subir');
   back.disabled=i===0;forward.disabled=i===records.length-1;
   const exchange=async(direction:number)=>{
    const other=records[i+direction];if(!other)return;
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
   tile.append(back,forward);gallery.append(tile);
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
 section.append(help,gallery,picker,status);root.append(section);
 void allMedia().then(files=>{
   select.replaceChildren(new Option('Selecciona archivo privado',''));
   for(const file of files){
     const option=new Option(file.name+' · '+(file.size/1024/1024).toFixed(2)+' MB',file.id);
     option.dataset.type=file.type;select.append(option);
   }
   const check=()=>{const opt=select.selectedOptions[0];
      image.disabled=!opt?.dataset.type?.startsWith('image/');
      video.disabled=!opt?.dataset.type?.startsWith('video/');
   };
   select.onchange=check;check();
   if(!files.length)status.textContent='No hay medios privados. Súbelos desde Archivos para vincularlos aquí.';
 }).catch(e=>{status.textContent='Error consultando medios: '+String(e)});
}
