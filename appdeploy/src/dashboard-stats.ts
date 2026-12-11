import {api} from '@appdeploy/client';
type Counts=Record<string,number>;
type Due={title:string;date:string;priority:string};
type Dashboard={counts:Counts;pendingInquiries:number;dueTasks:Due[];overdueTasks:number};
const el=(tag:string,text='')=>{const item=document.createElement(tag);item.textContent=text;return item};
export function renderDashboardStats(root:HTMLElement,open:(module:string)=>Promise<void>){
 const region=el('section');region.className='dashboard-stats';
 region.append(el('h2','Resumen real del Studio'));
 const state=el('p','Consultando registros privados…');state.setAttribute('role','status');
 region.append(state);root.append(region);
 void api.get('/api/dashboard').then(response=>{
   if(!region.isConnected)return;
   const dashboard=response.data as Dashboard;
   state.textContent='Datos guardados en AppDeploy · sin estimaciones';
   const metrics=el('div');metrics.className='dashboard-metrics';
   const featured:[string,string,number][]=[
     ['Ideas','Ideas',dashboard.counts.Ideas||0],
     ['Producción','Producción',dashboard.counts.Producción||0],
     ['Inquiries nuevos','Inquiries',dashboard.pendingInquiries||0],
     ['CRM','CRM',dashboard.counts.CRM||0],
     ['Campañas','Campañas',dashboard.counts.Campañas||0],
     ['Portfolio','Portfolio',dashboard.counts.Portfolio||0]
   ];
   for(const [label,module,value] of featured){
     const btn=el('button');btn.type='button';btn.className='dashboard-metric';
     btn.append(el('span',label),el('strong',String(value)));
     btn.onclick=()=>{void open(module)};metrics.append(btn);
   }
   region.append(metrics);
   const upcoming=el('section');upcoming.className='dashboard-upcoming';
   upcoming.append(el('h3','Tareas pendientes'));
   upcoming.append(el('p','Vencidas: '+dashboard.overdueTasks));
   for(const row of dashboard.dueTasks){
     const entry=el('button',row.date+' · '+row.title+(row.priority?' · '+row.priority:''));
     entry.type='button';entry.onclick=()=>{void open('Tareas')};upcoming.append(entry);
   }
   if(!dashboard.dueTasks.length)upcoming.append(el('p','Sin tareas pendientes con fecha registrada.'));
   region.append(upcoming);
 }).catch(e=>{if(region.isConnected)state.textContent='No se pudieron cargar las métricas: '+String(e)});
}
