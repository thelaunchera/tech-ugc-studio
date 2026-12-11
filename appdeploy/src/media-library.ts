import { api } from '@appdeploy/client';

type Media={id:string;name:string;type:string;size:number;createdAt:number};
const el=(tag:string,value='')=>{const node=document.createElement(tag);node.textContent=value;return node;};
const getData=(file:File)=>new Promise<string>((resolve,reject)=>{
 const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');
 reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);
});
export function renderMediaLibrary(root:HTMLElement){
 const area=el('section');area.className='tool-panel';
 area.append(el('h2','Biblioteca multimedia privada'),
 el('p','Fotos y videos se guardan en AppDeploy Storage y solo se abren con sesión autorizada. Los enlaces privados son temporales; no se publican automáticamente.'),
 el('p','Por límites técnicos de carga, cada archivo puede medir hasta 4 MB. Para videos grandes conserva el original en Drive y utiliza un enlace autorizado cuando corresponda.'));
 const status=el('p');status.setAttribute('role','status');
 const file=el('input') as HTMLInputElement;file.type='file';file.accept='image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime';
 const upload=el('button','Subir archivo privado');upload.className='primary';upload.type='button';
 const list=el('div');list.className='media-gallery';
 let cursor:string|null=null;
 async function page(reset=false){
  if(reset){list.replaceChildren();cursor=null;}
  const response=await api.get('/api/media',{params:cursor?{cursor}:{}});
  const rows=(response.data.records||[]) as Media[];
  for(const item of rows){
   const tile=el('article');tile.className='media-tile';
   tile.append(el('strong',item.name),el('p',(item.size/1024/1024).toFixed(2)+' MB · '+item.type));
   const show=el('button','Vista previa');
   const preview=el('div');preview.className='media-preview';
   show.onclick=async()=>{
    try{
     const result=await api.get('/api/media/'+encodeURIComponent(item.id));
     const media=el(item.type.startsWith('video/')?'video':'img') as HTMLImageElement|HTMLVideoElement;
     media.src=result.data.url;
     if(media instanceof HTMLVideoElement){media.controls=true;media.playsInline=true}
     preview.replaceChildren(media);
    }catch(e){status.textContent='No se pudo abrir '+item.name+': '+String(e)}
   };
   const remove=el('button','Eliminar');remove.className='danger-button';
   remove.onclick=async()=>{if(!confirm('¿Eliminar definitivamente el archivo privado '+item.name+'?'))return;
     try{await api.delete('/api/media/'+encodeURIComponent(item.id));tile.remove();status.textContent='Archivo eliminado.'}
     catch(e){status.textContent='Error al eliminar: '+String(e)}
   };
   tile.append(show,remove,preview);list.append(tile);
  }
  cursor=response.data.nextToken||null;
  more.hidden=!cursor;
 }
 const more=el('button','Cargar más');more.hidden=true;more.onclick=async()=>{try{await page()}catch(e){status.textContent=String(e)}};
 upload.onclick=async()=>{
  const current=file.files?.[0];if(!current){status.textContent='Selecciona una foto o video.';return}
  if(current.size>4*1024*1024){status.textContent='Este archivo supera los 4 MB permitidos por esta carga. Conserva el original en Drive.';return}
  upload.disabled=true;status.textContent='Guardando '+current.name+'…';
  try{
   const base64=await getData(current);
   await api.post('/api/media',{name:current.name,type:current.type,size:current.size,base64});
   status.textContent='Archivo privado guardado.';file.value='';await page(true);
  }catch(e){status.textContent='No se pudo subir: '+String(e)}
  finally{upload.disabled=false}
 };
 area.append(file,upload,status,list,more);root.append(area);
 void page(true).catch(error=>{status.textContent='No se pudo leer la biblioteca: '+String(error)});
}
