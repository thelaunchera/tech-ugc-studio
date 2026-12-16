// Private production data only; no episode content is bundled in the public frontend.
export function animationEpisodes(records){
 return (Array.isArray(records)?records:[]).filter(r=>r&&typeof r.AnimationSeries==='string'&&Number.isInteger(r.AnimationEpisode)&&Array.isArray(r.AnimationScenes)).sort((a,b)=>a.AnimationSeries.localeCompare(b.AnimationSeries)||a.AnimationEpisode-b.AnimationEpisode);
}
export function validAnimationMedia(receipt,kind){
 return !!receipt&&typeof receipt.mediaId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(receipt.mediaId)&&Number.isSafeInteger(receipt.sizeBytes)&&receipt.sizeBytes>0&&receipt.sizeBytes<=16777216&&(kind==='image'?['image/jpeg','image/png','image/webp'].includes(receipt.mimeType):['video/mp4','video/quicktime','video/webm'].includes(receipt.mimeType));
}
export function mountAnimationSeries(host,{data,save,canLeave=()=>true,onRefresh=()=>{},initialEpisode=0,uploadMedia,setBusy=()=>{}}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);return n};
 const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b};
 const copy=(label,value,container)=>button(label,async()=>{
  try{await navigator.clipboard.writeText(String(value));const b=container.querySelector('[role=status]');if(b)b.textContent='Copiado ✓'}
  catch{const t=el('textarea');t.readOnly=true;t.value=String(value);t.setAttribute('aria-label',label);container.append(t);t.focus();t.select()}
 });
 let uploading=false;
 const assetField=(container,target,key,kind,caption,onSaved=()=>{})=>{
  const wrap=el('div');wrap.className='storyboard-tile';
  const label=el('label',caption);const input=el('input');input.type='file';input.accept=kind==='image'?'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png,.webp':'video/mp4,video/quicktime,video/webm';label.append(input);
  const preview=el('div');const status=el('p');status.setAttribute('role','status');
  const draw=()=>{preview.replaceChildren();const asset=target[key];if(!validAnimationMedia(asset,kind)){preview.append(el('p',kind==='image'?'Sin foto subida':'Sin clip subido'));return}
   const node=el(kind==='image'?'img':'video');node.src='/v1/media/'+encodeURIComponent(asset.mediaId)+'/content';node.style.cssText='display:block;width:100%;max-width:260px;aspect-ratio:9/16;object-fit:contain;border-radius:10px;background:#111;margin:8px auto';
   if(kind==='image'){node.alt=caption;node.loading='lazy';node.decoding='async'}else{node.controls=true;node.playsInline=true;node.preload='none'}
   node.onerror=()=>{status.textContent='No se pudo abrir el archivo privado. Comprueba tu sesión.'};preview.append(node,el('p',asset.filename||'Archivo privado'));
  };
  draw();input.disabled=typeof uploadMedia!=='function';
  input.onchange=async()=>{const file=input.files?.[0];input.value='';if(!file||uploading||!canLeave())return;
   if(target[key]&&!confirm('¿Reemplazar la referencia de esta escena? El archivo anterior se conserva en la biblioteca privada.'))return;
   const old=target[key];uploading=true;setBusy(true);input.disabled=true;status.textContent='Subiendo archivo privado…';
   try{
    const receipt=await uploadMedia(file,{onProgress:p=>{if(p.phase==='uploading')status.textContent='Subiendo archivo privado…'}});
    if(!validAnimationMedia(receipt,kind))throw Error('No se confirmó el formato del archivo.');
    if(!wrap.isConnected)throw Error('Archivo guardado en biblioteca. Vuelve a abrir la escena para vincularlo.');
    target[key]={mediaId:receipt.mediaId,mimeType:receipt.mimeType,sizeBytes:receipt.sizeBytes,filename:String(receipt.filename||file.name||'Archivo').slice(0,255)};
    const ready=kind==='image'?'imageReady':'videoReady';const previousReady=target[ready];if(key==='imageAsset'||key==='videoAsset')target[ready]=true;
    if(!save()){if(old===undefined)delete target[key];else target[key]=old;if(previousReady===undefined)delete target[ready];else target[ready]=previousReady;throw Error('El archivo está en la biblioteca, pero su vínculo no se guardó. Conserva el original.')}
    draw();onSaved();status.textContent='Archivo guardado; vínculo en sincronización.';
   }catch(error){status.textContent=error?.message||'No se confirmó la subida. Conserva el archivo original.'}finally{uploading=false;setBusy(false);input.disabled=false}
  };
  wrap.append(label,preview,status);container.append(wrap);
 };
 const panel=el('section');panel.className='shoot-guide-panel';panel.append(el('h3','Series animadas IA'),el('p','Capítulos independientes · Reels / TikTok / YouTube Shorts · 9:16. Genera una foto y un clip corto por escena. Las subidas son privadas; se aplica el espacio disponible de la biblioteca.'));
 const update=button('Actualizar desde mi cuenta',onRefresh);panel.append(update);
 const episodes=animationEpisodes(data.Producción);
 if(!episodes.length){panel.append(el('p','Todavía no hay capítulos en la copia de este dispositivo. Actualiza desde tu cuenta para cargar los proyectos privados.'));host.append(panel);return}
 const seriesNames=[...new Set(episodes.map(r=>r.AnimationSeries))];
 for(const name of seriesNames){
  panel.append(el('h3',name));
  const seriesRow=episodes.find(r=>r.AnimationSeries===name);
  const avatar=(data.Prompts||[]).find(r=>r.Título===name+' — Avatar maestro');
  if(avatar?.Prompt){const card=el('details');card.className='guide-step';card.append(el('summary','Avatar maestro · generar primero'),el('p','Usa tu foto real para crear y aprobar el avatar. Adjunta el avatar aprobado a cada imagen.'),el('p',avatar.Prompt));const status=el('p');status.setAttribute('role','status');card.append(copy('Copiar prompt del avatar',avatar.Prompt,card),status);assetField(card,seriesRow,'AnimationAvatarAsset','image','Subir avatar aprobado');panel.append(card)}
  for(const row of episodes.filter(r=>r.AnimationSeries===name)){
   const chapter=el('details');chapter.className='shoot-guide';chapter.open=row.AnimationEpisode===initialEpisode;
   chapter.append(el('summary','Capítulo '+row.AnimationEpisode+' · '+row.Título.split(' — ').slice(1).join(' — ')),el('p',row.AnimationFormat||'9:16'));
   const progress=el('progress');progress.max=row.AnimationScenes.length*2;const info=el('p');info.setAttribute('role','status');
   const redraw=()=>{progress.value=row.AnimationScenes.reduce((sum,x)=>sum+Number(x.imageReady===true)+Number(x.videoReady===true),0);info.textContent=progress.value+' / '+progress.max+' archivos generados'};
   redraw();chapter.append(el('p',row.AnimationScenes.length+' fotos · '+row.AnimationScenes.length+' clips'),progress,info);
   const voice=el('details');voice.className='guide-step';voice.append(el('summary','Voice-over completo · EN'),el('p',row.Guion||''));const voiceStatus=el('p');voiceStatus.setAttribute('role','status');voice.append(copy('Copiar voice-over',row.Guion||'',voice),voiceStatus);chapter.append(voice);
   for(const [i,scene] of row.AnimationScenes.entries()){
    const item=el('details');item.className='guide-step';item.append(el('summary','Escena '+(i+1)+' · '+scene.title+' · '+scene.seconds+' s'),el('p',scene.start+'–'+scene.end+' s · VO: '+scene.voiceover));
    for(const [label,key,done] of [['Foto inicial','imagePrompt','imageReady'],['Animación del clip','videoPrompt','videoReady']]){
     const block=el('div');block.className='storyboard-tile';block.append(el('h4',label),el('p',scene[key]||''));const status=el('p');status.setAttribute('role','status');block.append(copy('Copiar prompt · '+label,scene[key]||'',block));
     const checkLabel=el('label');checkLabel.className='shoot-check';const check=el('input');check.type='checkbox';check.checked=scene[done]===true;check.onchange=()=>{const old=scene[done];if(!canLeave()){check.checked=old===true;return}scene[done]=check.checked;if(!save()){scene[done]=old;check.checked=old===true;status.textContent='No se pudo guardar';return}status.textContent='Progreso guardado en este dispositivo';redraw()};checkLabel.append(check,el('span',label+' generada'));block.append(checkLabel,status);assetField(block,scene,key==='imagePrompt'?'imageAsset':'videoAsset',key==='imagePrompt'?'image':'video',label==='Foto inicial'?'Subir foto de esta escena':'Subir clip de esta escena',()=>{check.checked=scene[done]===true;redraw()});item.append(block);
    }
    chapter.append(item);
   }
   const ending=el('p','Final: '+(row.AnimationFinal||''));const cap=el('details');cap.className='guide-step';cap.append(el('summary','Caption para publicación'),el('p',row.Caption||''));const capStatus=el('p');capStatus.setAttribute('role','status');cap.append(copy('Copiar caption',row.Caption||'',cap),capStatus);chapter.append(ending,cap);panel.append(chapter);
  }
 }
 host.append(panel);
}
