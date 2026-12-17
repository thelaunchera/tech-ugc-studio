export function makeControlTabs(root,items,storageKey){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const bar=el('div');bar.className='workspace-tabs';bar.setAttribute('role','tablist');const panels={},buttons={};let selected;
 function show(id,focus=false){if(!panels[id])id=items[0][0];selected=id;for(const [key] of items){panels[key].hidden=key!==id;buttons[key].setAttribute('aria-selected',String(key===id));buttons[key].tabIndex=key===id?0:-1}try{sessionStorage.setItem(storageKey,id)}catch{}if(focus)buttons[id].focus?.()}
 for(const [id,title] of items){const b=el('button',title);b.type='button';b.id=storageKey+'-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls',b.id+'-panel');b.onclick=()=>show(id,true);bar.append(b);buttons[id]=b;const p=el('div');p.id=b.id+'-panel';p.className='workspace-panel';p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);panels[id]=p}
 bar.onkeydown=e=>{const i=items.findIndex(x=>x[0]===selected);let j;if(e.key==='ArrowRight')j=(i+1)%items.length;else if(e.key==='ArrowLeft')j=(i+items.length-1)%items.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=items.length-1;else return;e.preventDefault();show(items[j][0],true)};
 root.append(bar,...Object.values(panels));let last;try{last=sessionStorage.getItem(storageKey)}catch{}show(last);return {panels,show};
}
export function matchesMessage(m,query,unreadOnly=false){const q=String(query||'').trim().toLowerCase();return (!unreadOnly||!!m.unread)&&(!q||[m.subject,m.from,m.to,m.snippet].join(' ').toLowerCase().includes(q))}
export function uniqueAlerts(items){const seen=new Set();return items.filter(x=>{const k=JSON.stringify([x.module,x.title,x.date,x.pref]);if(seen.has(k))return false;seen.add(k);return true})}

const alertClosed=v=>/^(completad[oa]|cerrad[oa]|cancelad[oa]|publicad[oa]|entregad[oa]|rechazad[oa]|archivad[oa]|aprobado|listo|completed|closed|cancelled|delivered|published|rejected|archived)$/i.test(String(v||'').trim());
const alertDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function buildStudioAlerts(data,prefs={},now=new Date()){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const today=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-'), horizon=new Date(Date.parse(today)+3*86400000).toISOString().slice(0,10);
 const rows=key=>Array.isArray(data?.[key])?data[key].filter(r=>r&&typeof r==='object'):[],alerts=[];
 const add=(pref,module,title,date,state)=>{if(prefs?.[pref]!==false&&title&&!alertClosed(state)&&alertDate(date)&&date<=horizon)alerts.push({module,title:String(title),date,pref,bucket:date<today?'overdue':date===today?'today':'upcoming'})};
 for(const t of rows('Tareas'))add('Tareas pendientes','Tareas',t.Título,t.Fecha,t.Estado);
 for(const c of rows('CRM'))add('Recordatorio de seguimiento','CRM',c.Marca,c.Seguimiento,c.Estado);
 for(const c of rows('Inquiries')){add('Recordatorio de seguimiento','Inquiries',c.Marca||c.Nombre,c['Fecha de seguimiento'],c.Estado);if(/^(nuevo|nueva|new|recibido|recibida)$/i.test(String(c.Estado||'').trim()))add('Nueva solicitud de colaboración','Inquiries',c.Marca||c.Nombre,c['Fecha recibida'],c.Estado)}
 for(const c of rows('Campañas')){add('Recordatorio de seguimiento','Campañas',c.Título||c.Marca,c['Fecha de seguimiento'],c.Estado);add('Fecha de entrega próxima','Campañas',c.Título||c.Marca,c['Fecha de entrega'],c.Estado)}
 for(const d of rows('Entregas'))add('Fecha de entrega próxima','Entregas',d.Título,d['Fecha de entrega'],d.Estado);
 for(const c of rows('Calendario'))add('Contenido programado','Calendario',c.Tema,c.Fecha,c.Estado);
 for(const r of rows('Ingresos')){const total=(Number(r['Importe USD'])||0)+(Number(r['Extras USD'])||0);const received=String(r['Cobrado USD']??'').trim()!==''?Number(r['Cobrado USD']):r.Estado==='Cobrado'?total:0;if(['Pendiente','Parcial','Cobrado'].includes(r.Estado)&&total>received)add('Pago pendiente','Ingresos',r.Proyecto,r['Fecha de vencimiento'],'Pendiente')}
 return uniqueAlerts(alerts).sort((a,b)=>a.date.localeCompare(b.date));
}
