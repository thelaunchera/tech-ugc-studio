import {listSkills,makeProduction} from './video-skills.js?v=1';
export const practiceRoutes=[
  {
    "id": "first-video",
    "title": "01 · Graba tu primer UGC",
    "goal": "Un video vertical de 20–30 segundos con audio limpio y una idea clara.",
    "steps": [
      [
        "talking-head",
        "Graba un hook y una explicación de 10 segundos.",
        "Comprueba audio, luz y mirada a cámara."
      ],
      [
        "cinematic-lifestyle",
        "Graba una rutina real con cinco encuadres distintos.",
        "Revisa continuidad, exposición y cortes."
      ],
      [
        "product-demo",
        "Edita una demostración breve con una característica verificable.",
        "Exporta vertical y comprueba que el CTA sea legible."
      ]
    ]
  },
  {
    "id": "beauty-portfolio",
    "title": "02 · Beauty & Product Portfolio",
    "goal": "Una muestra de belleza y una serie de fotografías de producto.",
    "steps": [
      [
        "beauty",
        "Graba textura, aplicación y envase con luz suave.",
        "No uses filtros que alteren el resultado."
      ],
      [
        "photo-campaign",
        "Prepara cinco composiciones de producto con una paleta propia.",
        "Revisa color, enfoque, etiqueta y recorte."
      ],
      [
        "unboxing",
        "Graba una apertura con sonido original y planos de detalle.",
        "Comprueba continuidad y ausencia de ruido molesto."
      ]
    ]
  },
  {
    "id": "tech-ads",
    "title": "03 · Tech UGC & anuncios",
    "goal": "Un tutorial de aplicación y una pieza problem–solution.",
    "steps": [
      [
        "tech-app",
        "Captura un flujo real de tres pasos usando datos de demostración.",
        "Oculta datos privados y verifica el resultado."
      ],
      [
        "problem-solution",
        "Escribe dos hooks y graba un problema y su solución real.",
        "No prometas resultados sin evidencia."
      ],
      [
        "talking-head",
        "Graba una variante en inglés y compara los primeros tres segundos.",
        "Evalúa claridad y ritmo, sin inventar métricas."
      ]
    ]
  },
  {
    "id": "ai-director",
    "title": "04 · AI Creative Director",
    "goal": "Una campaña conceptual con identidad visual y coherencia entre piezas.",
    "steps": [
      [
        "creative-direction",
        "Define objetivo, audiencia, concepto, paleta y referencias autorizadas.",
        "Revisa que cada decisión responda al brief."
      ],
      [
        "ai-campaign",
        "Prepara cinco prompts de escenas y sus movimientos.",
        "Comprueba forma, etiqueta, iluminación y continuidad."
      ],
      [
        "photo-campaign",
        "Selecciona y revisa tres imágenes finales del concepto.",
        "Identifica muestras conceptuales y respeta derechos."
      ]
    ]
  },
  {
    "id": "client-ready",
    "title": "05 · Client-ready workflow",
    "goal": "Simular una entrega profesional completa, sin contactar marcas automáticamente.",
    "steps": [
      [
        "creative-direction",
        "Crea un brief de práctica dentro de Campañas.",
        "Define entregables, fechas y derechos."
      ],
      [
        "product-demo",
        "Prepara una versión de revisión con nombre claro.",
        "Verifica resolución, audio y requisitos."
      ],
      [
        "client-delivery",
        "Simula revisión, feedback y aprobación; usa enlaces privados si tienes archivos.",
        "No registres una aprobación real sin confirmación del cliente."
      ]
    ]
  }
];
const rows=data=>Array.isArray(data.AcademyPractice)?data.AcademyPractice:[];
export const practiceKey=(route,index)=>route.id+':'+index;
export function routeProgress(route,data){const done=route.steps.filter((_,i)=>rows(data).some(r=>r.id===practiceKey(route,i)&&r.completed===true&&String(r.evidence||'').trim())).length;return {done,total:route.steps.length,percent:Math.round(done/route.steps.length*100)}}
export function updatePractice(data,route,index,evidence,completed){if(!Number.isInteger(index)||index<0||index>=route.steps.length)throw Error('Ejercicio inválido.');const text=String(evidence||'').trim();if(text.length>1500)throw Error('La evidencia supera el límite.');if(completed&&!text)throw Error('Describe el ejercicio realizado antes de completarlo.');const id=practiceKey(route,index);return [...rows(data).filter(r=>r.id!==id),{id,evidence:text,completed:Boolean(completed)}]}
export function practiceDraft(data,route,index,evidence){const previous=rows(data).find(r=>r.id===practiceKey(route,index));const unchanged=String(previous?.evidence||'').trim()===String(evidence||'').trim();return updatePractice(data,route,index,evidence,Boolean(previous?.completed&&unchanged))}
export function practiceResume(data,route,index){if(!Number.isInteger(index)||index<0||index>=route.steps.length)throw Error('Ejercicio inválido.');return [...rows(data).filter(r=>r.id!=='__resume'),{id:'__resume',route:route.id,index}]}
export function resumeIndex(data,route){const resume=rows(data).find(r=>r.id==='__resume');if(resume?.route===route.id&&Number.isInteger(resume.index)&&resume.index>=0&&resume.index<route.steps.length)return resume.index;const next=route.steps.findIndex((_,i)=>!rows(data).some(x=>x.id===practiceKey(route,i)&&x.completed));return Math.max(0,next)}
export function practiceProject(route,index,skill){if(route.steps[index]?.[0]!==skill.id)throw Error('Skill no corresponde al ejercicio.');return {...makeProduction(skill,'Práctica · '+route.title+' · '+(index+1)),AcademyPracticeId:practiceKey(route,index),AcademyPracticeTask:route.steps[index][1],AcademyPracticeReview:route.steps[index][2]}}
export function mountAcademyPractice(root,{data,save,navigate,onDirty=()=>{},canLeave=()=>true}){const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};const section=el('section');section.className='vault-panel';section.append(el('h2','Creator Academy Pro'),el('p','Cinco rutas de práctica · 15 ejercicios · aprende creando muestras reales. Los resultados son de autoevaluación, no certificaciones externas.'));const picker=el('select');picker.setAttribute('aria-label','Ruta de aprendizaje');for(const r of practiceRoutes){const o=el('option',r.title);o.value=r.id;picker.append(o)}const resume=rows(data).find(r=>r.id==='__resume')?.route;picker.value=practiceRoutes.some(r=>r.id===resume)?resume:practiceRoutes[0].id;const total=el('p'),body=el('div'),status=el('p');status.setAttribute('role','status');section.append(total,picker,body,status);root.append(section);const pending=new Set();const mark=(id,value)=>{if(value)pending.add(id);else pending.delete(id);onDirty(pending.size>0)};const persist=(key,next)=>{const old=data[key];data[key]=next;try{if(save())return true}catch{}if(old===undefined)delete data[key];else data[key]=old;status.textContent='No se pudo guardar.';return false};const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};const refreshTotal=()=>{const complete=practiceRoutes.reduce((n,r)=>n+routeProgress(r,data).done,0);total.textContent=complete+' de 15 ejercicios completados';};function draw(){refreshTotal();body.replaceChildren();const route=practiceRoutes.find(r=>r.id===picker.value)||practiceRoutes[0];const progress=el('progress');progress.max=route.steps.length;progress.value=routeProgress(route,data).done;progress.style.width='100%';progress.setAttribute('aria-label','Progreso de la ruta');body.append(el('h3',route.title),el('p',route.goal),progress);for(const [i,[skillId,task,review]] of route.steps.entries()){const skill=listSkills(data).find(s=>s.id===skillId);const id=practiceKey(route,i);const current=()=>rows(data).find(x=>x.id===id)||{};const d=el('details');d.open=i===resumeIndex(data,route);const heading=el('summary',(current().completed?'✓ ':'')+(i+1)+'. '+(skill?.title||skillId));d.append(heading,el('p',task),el('p','Autoevaluación: '+review));if(skill){const guide=el('details');guide.append(el('summary','Método y guion de la skill'),el('p',skill.setup),el('p',skill.script),el('p',skill.edit));const shots=el('ol');for(const s of skill.shots)shots.append(el('li',s));guide.append(shots);d.append(guide);const project=button('Crear práctica en Producción',()=>{const old=Array.isArray(data.Producción)?data.Producción:[];if(old.some(p=>p.AcademyPracticeId===id)){status.textContent='Ya existe esta práctica. Abre Producción para continuar.';return}if(persist('Producción',[...old,practiceProject(route,i,skill)]))status.textContent='Práctica creada en Producción.'});d.append(project,button('Abrir Producción',()=>navigate('Producción')))}else d.append(el('p','La skill está archivada. Puedes realizar el ejercicio con tus propios recursos.'));const evidence=el('textarea');evidence.maxLength=1500;evidence.value=current().evidence||'';evidence.placeholder='Describe lo que grabaste, editaste o aprendiste. Puedes pegar una referencia privada.';evidence.setAttribute('aria-label','Evidencia '+id);const saveEvidence=(completed,automatic=false)=>{try{const next=automatic?practiceDraft(data,route,i,evidence.value):updatePractice(data,route,i,evidence.value,completed);const withResume=[...next.filter(r=>r.id!=='__resume'),{id:'__resume',route:route.id,index:i}];if(persist('AcademyPractice',withResume)){mark(id,false);const done=current().completed===true;heading.textContent=(done?'✓ ':'')+(i+1)+'. '+(skill?.title||skillId);progress.value=routeProgress(route,data).done;refreshTotal();status.textContent=done?'Ejercicio completado.':'Borrador guardado en este dispositivo.';return true}mark(id,true)}catch(e){mark(id,true);status.textContent=e.message}return false};evidence.oninput=()=>{mark(id,true);saveEvidence(false,true)};evidence.onfocus=()=>{if(!pending.size&&resumeIndex(data,route)!==i)persist('AcademyPractice',practiceResume(data,route,i))};d.append(evidence,button('Guardar evidencia',()=>saveEvidence(false)),button('Completar ejercicio',()=>saveEvidence(true)),button('Abrir Video Skills',()=>navigate('Video Skills')));body.append(d)}}picker.onchange=()=>{const next=picker.value;if(pending.size&&!canLeave()){picker.value=rows(data).find(r=>r.id==='__resume')?.route||practiceRoutes[0].id;return}if(persist('AcademyPractice',[...rows(data).filter(r=>r.id!=='__resume'),{id:'__resume',route:next}])){pending.clear();onDirty(false);draw()}else picker.value=rows(data).find(r=>r.id==='__resume')?.route||practiceRoutes[0].id};draw();return section}
