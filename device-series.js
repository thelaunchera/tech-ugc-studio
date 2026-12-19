import {animationEpisodes} from './animation-series.js?v=4';

export function mountSeriesPhotos(host,{data,save,localMedia,mountLocalPreview,confirmLeave}){
 const rows=data.Producción||[];
 const episodes=animationEpisodes(rows).filter(row=>row.DeviceStoryboard===true);
 const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node};
 if(!episodes.length){
  const a=el('a','Importar respaldo de AI Series');
  a.href='./recuperar.html?v=3';host.append(a);
 }
 for(const name of new Set(episodes.map(row=>row.AnimationSeries))){
  const group=episodes.filter(row=>row.AnimationSeries===name);
  const panel=el('section');panel.className='shoot-guide-panel';panel.append(el('h3',name));host.append(panel);
  const avatar=group.find(row=>row.LocalAvatarId);
  if(avatar){
   const card=el('details');card.className='guide-step';card.append(el('summary','Avatar maestro'));
   mountLocalPreview(card,avatar.LocalAvatarId,'Avatar maestro');panel.append(card);
  }
  for(const row of group){
   const chapter=el('details');chapter.open=row===group[0];chapter.className='shoot-guide';
   const title=el('summary');
   const count=()=>{title.textContent=row.Título+' · '+row.AnimationScenes.filter(x=>x.LocalMediaId).length+' de '+row.AnimationScenes.length+' fotos'};
   count();chapter.append(title);panel.append(chapter);
   const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:12px;margin-top:12px';chapter.append(grid);
   for(const [index,scene] of row.AnimationScenes.entries()){
    const card=el('article');card.className='storyboard-tile';card.style.minWidth='0';grid.append(card);
    const render=()=>{
     card.replaceChildren(el('h4','Escena '+(index+1)+(scene.title?' · '+scene.title:'')));
     if(scene.LocalMediaId){mountLocalPreview(card,scene.LocalMediaId,scene.title||scene.id);return}
     const label=el('label','Añadir foto pendiente');const picker=el('input');picker.type='file';picker.accept='image/png,image/jpeg,image/webp';picker.style.maxWidth='100%';
     const status=el('p');status.setAttribute('role','status');label.append(picker);card.append(label,status);
     picker.onchange=async()=>{
      const file=picker.files[0];if(!file||!confirmLeave())return;
      picker.disabled=true;
      try{
       if(!['image/png','image/jpeg','image/webp'].includes(file.type)||!file.size)throw Error('Selecciona un PNG, JPG o WebP.');
       const id='series-'+crypto.randomUUID();await localMedia(id,file);
       if(!card.isConnected)throw Error('Vuelve a abrir el capítulo.');
       const previous=scene.imageReady;
       scene.LocalMediaId=id;scene.imageReady=true;
       if(!save()){delete scene.LocalMediaId;scene.imageReady=previous;throw Error('No se guardó el vínculo.')}
       count();render();
      }catch(error){status.textContent=error.message;picker.disabled=false}
     };
    };render();
   }
  }
 }
 return rows.filter(row=>!episodes.includes(row));
}
