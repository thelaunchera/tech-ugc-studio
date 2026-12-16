// Shared private Studio layout; moves existing nodes, never duplicates records.
export const workspaceLayouts={
 'Producción':[['series','AI Series'],['guides','Recording'],['board','Projects'],['records','All videos']],
 'Clips':[['records','Content Vault']],
 'Productos':[['overview','Categories'],['records','Products']],
 'Calendario':[['calendar','Calendar / Agenda'],['feed','Feed Preview'],['records','Schedule']],
 'Oportunidades':[['overview','Brand Match'],['records','Opportunities']],
 'CRM':[['overview','Follow-ups'],['records','Contacts']],
 'Analytics':[['overview','Performance'],['snapshot','Media Kit'],['records','Measurements']],
 'Ingresos':[['overview','Overview'],['records','Payments']],
 'Inquiries':[['overview','Overview'],['records','Requests']],
 'Campañas':[['overview','Overview'],['records','Campaigns']],
 'Entregas':[['records','Deliverables']],
 'Biblioteca':[['overview','Categories'],['records','Resources'],['archive','Creative Archive']],
 'Tareas':[['overview','Overview'],['records','Tasks']],
 'Ideas':[['records','Ideas']], 'Prompts':[['records','Prompts']], 'Tendencias':[['records','References']]
};
export function mountWorkspaceTabs(host,module,{initial,canLeave=()=>true,onChange=()=>{}}={}){
 const layout=workspaceLayouts[module];if(!layout)return null;
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const bar=make('div');bar.className='workspace-tabs';bar.setAttribute('role','tablist');bar.setAttribute('aria-label',module);
 const shell=make('div');shell.className='workspace-panels';const panels={},buttons={};let active;
 for(const [id,title] of layout){const b=make('button',title);b.type='button';b.id='workspace-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','workspace-panel-'+id);b.onclick=()=>show(id,true);bar.append(b);buttons[id]=b;const p=make('div');p.className='workspace-panel';p.id='workspace-panel-'+id;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);shell.append(p);panels[id]=p}
 function show(id,user=false){if(!panels[id])id=layout[0][0];if(user&&active!==id&&!canLeave())return false;active=id;for(const [key] of layout){const selected=key===id;panels[key].hidden=!selected;buttons[key].setAttribute('aria-selected',String(selected));buttons[key].tabIndex=selected?0:-1}onChange(id);if(user)buttons[id].focus?.();return true}
 bar.onkeydown=e=>{const i=layout.findIndex(x=>x[0]===active);const n=e.key==='ArrowRight'?(i+1)%layout.length:e.key==='ArrowLeft'?(i+layout.length-1)%layout.length:e.key==='Home'?0:e.key==='End'?layout.length-1:null;if(n!==null){e.preventDefault();show(layout[n][0],true)}};
 if(layout.length>1)host.append(bar);else{panels[layout[0][0]].removeAttribute('aria-labelledby');panels[layout[0][0]].setAttribute('aria-label',layout[0][1]);}host.append(shell);show(initial);return {panels,show,active:()=>active};
}
export function recordMatches(row,query,filterKey,filterValue){
 const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return (!query||norm(Object.values(row).join(' ')).includes(norm(query.trim())))&&(!filterValue||String(row[filterKey]||'')===filterValue);
}
