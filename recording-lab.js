export const recordingDrills=[
 ['talking','Talking head','Coloca el iPhone a la altura de los ojos, luz frontal suave y fondo limpio. Mira al lente. Graba tres versiones con energía distinta.','If you are juggling too many tools, here is a simpler workflow to try.',['Plano medio frente a cámara','Detalle de la herramienta','Regreso a cámara con CTA']],
 ['demo','Product demo','Activa No molestar y usa datos ficticios. Graba la pantalla vertical, amplía solo lo necesario y muestra un resultado real.','Let me show you how to create your first project in three steps.',['Pantalla inicial','Acción principal','Resultado verificable']],
 ['broll','B-roll + voice-over','Graba clips estables de cinco segundos. Varía perspectiva y distancia; graba la narración en un espacio silencioso.','Here is what my creative workflow looks like behind the scenes.',['Plano general del escritorio','Detalle de manos','POV del dispositivo','Plano final del resultado']],
 ['problem','Problem–solution','Representa una dificultad real sin exagerar. Enseña el flujo anterior y el nuevo, explicando el beneficio.','I used to switch between different tools. Here is one alternative.',['Situación inicial','Demostración','Beneficio','CTA']],
 ['cinematic','Cinematic tech','Limpia el dispositivo, controla reflejos y usa movimiento suave. Evita efectos que oculten la interfaz.','A closer look at a tool designed for creative workflows.',['Plano de presentación','Detalle de textura','Movimiento lateral','Pantalla en uso']],
 ['pitch','English camera practice','Lee despacio, marca pausas y graba tres tomas. Prioriza claridad sobre acento perfecto.','Hi, I am a tech UGC creator. I turn complex digital tools into clear, relatable product stories.',['Presentación','Propuesta de valor','Cierre natural']]
];
export const qualityChecks=['Lente limpia y encuadre estable','Luz uniforme sin reflejos','Audio claro sin ruido dominante','Hook y beneficio comprensibles','Interfaz y subtítulos legibles','Sin datos privados ni afirmaciones falsas','Música y materiales con permisos adecuados','CTA natural y exportación vertical revisada'];
export function mountRecordingLab(view,data,save,loadScript){
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const root=make('section');root.setAttribute('aria-label','Recording Lab');view.append(root);
 const key='Recording Lab';const rows=()=>Array.isArray(data[key])?data[key]:[];
 const persist=(id,patch)=>{const before=data[key];const next={...rows().find(x=>x.id===id),id,...patch};data[key]=[...rows().filter(x=>x.id!==id),next];if(!save()){if(before===undefined)delete data[key];else data[key]=before;return false}return true};
 let active=recordingDrills[0][0];
 const draw=()=>{root.replaceChildren();root.append(make('h2','Recording Lab'),make('p','Practica con tu iPhone o iPad. Graba con la cámara del dispositivo; este laboratorio no activa la cámara ni publica contenido.'));
 const pick=make('select');pick.setAttribute('aria-label','Práctica de grabación');for(const [id,title] of recordingDrills){const o=make('option',title);o.value=id;pick.append(o)}pick.value=active;pick.onchange=()=>{active=pick.value;draw()};root.append(pick);
 const [id,title,guide,script,shots]=recordingDrills.find(x=>x[0]===active);const record=rows().find(x=>x.id===id)||{};
 root.append(make('h3',title),make('p',guide),make('h3','Shot list'));const list=make('ol');shots.forEach(s=>list.append(make('li',s)));root.append(list,make('h3','Guion de práctica EN'),make('p',script));
 const use=make('button','Practicar este guion en teleprompter');use.type='button';use.onclick=()=>loadScript(script);root.append(use,make('h3','Control de calidad'));
 const status=make('p');status.setAttribute('role','status');const score=make('p');const checks=new Set(record.checks||[]);const inputs=[];
 const refresh=()=>{score.textContent=checks.size+' de '+qualityChecks.length+' criterios revisados'};
 qualityChecks.forEach((q,i)=>{const label=make('label');label.style.cssText='display:flex;align-items:center;gap:10px';const input=make('input');input.type='checkbox';input.style.cssText='width:22px;height:22px;flex:none';input.checked=checks.has(i);input.onchange=()=>{if(input.checked)checks.add(i);else checks.delete(i);if(!persist(id,{checks:[...checks]})){if(input.checked)checks.delete(i);else checks.add(i);input.checked=checks.has(i);status.textContent='No se pudo guardar.'}else status.textContent='Guardado local.';refresh()};inputs.push(input);label.append(input,make('span',q));root.append(label)});
 const notes=make('textarea');notes.setAttribute('aria-label','Autoevaluación de grabación');notes.placeholder='Qué salió bien, qué repetir y referencia privada del clip';notes.value=record.notes||'';notes.oninput=()=>{status.textContent=persist(id,{notes:notes.value})?'Guardado local.':'No se pudo guardar.'};root.append(score,notes,status);refresh();
 };draw();
}
