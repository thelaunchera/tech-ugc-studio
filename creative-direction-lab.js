export const creativeGuides=[
 ['Editorial tech','Luz suave, espacio negativo, composición limpia y detalles de producto.','Crea un anuncio donde el producto sea protagonista, sin adornos innecesarios.'],
 ['Authentic lifestyle','Luz natural, acciones cotidianas, textura y perspectiva humana.','Integra una herramienta en una rutina real.'],
 ['Performance creative','Gancho visual inmediato, problema reconocible, prueba clara y CTA.','Diseña tres aperturas para la misma demostración.'],
 ['Product storytelling','Contexto, acción, transformación verificable y cierre.','Explica una funcionalidad mediante una historia de tres escenas.']
];
export const defaultPalette=['#FAF8F3','#191919','#BED6EC','#F2D85B'];
export function mountCreativeDirection(view,data,save){
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const btn=(text,fn)=>{const n=make('button',text);n.type='button';n.onclick=fn;return n};
 const key='Creative Direction Lab';const rows=()=>Array.isArray(data[key])?data[key]:[];
 const root=make('section');root.setAttribute('aria-label','Creative Direction Lab');view.append(root);
 let active=rows()[0]?.id||null;
 const commit=next=>{const before=data[key];data[key]=next;if(!save()){if(before===undefined)delete data[key];else data[key]=before;return false}return true};
 const patch=(id,changes)=>commit(rows().map(r=>r.id===id?{...r,...changes}:r));
 const draw=()=>{root.replaceChildren();root.append(make('h2','Creative Direction Lab'),make('p','Desarrolla conceptos, referencias visuales y storyboards privados. No se publican automáticamente.'));
 const guides=make('details');guides.append(make('summary','Clases de dirección de arte'));for(const [title,lesson,task] of creativeGuides){guides.append(make('h3',title),make('p',lesson),make('p','Ejercicio: '+task))}root.append(guides);
 const status=make('p');status.setAttribute('role','status');
 const add=btn('Nuevo concepto creativo',()=>{const id=crypto.randomUUID();const next={id,title:'Nuevo concepto',palette:[...defaultPalette],scenes:[{visual:'',audio:'',duration:'3'}]};if(commit([...rows(),next])){active=id;draw()}else status.textContent='No se pudo guardar.'});root.append(add);
 if(!rows().length){root.append(make('p','Crea tu primer concepto para empezar.'),status);return}
 const pick=make('select');pick.setAttribute('aria-label','Concepto creativo');for(const r of rows()){const o=make('option',r.title||'Sin título');o.value=r.id;pick.append(o)}if(!rows().some(r=>r.id===active))active=rows()[0].id;pick.value=active;pick.onchange=()=>{active=pick.value;draw()};root.append(pick);
 const id=active,record=()=>rows().find(r=>r.id===id);
 const persist=changes=>{const ok=patch(id,changes);status.textContent=ok?'Guardado local. Sincronización según tu configuración.':'No se pudo guardar.';return ok};
 const field=(label,key,multi=true)=>{const wrap=make('label',label);const input=make(multi?'textarea':'input');input.setAttribute('aria-label',label);input.value=record()[key]||'';input.oninput=()=>{if(persist({[key]:input.value})&&key==='title'){const option=Array.from(pick.options).find(o=>o.value===id);if(option)option.textContent=input.value||'Sin título'}};wrap.append(input);root.append(wrap)};
 root.append(make('h3','Creative brief'));field('Nombre del concepto','title',false);field('Marca o producto','product',false);field('Audiencia y problema','audience');field('Objetivo y mensaje principal','objective');field('Concepto visual, luz y composición','art');field('Hook y CTA','hook');field('Referencias visuales y derechos de uso','references');
 root.append(make('h3','Moodboard · paleta y referencias'),make('p','Define cuatro colores y registra referencias de tu biblioteca. No se importan imágenes automáticamente.'));
 const palette=make('div');palette.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';for(let i=0;i<4;i++){const wrap=make('label','Color '+(i+1));const input=make('input');input.type='color';input.setAttribute('aria-label','Color '+(i+1));input.value=record().palette?.[i]||defaultPalette[i];input.style.cssText='height:48px;width:100%';input.oninput=()=>{const colors=[...(record().palette||defaultPalette)];colors[i]=input.value;if(!persist({palette:colors}))input.value=record().palette?.[i]||defaultPalette[i]};wrap.append(input);palette.append(wrap)}root.append(palette);
 root.append(make('h3','Storyboard'),make('p','Describe cada escena: imagen, acción, sonido y duración.'));const scenes=record().scenes||[];const total=make('p');const refresh=()=>{total.textContent='Duración estimada: '+(record().scenes||[]).reduce((sum,s)=>sum+Math.max(0,Number(s.duration)||0),0)+' s'};
 scenes.forEach((scene,i)=>{const card=make('article');card.append(make('h4','Escena '+(i+1)));for(const [label,k] of [['Visual / acción','visual'],['Audio / narración','audio'],['Duración (segundos)','duration']]){const wrap=make('label',label);const input=make(k==='duration'?'input':'textarea');input.setAttribute('aria-label',label+' '+(i+1));if(k==='duration'){input.type='number';input.min='0';input.max='600'}input.value=scene[k]||'';input.oninput=()=>{const current=record().scenes.map((s,j)=>j===i?{...s,[k]:input.value}:s);if(persist({scenes:current}))refresh()};wrap.append(input);card.append(wrap)}card.append(btn('Eliminar escena '+(i+1),()=>{if(persist({scenes:record().scenes.filter((_,j)=>j!==i)}))draw()}));root.append(card)});
 root.append(btn('Añadir escena',()=>{if(persist({scenes:[...(record().scenes||[]),{visual:'',audio:'',duration:'3'}]}))draw()}),total,status);refresh();
 };draw();
}
