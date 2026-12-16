// Private production data only; no episode content is bundled in the public frontend.
export function animationEpisodes(records){
 return (Array.isArray(records)?records:[]).filter(r=>r&&typeof r.AnimationSeries==='string'&&Number.isInteger(r.AnimationEpisode)&&Array.isArray(r.AnimationScenes)).sort((a,b)=>a.AnimationSeries.localeCompare(b.AnimationSeries)||a.AnimationEpisode-b.AnimationEpisode);
}
export function validAnimationMedia(receipt,kind){
 return !!receipt&&typeof receipt.mediaId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(receipt.mediaId)&&Number.isSafeInteger(receipt.sizeBytes)&&receipt.sizeBytes>0&&receipt.sizeBytes<=16777216&&(kind==='image'?['image/jpeg','image/png','image/webp'].includes(receipt.mimeType):['video/mp4','video/quicktime','video/webm'].includes(receipt.mimeType));
}
// Import only private scene PNGs explicitly selected by the owner. Never store base64 in workspace JSON.
export function parseAnimationImageBundle(value,row){
 if(value?.schema!=='ugc-animation-image-bundle-v1'||value.series!==row.AnimationSeries||value.episode!==row.AnimationEpisode||!Array.isArray(value.images)||!value.images.length||value.images.length>Math.min(24,row.AnimationScenes.length))throw Error('El paquete no corresponde a este capítulo.');
 const ids=new Set();let total=0;
 return value.images.map(entry=>{
  const scene=row.AnimationScenes.find(s=>s.id===entry?.sceneId);
  if(!scene||ids.has(scene.id)||entry.mimeType!=='image/png'||typeof entry.filename!=='string'||!entry.filename.startsWith(scene.id+'-')||!/^[-a-zA-Z0-9_]+\.png$/.test(entry.filename)||entry.filename.length>150||typeof entry.base64!=='string'||entry.base64.length>22369624||!entry.base64.startsWith('iVBORw0KGgo'))throw Error('Paquete con una imagen o escena inválida.');
  ids.add(scene.id);
  const raw=atob(entry.base64);
  if(raw.length<24||raw.length>16777216||raw.slice(0,8)!=='\x89PNG\r\n\x1a\n'||raw.slice(12,16)!=='IHDR')throw Error('Archivo PNG inválido.');
  total+=raw.length;if(total>24000000)throw Error('El paquete supera 24 MB.');
  return {scene,filename:entry.filename,bytes:Uint8Array.from(raw,c=>c.charCodeAt(0))};
 });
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
  wrap.append(label,preview,status);container.append(wrap);return draw;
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
   const refreshFields=new Map();
   const bulk=el('details');bulk.className='guide-step';bulk.append(el('summary','Importar fotos del capítulo'),el('p','Selecciona un paquete JSON preparado para este capítulo. Se vinculará cada PNG con su ID de escena y se conservarán todas las fotos que ya estén subidas.'));
   const batchInput=el('input');batchInput.type='file';batchInput.accept='.json,application/json';batchInput.disabled=typeof uploadMedia!=='function';batchInput.setAttribute('aria-label','Importar paquete de fotos');const batchStatus=el('p');batchStatus.setAttribute('role','status');bulk.append(batchInput,batchStatus);
   batchInput.onchange=async()=>{
    const file=batchInput.files?.[0];batchInput.value='';if(!file||uploading||!canLeave())return;
    if(file.size>33000000){batchStatus.textContent='Paquete demasiado grande.';return}
    let entries;try{entries=parseAnimationImageBundle(JSON.parse(await file.text()),row)}catch(error){batchStatus.textContent=error?.message||'Paquete inválido.';return}
    const missing=entries.filter(e=>!e.scene.imageAsset);const skipped=entries.length-missing.length;
    if(!missing.length){batchStatus.textContent='Todas las fotos del paquete ya están vinculadas.';return}
    if(!chapter.isConnected||uploading||!canLeave()||!confirm('¿Subir '+missing.length+' fotos privadas y conservar '+skipped+' ya vinculadas?'))return;
    uploading=true;setBusy(true);batchInput.disabled=true;let saved=0;
    try{
     for(const entry of missing){
      if(!chapter.isConnected)throw Error('La vista cambió. Vuelve a abrir el capítulo.');
      if(entry.scene.imageAsset)continue;
      batchStatus.textContent='Subiendo '+(saved+1)+' de '+missing.length+' · '+entry.scene.title;
      const receipt=await uploadMedia(new File([entry.bytes],entry.filename,{type:'image/png'}));
      if(!validAnimationMedia(receipt,'image'))throw Error('No se confirmó la imagen de '+entry.scene.title);
      if(!chapter.isConnected)throw Error('Archivo guardado en biblioteca; vínculo pendiente.');
      const old=entry.scene.imageAsset,ready=entry.scene.imageReady;
      entry.scene.imageAsset={mediaId:receipt.mediaId,mimeType:receipt.mimeType,sizeBytes:receipt.sizeBytes,filename:String(receipt.filename||entry.filename).slice(0,255)};entry.scene.imageReady=true;
      if(!save()){if(old===undefined)delete entry.scene.imageAsset;else entry.scene.imageAsset=old;if(ready===undefined)delete entry.scene.imageReady;else entry.scene.imageReady=ready;throw Error('No se pudo guardar el vínculo de '+entry.scene.title)}
      saved++;refreshFields.get(entry.scene.id)?.();redraw();
     }
     batchStatus.textContent=saved+' fotos vinculadas; '+skipped+' conservadas. Sincronización pendiente de confirmar.';
    }catch(error){batchStatus.textContent=saved+' fotos vinculadas. '+(error?.message||'No se pudo completar la importación. Conserva los originales.')}
    finally{uploading=false;setBusy(false);batchInput.disabled=false}
   };
   chapter.append(bulk);
   const voice=el('details');voice.className='guide-step';const hybrid=row.AnimationAudioMode==='hybrid';voice.append(el('summary',hybrid?'Guion de audio · VoiceOver + diálogo · EN':'Voice-over completo · EN'));const script=el('p',hybrid?(row.AnimationAudioScript||row.Guion||''):(row.Guion||''));script.style.whiteSpace='pre-wrap';voice.append(script);const voiceStatus=el('p');voiceStatus.setAttribute('role','status');voice.append(copy(hybrid?'Copiar guion con tiempos':'Copiar voice-over',hybrid?(row.AnimationAudioScript||row.Guion||''):(row.Guion||''),voice),voiceStatus);chapter.append(voice);
   if(row.AnimationFullEpisodePrompt){const full=el('details');full.className='guide-step';full.append(el('summary','Prompt episodio completo · 30 s'),el('p',row.AnimationFullEpisodePrompt),copy('Copiar prompt completo',row.AnimationFullEpisodePrompt,full));const st=el('p');st.setAttribute('role','status');full.append(st);chapter.append(full);}
   for(const [i,scene] of row.AnimationScenes.entries()){
    const item=el('details');item.className='guide-step';item.append(el('summary','Escena '+(i+1)+' · '+scene.title+' · '+scene.seconds+' s'+(scene.lipSyncRequired?' · Lip-sync':'')),el('p',scene.start+'–'+scene.end+' s'));
    if(Array.isArray(scene.audioSegments)&&scene.audioSegments.length){const audio=el('div');audio.className='storyboard-tile';audio.append(el('h4','Audio · EN'));for(const part of scene.audioSegments){const direct=part.mode==='dialogue';audio.append(el('p',part.start+'–'+part.end+' s · '+(direct?'Diálogo / lip-sync':'VoiceOver')+' · '+part.text),el('p',part.direction||''),copy(direct?'Copiar diálogo':'Copiar narración',part.text||'',audio));}if(scene.lipSyncRequired&&scene.lipSyncPrompt)audio.append(el('p',scene.lipSyncPrompt),copy('Copiar prompt lip-sync',scene.lipSyncPrompt,audio));const st=el('p');st.setAttribute('role','status');audio.append(st);item.append(audio);}else item.append(el('p','VO: '+(scene.voiceover||'')));
    for(const [label,key,done] of [['Foto inicial','imagePrompt','imageReady'],['Animación del clip','videoPrompt','videoReady']]){
     const block=el('div');block.className='storyboard-tile';block.append(el('h4',label),el('p',scene[key]||''));const status=el('p');status.setAttribute('role','status');block.append(copy('Copiar prompt · '+label,scene[key]||'',block));
     const checkLabel=el('label');checkLabel.className='shoot-check';const check=el('input');check.type='checkbox';check.checked=scene[done]===true;check.onchange=()=>{const old=scene[done];if(!canLeave()){check.checked=old===true;return}scene[done]=check.checked;if(!save()){scene[done]=old;check.checked=old===true;status.textContent='No se pudo guardar';return}status.textContent='Progreso guardado en este dispositivo';redraw()};checkLabel.append(check,el('span',label+' generada'));block.append(checkLabel,status);const drawField=assetField(block,scene,key==='imagePrompt'?'imageAsset':'videoAsset',key==='imagePrompt'?'image':'video',label==='Foto inicial'?'Subir foto de esta escena':'Subir clip de esta escena',()=>{check.checked=scene[done]===true;redraw()});if(key==='imagePrompt')refreshFields.set(scene.id,()=>{drawField();check.checked=scene[done]===true});item.append(block);
    }
    chapter.append(item);
   }
   const ending=el('p','Final: '+(row.AnimationFinal||''));const cap=el('details');cap.className='guide-step';cap.append(el('summary','Caption para publicación'),el('p',row.Caption||''));const capStatus=el('p');capStatus.setAttribute('role','status');cap.append(copy('Copiar caption',row.Caption||'',cap),capStatus);chapter.append(ending,cap);panel.append(chapter);
  }
 }
 host.append(panel);
}
