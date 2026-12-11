import { api } from '@appdeploy/client';
type Version={version:number;status:string;date:number;samples:number};
type Overview={current:Version|null;versions:Version[]};
const el=(tag:string,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
export function renderPortfolioReleases(root:HTMLElement):void{
 const area=el('section');area.className='release-manager tool-panel';
 area.append(el('h2','Versiones publicadas y recuperación'));
 const status=el('p','Cargando versiones privadas…');status.setAttribute('role','status');
 const display=el('div');display.className='release-grid';
 area.append(status,display);root.append(area);
 async function refresh(){
  const response=await api.get('/api/portfolio/releases',{params:{limit:20}});
  const data=response.data as Overview;
  display.replaceChildren();
  if(!data.current){status.textContent='No hay versiones publicadas todavía. Guarda el borrador y usa Publicar versión aprobada cuando esté listo.';return}
  const current=data.current;
  status.textContent='Versión actual: '+current.version+' · '+(current.status==='withdrawn'?'Retirada':'Pública')+'. El borrador privado no se modifica al retirar o restaurar.';
  if(current.status!=='withdrawn'){
   const withdraw=el('button','Retirar portfolio público');
   withdraw.className='danger-button';withdraw.type='button';
   withdraw.onclick=async()=>{
    if(!confirm('¿Retirar el portfolio público y desactivar su formulario de colaboraciones? Los borradores y versiones se conservarán.'))return;
    withdraw.disabled=true;
    try{await api.post('/api/portfolio/withdraw',{});await refresh()}
    catch(e){status.textContent='No se pudo retirar el portfolio: '+String(e);withdraw.disabled=false}
   };
   display.append(withdraw);
  }
  const entries=el('div');entries.className='release-list';
  for(const version of data.versions){
   const row=el('article');row.className='release-row';
   row.append(el('strong','Versión '+version.version),
    el('span',(version.status==='withdrawn'?'Retirada':'Publicada')+' · '+version.samples+' muestras · '+new Date(version.date).toLocaleDateString('es-ES')));
   if(version.status!=='withdrawn'){
    const restore=el('button','Restaurar esta versión');restore.type='button';
    restore.onclick=async()=>{
     if(!confirm('¿Restaurar como nueva versión pública la versión '+version.version+'? No cambiará tus borradores actuales.'))return;
     restore.disabled=true;
     try{await api.post('/api/portfolio/restore',{version:version.version});await refresh()}
     catch(e){status.textContent='No se pudo restaurar: '+String(e);restore.disabled=false}
    };
    row.append(restore);
   }
   entries.append(row);
  }
  if(!data.versions.length)entries.append(el('p','Todavía no hay versiones anteriores archivadas.'));
  display.append(entries);
 }
 void refresh().catch(e=>{status.textContent='No se pudo consultar el historial: '+String(e)});
}
