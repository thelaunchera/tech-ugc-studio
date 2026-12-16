// Private production data only; no episode content is bundled in the public frontend.
export function animationEpisodes(records){
 return (Array.isArray(records)?records:[]).filter(r=>r&&typeof r.AnimationSeries==='string'&&Number.isInteger(r.AnimationEpisode)&&Array.isArray(r.AnimationScenes)).sort((a,b)=>a.AnimationSeries.localeCompare(b.AnimationSeries)||a.AnimationEpisode-b.AnimationEpisode);
}
export function mountAnimationSeries(host,{data,save,canLeave=()=>true,onRefresh=()=>{},initialEpisode=0}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);return n};
 const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b};
 const copy=(label,value,container)=>button(label,async()=>{
  try{await navigator.clipboard.writeText(String(value));const b=container.querySelector('[role=status]');if(b)b.textContent='Copiado ✓'}
  catch{const t=el('textarea');t.readOnly=true;t.value=String(value);t.setAttribute('aria-label',label);container.append(t);t.focus();t.select()}
 });
 const panel=el('section');panel.className='shoot-guide-panel';panel.append(el('h3','Series animadas IA'),el('p','Capítulos independientes · Reels / TikTok / YouTube Shorts · 9:16. Genera una foto y un clip corto por escena.'));
 const update=button('Actualizar desde mi cuenta',onRefresh);panel.append(update);
 const episodes=animationEpisodes(data.Producción);
 if(!episodes.length){panel.append(el('p','Todavía no hay capítulos en la copia de este dispositivo. Actualiza desde tu cuenta para cargar los proyectos privados.'));host.append(panel);return}
 const seriesNames=[...new Set(episodes.map(r=>r.AnimationSeries))];
 for(const name of seriesNames){
  panel.append(el('h3',name));
  const avatar=(data.Prompts||[]).find(r=>r.Título===name+' — Avatar maestro');
  if(avatar?.Prompt){const card=el('details');card.className='guide-step';card.append(el('summary','Avatar maestro · generar primero'),el('p','Usa tu foto real para crear y aprobar el avatar. Adjunta el avatar aprobado a cada imagen.'),el('p',avatar.Prompt));const status=el('p');status.setAttribute('role','status');card.append(copy('Copiar prompt del avatar',avatar.Prompt,card),status);panel.append(card)}
  for(const row of episodes.filter(r=>r.AnimationSeries===name)){
   const chapter=el('details');chapter.className='shoot-guide';chapter.open=row.AnimationEpisode===initialEpisode;
   chapter.append(el('summary','Capítulo '+row.AnimationEpisode+' · '+row.Título.split(' — ').slice(1).join(' — ')),el('p',row.AnimationFormat||'9:16'));
   const progress=el('progress');progress.max=row.AnimationScenes.length*2;const info=el('p');info.setAttribute('role','status');
   const redraw=()=>{progress.value=row.AnimationScenes.reduce((sum,x)=>sum+Number(x.imageReady===true)+Number(x.videoReady===true),0);info.textContent=progress.value+' / '+progress.max+' archivos generados'};
   redraw();chapter.append(progress,info);
   const voice=el('details');voice.className='guide-step';voice.append(el('summary','Voice-over completo · EN'),el('p',row.Guion||''));const voiceStatus=el('p');voiceStatus.setAttribute('role','status');voice.append(copy('Copiar voice-over',row.Guion||'',voice),voiceStatus);chapter.append(voice);
   for(const [i,scene] of row.AnimationScenes.entries()){
    const item=el('details');item.className='guide-step';item.append(el('summary','Escena '+(i+1)+' · '+scene.title+' · '+scene.seconds+' s'),el('p',scene.start+'–'+scene.end+' s · VO: '+scene.voiceover));
    for(const [label,key,done] of [['Foto inicial','imagePrompt','imageReady'],['Animación del clip','videoPrompt','videoReady']]){
     const block=el('div');block.className='storyboard-tile';block.append(el('h4',label),el('p',scene[key]||''));const status=el('p');status.setAttribute('role','status');block.append(copy('Copiar prompt · '+label,scene[key]||'',block));
     const checkLabel=el('label');checkLabel.className='shoot-check';const check=el('input');check.type='checkbox';check.checked=scene[done]===true;check.onchange=()=>{const old=scene[done];if(!canLeave()){check.checked=old===true;return}scene[done]=check.checked;if(!save()){scene[done]=old;check.checked=old===true;status.textContent='No se pudo guardar';return}status.textContent='Progreso guardado en este dispositivo';redraw()};checkLabel.append(check,el('span',label+' generada'));block.append(checkLabel,status);item.append(block);
    }
    chapter.append(item);
   }
   const ending=el('p','Final: '+(row.AnimationFinal||''));const cap=el('details');cap.className='guide-step';cap.append(el('summary','Caption para publicación'),el('p',row.Caption||''));const capStatus=el('p');capStatus.setAttribute('role','status');cap.append(copy('Copiar caption',row.Caption||'',cap),capStatus);chapter.append(ending,cap);panel.append(chapter);
  }
 }
 host.append(panel);
}
