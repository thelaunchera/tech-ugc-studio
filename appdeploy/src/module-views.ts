type Item = Record<string,string>;
const el=(tag:string,txt='')=>{const x=document.createElement(tag);x.textContent=txt;return x};
function group(parent:HTMLElement,title:string,records:Item[],line:(r:Item)=>string){
  const card=el('section');card.className='overview-card';card.append(el('h3',title+' · '+records.length));
  for(const r of records.slice(0,20)){const item=el('p',line(r));item.className='overview-item';card.append(item)}
  if(records.length>20)card.append(el('p','Consulta los demás registros en la lista inferior.'));
  parent.append(card);
}
export function renderModuleOverview(parent:HTMLElement,module:string,records:Item[]){
  if(module==='Calendario'){
    const wrap=el('section');wrap.className='overview';wrap.append(el('h2','Agenda editorial'));
    const dated=[...records].filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.Fecha||'')).sort((a,b)=>(a.Fecha||'').localeCompare(b.Fecha||''));
    const undated=records.filter(r=>!dated.includes(r));
    const month=el('input') as HTMLInputElement;month.type='month';month.value=new Date().toISOString().slice(0,7);
    month.setAttribute('aria-label','Mes de la agenda');wrap.append(month);
    const list=el('div');wrap.append(list);
    const update=()=>{list.replaceChildren();const shown=dated.filter(r=>r.Fecha.startsWith(month.value));
      group(list,'Publicaciones del mes',shown,r=>[r.Fecha,r['Hora ET'],r.Tema,r.Plataforma,r.Estado].filter(Boolean).join(' · '));
      if(undated.length)group(list,'Sin fecha',undated,r=>r.Tema||'Sin título')};
    month.onchange=update;update();parent.append(wrap);
  }
  if(module==='Producción'||module==='Entregas'||module==='Campañas'){
    const p=el('section');p.className='overview';p.append(el('h2',module==='Producción'?'Tablero de producción':'Seguimiento de '+module.toLowerCase()));
    const names=[...new Set(records.map(r=>r.Estado||'Sin estado'))];
    const columns=el('div');columns.className='status-board';
    for(const name of names)group(columns,name,records.filter(r=>(r.Estado||'Sin estado')===name),r=>r.Título||'Sin título');
    if(!names.length)columns.append(el('p','Los nuevos estados aparecerán aquí automáticamente.'));
    p.append(columns);parent.append(p);
  }
  if(module==='Ingresos'){
    const money=(r:Item,k:string)=>Number(r[k]||0)||0;
    const gross=records.reduce((sum,r)=>sum+money(r,'Importe USD')+money(r,'Extras USD'),0);
    const received=records.reduce((sum,r)=>sum+(r.Estado==='Cobrado'?money(r,'Importe USD')+money(r,'Extras USD'):0),0);
    const costs=records.reduce((sum,r)=>sum+money(r,'Gastos USD'),0);
    const p=el('section');p.className='overview';p.append(el('h2','Resumen económico'),el('p','Facturado / previsto: $'+gross.toFixed(2)),el('p','Marcado como cobrado: $'+received.toFixed(2)),el('p','Gastos: $'+costs.toFixed(2)),el('p','Neto estimado: $'+(received-costs).toFixed(2)));parent.append(p);
  }
  if(module==='Inquiries'){
    const p=el('section');p.className='overview';p.append(el('h2','Bandeja de solicitudes'),el('p','Registros: '+records.length+' · Pendientes: '+records.filter(r=>!r.Estado||r.Estado==='Nueva').length),el('p','Este módulo admite registros privados. El formulario público todavía no está conectado.'));parent.append(p);
  }
  if(module==='Prompts'){
    const p=el('section');p.className='overview';p.append(el('h2','Biblioteca de prompts'),el('p','Prompts disponibles: '+records.length));
    for(const r of records.slice(0,8)){const card=el('article');card.className='prompt-tile';card.append(el('h3',r.Título||'Prompt'));
      if(r['Imagen de muestra']&&/^https:\/\//.test(r['Imagen de muestra'])){const img=el('img') as HTMLImageElement;img.src=r['Imagen de muestra'];img.alt='Muestra de '+(r.Título||'prompt');img.loading='lazy';card.append(img)}
      if(r.Prompt){const b=el('button','Copiar prompt');b.onclick=async()=>{try{await navigator.clipboard.writeText(r.Prompt);b.textContent='Copiado'}catch{b.textContent='Selecciona y copia el prompt'}};card.append(b)}
      p.append(card);
    }
    parent.append(p);
  }
}
