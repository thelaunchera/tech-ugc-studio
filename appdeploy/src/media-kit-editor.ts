import {api} from '@appdeploy/client';
type Profile=Record<string,string|boolean>;
const el=(tag:string,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
const fields:[string,string,boolean][]=[
 ['formats','Servicios y formatos (EN)',true],['rates','Rate Card privado (EN)',true],
 ['terms','Derechos de uso y condiciones (EN)',true],
 ['stats','Métricas verificables (EN)',true],['statsPeriod','Período de las métricas',false]
];
export async function renderMediaKit(root:HTMLElement):Promise<void>{
 const panel=el('section');panel.className='tool-panel';
 panel.append(el('h2','Media Kit editable'),el('p','Edita tus servicios, condiciones y Rate Card privado. Las tarifas nunca se incluyen en el Media Kit público. Guardar no publica los cambios: revisa y publica una versión desde Portfolio.'));
 const status=el('p','Cargando Media Kit…');status.setAttribute('role','status');panel.append(status);root.append(panel);
 try{
  const res=await api.get('/api/portfolio/config');
  const profile=res.data.profile as Profile;profile.showRates=false;let revision=Number(res.data.revision)||0;
  status.textContent='';
  const form=el('form') as HTMLFormElement;form.className='media-kit-editor';
  const essentials=el('section');essentials.className='media-kit-essentials';
  essentials.append(el('h3','Lo esencial'),el('p','Estos son los dos apartados que más consultarás al preparar propuestas para marcas.'));
  const advanced=el('details');advanced.className='media-kit-advanced';
  advanced.append(el('summary','Condiciones, derechos de uso y estadísticas'),el('p','Solo completa estos apartados cuando tengas información real que mostrar.'));
  for(const [key,label,long] of fields){
   const wrap=el('label',label);
   const control=el(long?'textarea':'input') as HTMLInputElement|HTMLTextAreaElement;
   control.name=key;control.value=String(profile[key]||'');
   control.oninput=()=>{profile[key]=control.value};
   wrap.append(control);
   if(key==='formats'||key==='rates')essentials.append(wrap);else advanced.append(wrap);
  }
  form.append(essentials,advanced);
  const visible=el('fieldset');visible.append(el('legend','Visibilidad después de publicar'));
  for(const [key,label] of [
   ['showMediaKit','Mostrar Media Kit público'],
   
   ['showStats','Mostrar estadísticas']
  ]){
   const wrap=el('label');
   const check=el('input') as HTMLInputElement;check.type='checkbox';check.checked=profile[key]===true;
   check.onchange=()=>{profile[key]=check.checked};
   wrap.append(check,document.createTextNode(label));visible.append(wrap);
  }
  form.append(visible);
  const preview=el('details');preview.className='media-kit-preview';
  preview.append(el('summary','Ver resumen del Media Kit antes de guardar'));
  const summary=el('div');summary.className='media-kit-preview-body';preview.append(summary);
  const updateSummary=()=>{
    summary.replaceChildren();
    for(const [key,label] of [['formats','Services & formats'],['rates','Private Rate Card — not published'],['terms','Terms'],['stats','Metrics']] as const){
      if(key==='stats'&&!profile.showStats)continue;
      const piece=el('section');piece.append(el('h4',label),el('p',String(profile[key]||'Sin completar')));summary.append(piece);
    }
    summary.append(el('p','Esta vista es privada. Publicar se hace en el último paso del Portfolio.'));
  };
  form.addEventListener('input',updateSummary);
  form.addEventListener('change',updateSummary);
  form.append(preview);updateSummary();
  const save=el('button','Guardar Media Kit privado');save.type='submit';save.className='primary';
  form.append(save);
  form.onsubmit=async event=>{
   event.preventDefault();save.disabled=true;
   try{
    const result=await api.put('/api/portfolio/config',{profile,revision});
    revision=result.data.revision;status.textContent='Media Kit guardado como borrador privado. Publícalo desde Portfolio cuando lo apruebes.';
   }catch(err){status.textContent='No se pudo guardar: '+String(err)}
   finally{save.disabled=false}
  };
  panel.append(form);
  const hint=el('p','No publiques estadísticas sin evidencia o cifras de ejemplo como si fueran resultados reales.');
  hint.className='muted';panel.append(hint);
 }catch(err){status.textContent='No se pudo abrir Media Kit: '+String(err)}
}
