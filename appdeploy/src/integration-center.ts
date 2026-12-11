import {api} from '@appdeploy/client';
type LinkRecord=Record<string,string>&{id:string};
type Destination={name:string;description:string;url:string;group:string;status:string};
const favorites:Destination[]=[
 {name:'Tech UGC · Google Drive',description:'Carpeta original de recursos de Tech UGC',url:'https://drive.google.com/drive/folders/1OHIfi9DKDlN-ABnRVIwoEIrH3omgPPuH',group:'Mis proyectos',status:'Carpeta identificada'},
 {name:'GitHub · Tech UGC Studio',description:'Repositorio original y código de AppDeploy',url:'https://github.com/thelaunchera/tech-ugc-studio',group:'Mis proyectos',status:'Repositorio verificado'},
 {name:'AppDeploy · Mi Studio',description:'Versión publicada del Studio',url:'https://tech-ugc-studio-ze2e9x.v2.appdeploy.ai/',group:'Mis proyectos',status:'Aplicación publicada'},
 {name:'Notion',description:'Documentación, ideas y organización',url:'https://www.notion.so/',group:'Creación y edición',status:'Acceso oficial'},
 {name:'Canva',description:'Diseños, presentaciones y media kits',url:'https://www.canva.com/',group:'Creación y edición',status:'Acceso oficial'},
 {name:'CapCut',description:'Editor para videos y clips UGC',url:'https://www.capcut.com/',group:'Creación y edición',status:'Acceso oficial'},
 {name:'ElevenLabs',description:'Narración, audio y voces',url:'https://elevenlabs.io/app/sign-in',group:'Creación y edición',status:'Acceso oficial'},
 {name:'Metricool',description:'Planificación y métricas de redes',url:'https://app.metricool.com/',group:'Creación y edición',status:'Acceso de inicio'},
 {name:'Pinterest',description:'Referencias visuales e inspiración',url:'https://www.pinterest.com/',group:'Investigación',status:'Acceso oficial'},
 {name:'Google Trends',description:'Investigar búsquedas y tendencias',url:'https://trends.google.com/',group:'Investigación',status:'Acceso oficial'},
 {name:'Product Hunt',description:'Descubrir herramientas y productos tech',url:'https://www.producthunt.com/',group:'Investigación',status:'Acceso oficial'},
 {name:'TikTok Creative Center',description:'Investigar piezas y tendencias publicitarias',url:'https://ads.tiktok.com/business/creativecenter/',group:'Investigación',status:'Acceso público'},
 {name:'Meta Ads Library',description:'Investigar anuncios públicos de marcas',url:'https://www.facebook.com/ads/library/',group:'Investigación',status:'Acceso público'},
 {name:'UGC Community',description:'Explorar posibles oportunidades UGC',url:'https://ugc.community/',group:'Oportunidades',status:'Plataforma externa'},
 {name:'JoinBrands',description:'Investigar convocatorias y requisitos',url:'https://joinbrands.com/',group:'Oportunidades',status:'Plataforma externa'},
 {name:'Collabstr',description:'Servicios y colaboraciones con marcas',url:'https://collabstr.com/',group:'Oportunidades',status:'Plataforma externa'},
 {name:'Fiverr',description:'Servicios para videos y demostraciones',url:'https://www.fiverr.com/',group:'Oportunidades',status:'Plataforma externa'}
];
const el=(tag:string,txt='')=>{const n=document.createElement(tag);n.textContent=txt;return n;};
const validUrl=(raw:string)=>{
 try{
  const u=new URL(raw.trim());
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:'';
 }catch{return ''}
};
export async function renderIntegrations(root:HTMLElement):Promise<void>{
 const section=el('section');section.className='tool-panel integration-directory';
 section.append(el('h2','Integraciones y enlaces'),
  el('p','Abre tus herramientas directamente desde aquí. Puedes guardar un enlace personalizado por servicio y usarlo desde distintos dispositivos. Esto guarda accesos directos, no crea conexiones API ni comparte credenciales.'));
 const status=el('p','Cargando enlaces privados…');status.setAttribute('role','status');section.append(status);
 const search=el('input') as HTMLInputElement;search.type='search';search.placeholder='Buscar una herramienta…';search.setAttribute('aria-label','Buscar herramientas');
 const groupFilter=el('select') as HTMLSelectElement;groupFilter.setAttribute('aria-label','Filtrar categoría');
 groupFilter.append(new Option('Todas las áreas',''));
 for(const group of [...new Set(favorites.map(x=>x.group))])groupFilter.append(new Option(group,group));
 const toolbar=el('div');toolbar.className='integration-toolbar';toolbar.append(search,groupFilter);
 const gallery=el('div');gallery.className='integration-directory-grid';
 section.append(toolbar,gallery);root.append(section);
 let rows:LinkRecord[]=[];
 async function load(){
  const response=await api.get('/api/records',{params:{module:'Integraciones'}});
  rows=Array.isArray(response.data.records)?response.data.records:[];
  status.textContent='Accesos directos. Un servicio aparecerá como conectado únicamente después de comprobar una autorización real.';
  draw();
 }
 async function store(name:string,url:string,description:string){
  const values:{Servicio:string;URL:string;Uso:string;Estado:string}={
   Servicio:name,URL:url,Uso:description,Estado:'Enlace guardado · API no conectada'
  };
  const existing=rows.find(row=>row.Servicio===name);
  if(existing)await api.put('/api/records/'+encodeURIComponent(existing.id),{module:'Integraciones',
    values:{...Object.fromEntries(Object.entries(existing).filter(([k])=>k!=='id')),...values}});
  else await api.post('/api/records',{module:'Integraciones',values});
 }
 function draw(){
  gallery.replaceChildren();
  const q=search.value.trim().toLowerCase();
  const visible=favorites.filter(x=>(!groupFilter.value||x.group===groupFilter.value)&&
    [x.name,x.description,x.group].some(s=>s.toLowerCase().includes(q)));
  for(const fav of visible){
   const old=rows.find(x=>x.Servicio===fav.name);
   const tile=el('article');tile.className='integration-directory-card';
   tile.append(el('h3',fav.name),el('p',fav.description));
   const info=el('small',old?.URL?'Enlace personal guardado':'Acceso oficial o de referencia');
   const direct=el('a','Abrir herramienta') as HTMLAnchorElement;
   direct.href=validUrl(old?.URL||'')||fav.url;direct.target='_blank';direct.rel='noopener noreferrer';
   direct.className='integration-visit';
   const original=el('a','Abrir enlace predeterminado') as HTMLAnchorElement;
   original.href=fav.url;original.target='_blank';original.rel='noopener noreferrer';
   const label=el('label','Mi enlace de trabajo (HTTPS)');
   const input=el('input') as HTMLInputElement;input.type='url';
   input.placeholder='Pega un enlace a tu espacio, carpeta o proyecto';input.value=old?.URL||'';
   input.autocomplete='off';
   const save=el('button','Guardar mi enlace');save.type='button';save.className='integration-save';
   const remove=el('button','Usar acceso predeterminado');remove.type='button';
   remove.hidden=!old?.URL;
   const note=el('p','No conecta APIs ni sincroniza contenido.');note.className='muted';
   save.onclick=async()=>{
    const url=validUrl(input.value);
    if(!url){note.textContent='Escribe una URL HTTPS válida sin tokens ni parámetros de acceso.';return}
    save.disabled=true;
    try{await store(fav.name,url,fav.description);await load();status.textContent='Enlace de '+fav.name+' guardado en tu cuenta.'}
    catch(error){note.textContent='No se pudo guardar: '+String(error);save.disabled=false}
   };
   remove.onclick=async()=>{
    if(!confirm('¿Volver al enlace predeterminado de '+fav.name+'?'))return;
    remove.disabled=true;
    try{await store(fav.name,'',fav.description);await load();status.textContent='Restablecido a '+fav.url}
    catch(error){note.textContent='No se pudo restablecer: '+String(error);remove.disabled=false}
   };
   label.append(input);tile.append(info,direct,original,label,save,remove,note);gallery.append(tile);
  }
  if(!visible.length)gallery.append(el('p','No hay herramientas que coincidan con la búsqueda.'));
 }
 search.oninput=draw;groupFilter.onchange=draw;
 try{await load()}catch(error){status.textContent='No se pudieron cargar enlaces guardados: '+String(error);draw()}
 // Legacy local shortcuts remain accessible; import is always a user-confirmed action.
 let local:Record<string,string>={};
 try{local=JSON.parse(localStorage.getItem('ugc-integration-links-v1')||'{}')||{}}catch{}
 const candidates=Object.entries(local).filter(([k,v])=>validUrl(v)&&favorites.some(f=>f.name===k||f.name.startsWith(k)));
 if(candidates.length){
   const importBtn=el('button','Recuperar '+candidates.length+' enlaces guardados anteriormente en este iPhone');
   importBtn.type='button';
   importBtn.onclick=async()=>{
     if(!confirm('¿Guardar estos enlaces en tu cuenta de Tech UGC Studio? No se copiarán contraseñas ni tokens.'))return;
     importBtn.disabled=true;let restored=0;
     for(const [name,value] of candidates){
       const match=favorites.find(f=>f.name===name||f.name.startsWith(name));
       if(!match||rows.some(r=>r.Servicio===match.name&&r.URL))continue;
       try{await store(match.name,validUrl(value),match.description);restored++}catch{}
     }
     await load();importBtn.textContent='Enlaces recuperados: '+restored;
   };
   section.append(importBtn);
 }
}
