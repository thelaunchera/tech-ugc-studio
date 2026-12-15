// Project Hub: private coordination over existing campaigns and tasks.
const norm=v=>String(v??'').trim().toLowerCase();
const clean=v=>String(v??'').trim();
export const done=t=>/^(completad[oa]|listo|aprobado)$/i.test(clean(t.Estado));
export const projectTasks=(data,c)=>c?.HubId?(data.Tareas||[]).filter(t=>t.HubCampaignId===c.HubId):[];
export function newSteps(lines,existing){
 const seen=new Set(existing.map(t=>norm(t.Título)));
 return String(lines).split(/\r?\n/).map(clean).filter(t=>t&&t.length<=240).filter(t=>{const k=norm(t);if(seen.has(k))return false;seen.add(k);return true}).slice(0,50);
}
export function reviewPatch(t,action,value,at=new Date().toISOString()){
 const history=Array.isArray(t.HubHistory)?t.HubHistory:[];
 const version=Number.isSafeInteger(t.HubVersion)?t.HubVersion:0;
 const entry={action,at,version:action==='submit'?version+1:version,owner:t.HubOwner||'Dailin',text:clean(value)};
 if(action==='submit'&&clean(value)&&t.HubReview!=='Pendiente'&&!done(t))return {HubHistory:[...history,entry],HubVersion:version+1,HubResult:entry.text,HubReview:'Pendiente',Estado:'En revisión',HubApprovedAt:''};
 if(action==='approve'&&t.HubReview==='Pendiente'&&clean(t.HubResult))return {HubHistory:[...history,entry],HubReview:'Aprobado',Estado:'Completado',HubApprovedAt:at};
 if(action==='changes'&&t.HubReview==='Pendiente'&&clean(value))return {HubHistory:[...history,entry],HubReview:'Cambios solicitados',Estado:'Pendiente',HubFeedback:entry.text,HubApprovedAt:''};
 return null;
}
export function handoffId(t){
 const v=Number.isSafeInteger(t.HubVersion)?t.HubVersion:0;
 return t.HubTaskId?String(t.HubTaskId)+':'+(v+1):'';
}
export function importHandoff(raw,t){
 try{
  const p=JSON.parse(clean(raw).replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi,''));
  if(!p||p.handoffId!==handoffId(t)||!handoffId(t)||typeof p.result!=='string'||!clean(p.result)||p.result.length>12000)return null;
  return clean(p.result);
 }catch{return null}
}
export function taskMetadata(title,date,priority){
 const name=clean(title),day=clean(date);
 if(!name||name.length>240||!['Alta','Normal','Baja'].includes(priority))return null;
 if(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;const parsed=new Date(day+'T00:00:00Z');if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day)return null}
 return {Título:name,Fecha:day,Prioridad:priority};
}
export function workRequest(c,t){
 return ['PROYECTO: '+clean(c.Título),'MARCA: '+clean(c.Marca),'TAREA: '+clean(t.Título),'BRIEF: '+clean(c.Brief),'ENTREGABLES: '+clean(c.Entregables),'FEEDBACK: '+clean(t.HubFeedback),'Entrega una propuesta verificable para revisión de Dailin. No publiques, envíes, compres ni modifiques servicios sin autorización explícita. Indica qué comprobaste y qué falta.',handoffId(t)?'Devuelve también el resultado como JSON válido con estos campos: '+JSON.stringify({handoffId:handoffId(t),result:'Tu resultado verificable, con comprobaciones y pendientes.'}):''].join('\n');
}
export function mountProjectHub(root,{data,save,navigate,canLeave=()=>true,onDirty=()=>{}}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const box=el('section');box.className='vault-panel';box.setAttribute('aria-label','My Project Hub');
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 const opt=(s,label,value)=>{const o=el('option',label);o.value=value;s.append(o)};
 const status=el('p');status.setAttribute('role','status');
 const say=s=>{status.textContent=s};
 const nav=el('div');nav.className='creator-actions';
 for(const [m,label] of [['Campañas','Mis proyectos'],['Tareas','Mis tareas'],['Producción','Producción'],['Entregas','Entregas al cliente']])nav.append(button(label,()=>navigate(m)));
 box.append(el('h3','My Project Hub'),el('p','Organiza campañas, tareas y aprobaciones internas. Tus proyectos y archivos siguen en los módulos existentes.'),nav);
 const campaigns=(data.Campañas||[]).filter(c=>clean(c.Título));
 const selector=el('select');selector.setAttribute('aria-label','Selecciona tu proyecto');opt(selector,'Selecciona una campaña existente','');
 campaigns.forEach((c,i)=>opt(selector,[c.Marca,c.Título].filter(Boolean).join(' · '),String(i)));
 try{const key=sessionStorage.getItem('ugc-hub-selection');const i=campaigns.findIndex(c=>c.HubId&&c.HubId===key);if(i>=0)selector.value=String(i)}catch{}
 const tabs=el('div');tabs.className='creator-actions';const pane=el('div');
 box.append(selector,tabs,pane,status);root.append(box);
 let tab='Ficha',drafts=new Set();try{const saved=sessionStorage.getItem('ugc-hub-tab');if(['Ficha','Checklist','AI Workspace','Para revisar'].includes(saved))tab=saved}catch{}const dirty=(input,value)=>{if(value)drafts.add(input);else drafts.delete(input);onDirty(drafts.size>0)};const leave=()=>{if(drafts.size&&!canLeave())return false;drafts.clear();onDirty(false);return true};
 const selected=()=>selector.value===''?null:campaigns[Number(selector.value)];
 const persist=(apply,undo,message)=>{apply();if(!save()){undo();say('No se guardó. Tus registros anteriores se conservaron.');return false}say(message);return true};
 const patch=(obj,values,message)=>{if(!values){say('El estado cambió. Revisa la tarea antes de continuar.');return false}const old=Object.fromEntries(Object.keys(values).map(k=>[k,[Object.hasOwn(obj,k),obj[k]]]));return persist(()=>Object.assign(obj,values),()=>{for(const [k,[exists,value]] of Object.entries(old)){if(exists)obj[k]=value;else delete obj[k]}},message)};
 const rememberProject=c=>{try{sessionStorage.setItem('ugc-hub-selection',c?.HubId||'')}catch{}};
 const ensureProject=c=>{if(c.HubId)return true;if(!patch(c,{HubId:crypto.randomUUID()},'Proyecto seleccionado.'))return false;rememberProject(c);return true};
 const bindDraft=(input,obj,key,max)=>{input.value=String(obj[key]??'');input.maxLength=max;input.oninput=()=>{dirty(input,true);if(patch(obj,{[key]:input.value},'Borrador guardado en el dispositivo.'))dirty(input,false)}};
 function draw(){
  try{sessionStorage.setItem('ugc-hub-tab',tab)}catch{}tabs.replaceChildren();pane.replaceChildren();const c=selected();
  if(!c){pane.append(el('p','Crea o selecciona una campaña para comenzar.'),button('Crear campaña',()=>navigate('Campañas')));return}
  const tasks=projectTasks(data,c);
  const review=tasks.filter(t=>t.HubReview==='Pendiente');
  const progress=el('progress');progress.max=Math.max(1,tasks.length);progress.value=tasks.filter(done).length;progress.setAttribute('aria-label','Progreso del proyecto');
  pane.append(el('h4',c.Título),el('p',(c.Marca||'Sin marca')+' · '+tasks.filter(done).length+' de '+tasks.length+' tareas completadas'),progress);
  for(const name of ['Ficha','Checklist','AI Workspace','Para revisar']){
   const b=button(name==='Para revisar'?name+' ('+review.length+')':name,()=>{if(!leave())return;tab=name;draw()});b.setAttribute('aria-pressed',String(tab===name));tabs.append(b)
  }
  if(tab==='Ficha'){
   const brief=el('textarea');bindDraft(brief,c,'Brief',8000);const l=el('label','¿Qué es?');l.append(brief);
   const steps=el('textarea');steps.placeholder='Una tarea por línea';bindDraft(steps,c,'HubStepsDraft',12000);const sl=el('label','Lo que hay que hacer');sl.append(steps);
   pane.append(l,button('Guardar ficha',()=>{if(patch(c,{Brief:brief.value},'Ficha guardada.'))dirty(brief,false)}),sl,button('Crear checklist',()=>{
    if(brief.value!==(c.Brief||'')&&!patch(c,{Brief:brief.value},'Ficha guardada.'))return;dirty(brief,false);const rawLines=steps.value.split(/\r?\n/).map(clean).filter(Boolean);if(rawLines.length>50||rawLines.some(x=>x.length>240)){say('Usa hasta 50 pasos de 240 caracteres; tu borrador se conserva.');return}const lines=newSteps(steps.value,tasks);if(!lines.length){say('Añade tareas nuevas de hasta 240 caracteres.');return}
    const old=data.Tareas,oldId=c.HubId,had=Object.hasOwn(c,'HubId'),oldDraft=c.HubStepsDraft,hadDraft=Object.hasOwn(c,'HubStepsDraft'),id=c.HubId||crypto.randomUUID();
    const records=lines.map(Título=>({Título,Fecha:'',Prioridad:'Normal',Estado:'Pendiente',Tipo:'Proyecto',HubCampaignId:id,HubTaskId:crypto.randomUUID(),HubOwner:'Dailin'}));
    if(persist(()=>{c.HubId=id;c.HubStepsDraft='';data.Tareas=[...(old||[]),...records]},()=>{if(had)c.HubId=oldId;else delete c.HubId;if(hadDraft)c.HubStepsDraft=oldDraft;else delete c.HubStepsDraft;if(old===undefined)delete data.Tareas;else data.Tareas=old},lines.length+' tareas añadidas.')){try{sessionStorage.setItem('ugc-hub-selection',id)}catch{}dirty(steps,false);tab='Checklist';draw()}
   }),el('p','La ficha y los borradores se guardan al escribir. Crear checklist convierte los pasos en tareas.'));return
  }
  if(tab==='Checklist'){
   if(!tasks.length)pane.append(el('p','Añade pasos desde Ficha.'));
   for(const t of tasks){const a=el('article');a.append(el('h4',t.Título),el('p',[t.Fecha||'Sin fecha',t.Prioridad||'Normal'].join(' · ')));const s=el('select');s.setAttribute('aria-label','Responsable: '+t.Título);for(const name of ['Dailin','ChatGPT','Otro agente'])opt(s,name,name);s.value=t.HubOwner||'Dailin';s.disabled=t.HubReview==='Pendiente'||done(t)||!!t.HubResult||!!t.HubResultDraft;
    s.onchange=()=>{if(!leave()){s.value=t.HubOwner||'Dailin';return}if(!patch(t,{HubOwner:s.value},'Responsable guardado.'))s.value=t.HubOwner||'Dailin';else draw()};
    const check=el('input');check.type='checkbox';check.style.width='auto';check.checked=done(t);check.disabled=t.HubReview==='Pendiente'||(t.HubOwner||'Dailin')!=='Dailin'||!!t.HubResult;const label=el('label',' Completada');label.prepend(check);check.onchange=()=>{if(!leave()){check.checked=done(t);return}if(patch(t,{Estado:check.checked?'Completado':'Pendiente',HubReview:check.checked?'Aprobado':''},'Checklist guardada.'))draw();else check.checked=done(t)};
    const meta=el('details');meta.append(el('summary','Editar tarea y fecha'));const name=el('input');name.value=t.Título||'';name.maxLength=240;const date=el('input');date.type='date';date.value=t.Fecha||'';const priority=el('select');for(const p of ['Alta','Normal','Baja'])opt(priority,p,p);priority.value=['Alta','Normal','Baja'].includes(t.Prioridad)?t.Prioridad:'Normal';for(const [field,title] of [[name,'Tarea'],[date,'Fecha límite'],[priority,'Prioridad']]){const l=el('label',title);l.append(field);field.oninput=()=>dirty(field,true);meta.append(l)}meta.append(button('Guardar ajustes',()=>{if([...drafts].some(x=>![name,date,priority].includes(x))){say('Guarda primero los otros ajustes.');return}const values=taskMetadata(name.value,date.value,priority.value);if(!values){say('Revisa el nombre, fecha y prioridad.');return}if(tasks.some(x=>x!==t&&norm(x.Título)===norm(values.Título))){say('Ya existe una tarea con ese nombre.');return}if(t.HubResult||t.HubResultDraft||done(t))values.Título=t.Título;if(patch(t,values,'Tarea actualizada.')){for(const field of [name,date,priority])dirty(field,false);draw()}}));name.disabled=!!(t.HubResult||t.HubResultDraft||done(t));a.append(s,label,el('p',t.Estado||'Pendiente'),meta);pane.append(a)
   }return
  }
  if(tab==='AI Workspace'){
   pane.append(el('p','Abre ChatGPT con tu cuenta habitual, copia las instrucciones que hayas revisado y pega aquí el resultado. No se envían datos automáticamente ni se ejecuta un agente al asignar una tarea.'));
   const assigned=tasks.filter(t=>t.HubOwner&&t.HubOwner!=='Dailin'&&!done(t)&&t.HubReview!=='Pendiente');
   if(!assigned.length)pane.append(el('p','No hay tareas de IA pendientes.'));
   for(const t of assigned){const a=el('article');a.append(el('h4',t.Título),el('p',t.HubOwner));const req=el('textarea');req.readOnly=true;req.hidden=true;req.setAttribute('aria-label','Instrucciones para el agente');const result=el('textarea');bindDraft(result,t,'HubResultDraft',12000);result.placeholder='Pega aquí el resultado o referencia verificable';result.maxLength=26000;const lab=el('label','Resultado para revisión');lab.append(result);const open=el('a','Abrir ChatGPT');open.href='https://chatgpt.com/';open.target='_blank';open.rel='noopener noreferrer';
    a.append(open,button('Preparar instrucciones',()=>{req.value=workRequest(c,t);req.hidden=false}),button('Copiar instrucciones',async()=>{req.value=workRequest(c,t);req.hidden=false;try{await navigator.clipboard.writeText(req.value);say('Instrucciones copiadas.')}catch{req.focus();req.select();say('Copia las instrucciones seleccionadas.')}}),req,lab,button('Importar respuesta identificada',()=>{const value=importHandoff(result.value,t);if(value===null){say('La respuesta no corresponde a esta tarea y versión, o no tiene el formato esperado. No se ha importado.');return}if(patch(t,{HubResultDraft:value},'Respuesta identificada y guardada como borrador.')){result.value=value;dirty(result,false)}}),button('Enviar a revisión interna',()=>{if(!clean(result.value)){say('Añade un resultado antes de enviarlo.');return}if([...drafts].some(x=>x!==result)){say('Guarda o limpia los otros borradores antes de continuar.');return}const raw=clean(result.value);let value=raw;if(/(?:^```(?:json)?\s*|^\{)/i.test(raw)&&/"handoffId"\s*:/.test(raw)){value=importHandoff(raw,t);if(value===null){say('La identificación de la respuesta no coincide con esta tarea y versión.');return}}if(value.length>12000){say('El resultado supera 12,000 caracteres. Reduce el texto o usa una referencia.');return}const change=reviewPatch(t,'submit',value);if(change&&patch(t,{...change,HubResultDraft:''},'Resultado registrado para revisión.')){dirty(result,false);tab='Para revisar';draw()}}));pane.append(a)
   }return
  }
  if(!review.length)pane.append(el('p','No hay resultados pendientes de aprobación.'));
  for(const t of review){const a=el('article');a.append(el('h4',t.Título),el('p',t.HubResult||''));const feedback=el('textarea');feedback.placeholder='Indica qué debe cambiar';bindDraft(feedback,t,'HubFeedbackDraft',4000);const lab=el('label','Comentarios');lab.append(feedback);
   a.append(lab,button('Aprobar resultado',()=>{if([...drafts].some(x=>x!==feedback)){say('Guarda o limpia los otros borradores antes de continuar.');return}if(!confirm('¿Aprobar este resultado interno? No se enviará al cliente.'))return;const change=reviewPatch(t,'approve',feedback.value);if(change&&patch(t,{...change,HubFeedbackDraft:''},'Resultado aprobado.')){dirty(feedback,false);draw()}}),button('Solicitar cambios',()=>{if(!clean(feedback.value)){say('Escribe los cambios solicitados.');return}if([...drafts].some(x=>x!==feedback)){say('Guarda o limpia los otros borradores antes de continuar.');return}const change=reviewPatch(t,'changes',feedback.value);if(change&&patch(t,{...change,HubFeedbackDraft:''},'Cambios registrados.')){dirty(feedback,false);draw()}}));pane.append(a)
  }
  for(const t of tasks.filter(t=>Array.isArray(t.HubHistory)&&t.HubHistory.length)){const a=el('details');a.append(el('summary','Historial · '+t.Título));for(const event of t.HubHistory){const labels={submit:'Resultado recibido',approve:'Aprobado',changes:'Cambios solicitados'};a.append(el('h4',(labels[event.action]||event.action)+' · V'+event.version),el('p',event.at+' · '+event.owner),el('p',event.text||'Sin comentario'))}pane.append(a)}
 }
 let previous=selector.value;selector.onchange=()=>{if(!leave()){selector.value=previous;return}const c=selected();if(c&&!ensureProject(c)){selector.value=previous;return}previous=selector.value;rememberProject(c);tab='Ficha';draw()};draw();return box;
}
