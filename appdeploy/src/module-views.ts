import { api } from '@appdeploy/client';
import { renderPromptLibrary } from './prompt-library-ui';
type Row=Record<string,string>;
const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n};
const norm=(value:string)=>value.trim().toLocaleLowerCase();
const dollars=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value);
function note(root:HTMLElement,title:string,text:string){
 const panel=el('section');panel.className='overview';
 panel.append(el('h2',title),el('p',text));root.append(panel);
}
function quickRow(root:HTMLElement,records:Row[],format:(r:Row)=>string){
 for(const item of records){
  const p=el('p',format(item));p.className='overview-item';root.append(p);
 }
}
function calendar(root:HTMLElement,records:Row[],edit?:(r:Row)=>void){
 const panel=el('section');panel.className='overview';panel.append(el('h2','Calendario editorial'));
 const dated=records.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.Fecha||''));
 const toolbar=el('div');toolbar.className='calendar-toolbar';
 const prev=el('button','‹');prev.setAttribute('aria-label','Mes anterior');
 const month=el('input') as HTMLInputElement;month.type='month';month.value=new Date().toISOString().slice(0,7);
 month.setAttribute('aria-label','Mes del calendario');
 const next=el('button','›');next.setAttribute('aria-label','Mes siguiente');
 const move=(step:number)=>{
  const [year,m]=month.value.split('-').map(Number);
  const date=new Date(Date.UTC(year,m-1+step,1));
  month.value=date.toISOString().slice(0,7);draw();
 };
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);month.onchange=()=>draw();
 toolbar.append(prev,month,next);panel.append(toolbar);
 const weekdays=el('div');weekdays.className='calendar-weekdays';
 for(const label of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'])weekdays.append(el('strong',label));
 panel.append(weekdays);
 const grid=el('div');grid.className='calendar-month';panel.append(grid);
 const extra=el('div');panel.append(extra);
 function draw(){
  grid.replaceChildren();extra.replaceChildren();
  if(!/^\d{4}-\d{2}$/.test(month.value))return;
  const [year,m]=month.value.split('-').map(Number);
  const first=(new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7;
  const days=new Date(Date.UTC(year,m,0)).getUTCDate();
  for(let i=0;i<first;i++)grid.append(el('div'));
  for(let day=1;day<=days;day++){
   const date=month.value+'-'+String(day).padStart(2,'0');
   const cell=el('div');cell.className='calendar-day';cell.append(el('strong',String(day)));
   for(const item of dated.filter(r=>r.Fecha===date)){
    const b=el('button',item.Tema||item.Título||'Publicación');b.className='calendar-event';
    b.title=[item['Hora ET'],item.Plataforma,item.Estado].filter(Boolean).join(' · ');
    if(edit)b.onclick=()=>edit(item);else b.disabled=true;
    cell.append(b);
   }
   grid.append(cell);
  }
  const undated=records.filter(r=>!dated.includes(r));
  if(undated.length){
   extra.append(el('h3','Sin fecha asignada · '+undated.length));
   quickRow(extra,undated,r=>r.Tema||r.Título||'Sin título');
  }
 }
 draw();
 root.append(panel);
}
function board(root:HTMLElement,module:string,records:Row[],edit?:(r:Row)=>void,onRefresh?:()=>Promise<void>){
 const panel=el('section');panel.className='overview';panel.append(el('h2',module==='Producción'?'Tablero de producción':'Seguimiento de '+module));
 const all=module==='Producción'?['Idea','Guion','Grabación','Edición','Revisión','Listo','Publicado']
 :module==='Campañas'?['Propuesta','Negociación','Confirmada','Producción','Entregada','Cerrada']
 :['Pendiente','En preparación','En revisión','Enviado','Aprobado'];
 const extra=records.map(x=>x.Estado||'Sin estado').filter(x=>!all.includes(x));
 const statuses=[...new Set([...all,...extra])];
 const columns=el('div');columns.className='status-board';
 const currentStatus=(item:Row)=>item.Estado||'Sin estado';
 for(const status of statuses){
  const items=records.filter(r=>currentStatus(r)===status);
  const lane=el('section');lane.className='status-lane';
  lane.append(el('h3',status+' · '+items.length));
  for(const item of items){
   const tile=el('article');tile.className='status-item';
   const title=el('button',item.Título||'Sin título');title.className='status-title';
   title.onclick=()=>edit?.(item);tile.append(title);
   const select=el('select') as HTMLSelectElement;
   select.setAttribute('aria-label','Cambiar estado de '+(item.Título||'registro'));
   for(const option of statuses)select.append(new Option(option,option));
   select.value=status;
   select.onchange=async()=>{
    const desired=select.value;
    if(!item.id){select.value=status;return}
    select.disabled=true;
    try{
     const values=Object.fromEntries(Object.entries(item).filter(([k])=>k!=='id'));
     values.Estado=desired;
     await api.put('/api/records/'+encodeURIComponent(item.id),{module,values});
     if(onRefresh)await onRefresh();else item.Estado=desired;
    }catch(err){select.value=status;alert('No se pudo guardar el nuevo estado: '+String(err))}
    finally{select.disabled=false}
   };
   tile.append(select);lane.append(tile);
  }
  columns.append(lane);
 }
 panel.append(columns);root.append(panel);
}
function analytics(root:HTMLElement,records:Row[]){
 const panel=el('section');panel.className='overview';
 panel.append(el('h2','Analytics · rendimiento registrado'));
 if(!records.length){panel.append(el('p','Aún no hay métricas registradas. Añade datos reales con fecha, plataforma y publicación. No se importan automáticamente de redes sociales.'));root.append(panel);return}
 const metrics=[['Visualizaciones','Visualizaciones'],['Guardados','Guardados'],['Compartidos','Compartidos'],['Consultas','Consultas'],['Colaboraciones','Colaboraciones']];
 const summary=el('div');summary.className='analytics-summary';
 for(const [field,label] of metrics){
  const total=records.reduce((n,r)=>n+(Number(r[field])||0),0);
  const card=el('article');card.append(el('span',label),el('strong',total.toLocaleString('en-US')));summary.append(card);
 }
 panel.append(summary);
 const groups=new Map<string,number>();
 for(const row of records){
  const key=row.Plataforma||'Sin plataforma';
  groups.set(key,(groups.get(key)||0)+(Number(row.Visualizaciones)||0));
 }
 const highest=Math.max(1,...groups.values());
 const chart=el('div');chart.className='analytics-bars';
 for(const [platform,value] of groups){
  const entry=el('div');entry.className='analytics-bar-row';
  entry.append(el('span',platform));
  const bar=el('div');bar.className='analytics-bar-rail';
  const fill=el('div');fill.className='analytics-bar-fill';fill.style.width=Math.max(0,value/highest*100)+'%';
  bar.append(fill);
  entry.append(bar,el('strong',value.toLocaleString('en-US')));chart.append(entry);
 }
 panel.append(chart);root.append(panel);
}
function income(root:HTMLElement,records:Row[]){
 const money=(r:Row,k:string)=>Number(r[k]||0)||0;
 const gross=records.reduce((s,r)=>s+money(r,'Importe USD')+money(r,'Extras USD'),0);
 const paid=records.filter(r=>['Cobrado','Pagado','Paid','Received'].includes(r.Estado||''));
 const received=paid.reduce((s,r)=>s+money(r,'Importe USD')+money(r,'Extras USD'),0);
 const costs=records.reduce((s,r)=>s+money(r,'Gastos USD'),0);
 const p=el('section');p.className='overview';p.append(el('h2','Ingresos · resumen'));
 const grid=el('div');grid.className='analytics-summary';
 for(const [label,value] of [['Ingresos previstos',gross],['Cobrado registrado',received],['Gastos',costs],['Neto estimado',received-costs]] as [string,number][]){
  const card=el('article');card.append(el('span',label),el('strong',dollars(value)));grid.append(card);
 }
 p.append(grid,el('p','Solo se usan los datos que registras en este Studio. No equivale a facturación bancaria ni confirma pagos de Stripe.'));root.append(p);
}
function prompts(root:HTMLElement,records:Row[]){
 const panel=el('section');panel.className='overview';panel.append(el('h2','Biblioteca de prompts · '+records.length));
 const filters=el('select') as HTMLSelectElement;filters.append(new Option('Todas las categorías',''));
 const cats=[...new Set(records.map(r=>r.Categoría).filter(Boolean))].sort();
 for(const cat of cats)filters.append(new Option(cat,cat));
 const gallery=el('div');gallery.className='prompt-gallery';
 const show=()=>{
  gallery.replaceChildren();
  const selected=records.filter(r=>!filters.value||r.Categoría===filters.value);
  for(const r of selected){
   const card=el('article');card.className='prompt-tile';
   card.append(el('h3',r.Título||'Prompt'));
   if(r['Imagen de muestra']&&/^https:\/\//.test(r['Imagen de muestra'])){
    const img=el('img') as HTMLImageElement;img.src=r['Imagen de muestra'];img.alt='Referencia visual de '+(r.Título||'prompt');img.loading='lazy';card.append(img);
   }
   if(r.Prompt){
    const copy=el('button','Copiar prompt');copy.onclick=async()=>{
     try{await navigator.clipboard.writeText(r.Prompt);copy.textContent='Copiado';}
     catch{const input=el('textarea',r.Prompt) as HTMLTextAreaElement;card.append(input);input.select()}
    };
    card.append(copy);
   }gallery.append(card);
  }
  if(!selected.length)gallery.append(el('p','No hay prompts para este filtro.'));
 };
 filters.onchange=show;panel.append(filters,gallery);show();root.append(panel);
}
export function renderModuleOverview(root:HTMLElement,module:string,records:Row[],edit?:(row:Row)=>void,onRefresh?:()=>Promise<void>){
 if(module==='Calendario')calendar(root,records,edit);
 else if(['Producción','Campañas','Entregas'].includes(module))board(root,module,records,edit,onRefresh);
 else if(module==='Analytics')analytics(root,records);
 else if(module==='Ingresos')income(root,records);
 else if(module==='Prompts')renderPromptLibrary(root,records,edit,onRefresh);
 else if(module==='Inquiries'){
  const pending=records.filter(r=>['','Nueva','New','Pendiente'].includes(r.Estado||'')).length;
  note(root,'Inquiries · bandeja privada',records.length+' solicitudes · '+pending+' pendientes. El formulario del portfolio publicado recibe solicitudes reales después de su aprobación.');
 }else if(module==='Tendencias')note(root,'Tendencias · investigación','Las fuentes incluidas en GitHub son referencias para investigar, no tendencias verificadas ni noticias automáticas.');
 else if(module==='Oportunidades')note(root,'Oportunidades · directorio','Las marcas y plataformas del contenido inicial son ejemplos de investigación; verifica los requisitos y la compensación antes de contactar.');
}
