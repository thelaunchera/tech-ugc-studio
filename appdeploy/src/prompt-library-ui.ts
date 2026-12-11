import {api} from '@appdeploy/client';
type Row=Record<string,string>;
const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
const acceptable=(value:string)=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
const read=(file:File)=>new Promise<string>((resolve,reject)=>{
 const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');
 reader.onerror=()=>reject(reader.error||Error('Archivo ilegible'));reader.readAsDataURL(file);
});
export function renderPromptLibrary(root:HTMLElement,records:Row[],edit?:(row:Row)=>void,refresh?:()=>Promise<void>){
 const panel=el('section');panel.className='overview prompt-library';
 panel.append(el('h2','Biblioteca de prompts · '+records.length));
 panel.append(el('p','Plantillas en inglés para UGC de tecnología, imágenes, grabación, guiones y captions. Los prompts recuperados del plan original son editables. Las fotografías de muestra se adjuntan por separado cuando existan. Ninguna muestra se publica automáticamente.'));
 const toolbar=el('div');toolbar.className='prompt-toolbar';
 const category=el('select') as HTMLSelectElement;category.setAttribute('aria-label','Filtrar categoría de prompts');
 category.append(new Option('Todas las categorías',''));
 const cats=[...new Set(records.map(r=>r.Categoría).filter(Boolean))].sort();
 for(const cat of cats)category.append(new Option(cat,cat));
 const kind=el('select') as HTMLSelectElement;kind.setAttribute('aria-label','Tipo de prompt');
 kind.append(new Option('Todos los tipos',''));
 for(const type of ['Image prompt','Video planning prompt','Script prompt','Video editing prompt','Caption & hook prompt']){
  kind.append(new Option(type,type));
 }
 const search=el('input') as HTMLInputElement;search.type='search';search.placeholder='Buscar proyecto, idea, prompt…';search.setAttribute('aria-label','Buscar prompts');
 toolbar.append(search,category,kind);
 const count=el('p');count.className='muted';
 const gallery=el('div');gallery.className='prompt-gallery';
 const typeOf=(r:Row)=>r.Título?.includes('01 ·')||r.Título?.includes('02 ·')?'Image prompt'
  :r.Título?.includes('03 ·')?'Video planning prompt'
  :r.Título?.includes('04 ·')?'Script prompt'
  :r.Título?.includes('05 ·')?'Video editing prompt'
  :r.Título?.includes('06 ·')?'Caption & hook prompt':'Otro';
 const paint=()=>{
  gallery.replaceChildren();
  const needle=search.value.trim().toLocaleLowerCase();
  const selected=records.filter(r=>(!category.value||r.Categoría===category.value)&&(!kind.value||typeOf(r)===kind.value)&&
    (!needle||[r.Título,r.Categoría,r.Prompt,r.Notas].some(s=>String(s||'').toLocaleLowerCase().includes(needle))));
  count.textContent='Mostrando '+selected.length+' de '+records.length+' prompts.';
  for(const record of selected){
   const card=el('article');card.className='prompt-card';
   const heading=el('h3',record.Título||'Prompt');card.append(heading);
   card.append(el('p',record.Categoría||'Sin categoría'));
   const preview=el('div');preview.className='prompt-sample';
   const placeholder=el('span','Imagen de muestra pendiente');
   preview.append(placeholder);
   const image=(url:string)=>{
    const img=el('img') as HTMLImageElement;img.alt='Muestra autorizada de '+(record.Título||'prompt');
    img.loading='lazy';img.onload=()=>preview.replaceChildren(img);
    img.onerror=()=>{placeholder.textContent='No se pudo cargar la muestra';preview.replaceChildren(placeholder)};
    img.src=url;
   };
   if(record.MuestraId){
    void api.get('/api/media/'+encodeURIComponent(record.MuestraId)).then(res=>{
      const link=String(res.data.url||'');if(card.isConnected&&acceptable(link))image(link);
    }).catch(()=>{placeholder.textContent='Muestra privada no disponible'});
   }else if(acceptable(record['Imagen de muestra']||''))image(acceptable(record['Imagen de muestra']));
   card.append(preview);
   const copy=el('button','Copiar prompt');copy.type='button';
   copy.onclick=async()=>{
    if(!record.Prompt){copy.textContent='Prompt vacío';return}
    try{await navigator.clipboard.writeText(record.Prompt);copy.textContent='Copiado ✓'}
    catch{const box=el('textarea',record.Prompt) as HTMLTextAreaElement;card.append(box);box.select();copy.textContent='Selecciona y copia'}
   };
   const editBtn=el('button','Editar texto');editBtn.type='button';editBtn.onclick=()=>edit?.(record);
   const details=el('details');details.append(el('summary','Ver prompt completo'));
   const text=el('p',record.Prompt||'Sin texto');text.className='prompt-full-text';details.append(text);
   const upload=el('details');upload.className='prompt-upload';upload.append(el('summary','Añadir foto de muestra'));
   const selector=el('input') as HTMLInputElement;selector.type='file';selector.accept='image/jpeg,image/png,image/webp';
   selector.setAttribute('aria-label','Seleccionar imagen de muestra para '+(record.Título||'prompt'));
   const send=el('button','Guardar foto privada');send.type='button';
   const feedback=el('p');feedback.setAttribute('role','status');
   send.onclick=async()=>{
    const file=selector.files?.[0];
    if(!file){feedback.textContent='Selecciona primero una foto.';return}
    if(file.size>4*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){
      feedback.textContent='Utiliza PNG, JPG o WebP de hasta 4 MB.';return;
    }
    if(!record.id){feedback.textContent='Guarda el prompt primero.';return}
    send.disabled=true;feedback.textContent='Guardando foto privada…';
    try{
      const base64=await read(file);
      const response=await api.post('/api/media',{name:file.name,type:file.type,size:file.size,base64});
      const id=String(response.data.id||'');
      if(!id)throw Error('No se devolvió ID del archivo');
      const values=Object.fromEntries(Object.entries(record).filter(([key])=>key!=='id'));
      values.MuestraId=id;values['Origen de imagen']='AppDeploy Storage · muestra privada subida manualmente';
      await api.put('/api/records/'+encodeURIComponent(record.id),{module:'Prompts',values});
      feedback.textContent='Muestra guardada; recargando…';
      if(refresh)await refresh();
    }catch(e){feedback.textContent='No se pudo guardar la muestra: '+String(e)}
    finally{send.disabled=false}
   };
   upload.append(selector,send,feedback);
   const actions=el('div');actions.className='prompt-actions';actions.append(copy,editBtn);
   card.append(details,actions,upload);gallery.append(card);
  }
  if(!selected.length)gallery.append(el('p','No encontramos prompts para esta búsqueda. Puedes crear nuevos desde Nuevo registro / Editar.'));
 };
 category.onchange=paint;kind.onchange=paint;search.oninput=paint;
 panel.append(toolbar,count,gallery);paint();root.append(panel);
}
