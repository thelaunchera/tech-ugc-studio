import { auth, api } from '@appdeploy/client';
import './styles.css';
import { renderModuleOverview } from './module-views';
import { renderBackup } from './transfer-tools';
import { renderPortfolioStudio, renderPublicPortfolio } from './portfolio-studio';
import { renderNotificationControls } from './notification-controls';
import { renderMediaLibrary } from './media-library';

import { addWorkflowActions } from './workflow-actions';
import { renderIntegrations } from './integration-center';
import { renderPreferences, loadAppearance } from './studio-preferences';
import { renderMediaKit } from './media-kit-editor';
import { renderPortfolioMedia } from './portfolio-media-tools';
import { renderRealQA } from './qa-center';
import { renderDashboardStats } from './dashboard-stats';

const definitions: Record<string, string[]> = {
  Dashboard: [],
  Calendario: [
    'Fecha',
    'Hora ET',
    'Tema',
    'Plataforma',
    'Hook',
    'Guion',
    'Caption',
    'Estado',
  ],
  Producción: [
    'Título',
    'Hook',
    'Guion',
    'Escenas',
    'Caption',
    'Tipo',
    'Recurso',
    'Estado',
  ],
  Ideas: [
    'Título',
    'Pilar',
    'Plataforma',
    'Hook',
    'Guion',
    'Escenas',
    'Caption',
    'Fecha',
    'Hora ET',
    'Estado',
    'Notas',
  ],
  Prompts: [
    'Título',
    'Categoría',
    'Prompt',
    'Idioma',
    'Fuente',
    'Versión',
    'Imagen de muestra',
    'MuestraId',
    'Origen de imagen',
    'Notas',
    'Estado',
  ],
  Biblioteca: ['Título', 'Categoría', 'Referencia', 'Idea'],
  'Archivos': ['Nombre', 'Tipo', 'Descripción', 'Estado'],
  Tendencias: ['Tema', 'Fecha', 'Fuente', 'Evidencia', 'Acción'],
  Oportunidades: [
    'Empresa',
    'Enlace',
    'Requisitos',
    'Remuneración',
    'Fecha límite',
    'Ubicación',
    'Derechos de uso',
    'Estado',
  ],
  Inquiries: [
    'Marca',
    'Nombre',
    'Correo',
    'Website',
    'Tipo',
    'Brief',
    'Presupuesto',
    'Fecha de entrega',
    'Fecha de recepción',
    'Seguimiento',
    'Estado',
    'Notas',
  ],
  CRM: [
    'Marca',
    'Website',
    'Correo',
    'Nombre de contacto',
    'Contacto público',
    'Idea',
    'Pitch',
    'Fecha de contacto',
    'Seguimiento',
    'Respuesta',
    'Presupuesto',
    'Referencia de oportunidad',
    'Remuneración original',
    'Derechos de uso',
    'Estado',
  ],
  Campañas: [
    'Título',
    'Marca',
    'Plataforma',
    'Brief',
    'Entregables',
    'Fecha de entrega',
    'Fecha de seguimiento',
    'Presupuesto USD',
    'Derechos de uso',
    'Revisiones',
    'Enlace de entrega',
    'Estado de pago',
    'Estado',
    'Notas',
  ],
  Entregas: [
    'Título',
    'Campaña',
    'Marca',
    'Formato',
    'Plataforma',
    'Versión',
    'Fecha de entrega',
    'Enlace de revisión',
    'Feedback',
    'Revisiones realizadas',
    'Enlace final',
    'Fecha de aprobación',
    'Fecha de envío',
    'Estado',
    'Notas',
  ],
  Portfolio: ['Título', 'Tipo', 'Enlace', 'Estado', 'Descripción', 'Imagen', 'Video', 'Video externo', 'Aprobado', 'Orden', 'Derechos de uso', 'MediaId', 'VideoId'],
  'Media Kit': [],
  Ingresos: [
    'Proyecto',
    'Cliente',
    'Servicio',
    'Importe USD',
    'Extras USD',
    'Gastos USD',
    'Entregables',
    'Derechos de uso',
    'Revisiones',
    'Fecha de entrega',
    'Factura',
    'Estado',
    'Fecha',
  ],
  Analytics: [
    'Fecha',
    'Plataforma',
    'Publicación',
    'Visualizaciones',
    'Retención %',
    'Guardados',
    'Compartidos',
    'Visitas al perfil',
    'Consultas',
    'Colaboraciones',
  ],
  Tareas: ['Título', 'Fecha', 'Prioridad', 'Estado', 'Tipo'],
  Integraciones: ['Servicio', 'URL', 'Uso', 'Estado'],
  Notificaciones: ['Título', 'Categoría', 'Fecha', 'Estado', 'Notas'],
  Ajustes: ['Nombre', 'Valor', 'Notas'],
  Verificación: [],
};
type RecordItem = Record<string, string> & { id: string };
const app = document.getElementById('app')!;
const groups: Record<string, string[]> = {
  'Mi espacio': ['Dashboard', 'Calendario', 'Ideas', 'Producción', 'Biblioteca', 'Archivos', 'Prompts', 'Tendencias', 'Tareas'],
  'Colaboraciones': ['Oportunidades', 'Inquiries', 'CRM', 'Campañas', 'Entregas', 'Ingresos', 'Analytics'],
  'Portfolio': ['Portfolio'],
  'Sistema': ['Notificaciones', 'Integraciones', 'Ajustes', 'Verificación'],
};
const icons: Record<string, string> = {
  Dashboard:'dashboard',Calendario:'calendario',Ideas:'ideas',Producción:'produccion',
  Biblioteca:'biblioteca',Archivos:'biblioteca',Prompts:'biblioteca',Tendencias:'oportunidades',
  Tareas:'calendario',Oportunidades:'oportunidades',Inquiries:'inquiries',
  CRM:'crm',Campañas:'campanas',Entregas:'entregas',Portfolio:'portfolio','Media Kit':'media-kit',
  Ingresos:'ingresos',Analytics:'dashboard',Notificaciones:'notificaciones',
  Integraciones:'integraciones',Ajustes:'ajustes',Verificación:'ajustes',
};
const iconSource = (key: string) =>
  'https://raw.githubusercontent.com/thelaunchera/tech-ugc-studio/main/assets/brand/' + key + '.png';
const savedModule = (() => { try { return localStorage.getItem('ugc-appdeploy-active')||localStorage.getItem('ugc-start-module'); } catch { return null; } })();
loadAppearance();
let active = savedModule && savedModule in definitions ? savedModule : 'Dashboard';
let sidebarOpen = false;
let sidebarCompact = (() => { try { return localStorage.getItem('ugc-appdeploy-sidebar') === 'compact'; } catch { return false; } })();
const moduleHistory: string[] = [];
let records: RecordItem[] = [];
let editing: string | null = null;
const node = (tag: string, className = '', content = '') => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = content;
  return el;
};
const msg = node('p', 'message');
async function load(): Promise<void> {
  const result = await api.get('/api/records', { params: { module: active } });
  records = result.data.records ?? [];
}
function flash(message: string, isError = false): void {
  msg.textContent = message;
  msg.className = isError ? 'message error' : 'message';
}
function showRecords(root: HTMLElement): void {
  const fields = definitions[active];
  const grid = node('div', 'records');
  const search = node('input') as HTMLInputElement;
  search.placeholder = 'Buscar sin límites de contenido';
  search.setAttribute('aria-label', 'Buscar registros');
  root.append(search, grid);
  const paint = () => {
    grid.replaceChildren();
    const needle = search.value
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '');
    for (const record of records.filter(r =>
      Object.values(r).some(v =>
        String(v)
          .toLocaleLowerCase()
          .normalize('NFD')
          .replace(/\p{M}/gu, '')
          .includes(needle)
      )
    )) {
      const card = node('article', 'record');
      const title = node('h3', '', record[fields[0]] || 'Sin título');      card.append(title);
      for (const field of fields.slice(1).filter(k => record[k])) {
        const paragraph = node('p');
        const label = node('strong', '', field + ': ');
        paragraph.append(label, document.createTextNode(record[field]));
        card.append(paragraph);
      }
      const edit = node('button', '', 'Editar');
      edit.onclick = () => startEdit(record);
      const remove = node('button', 'danger-button', 'Eliminar');
      remove.onclick = async () => {
        if (!confirm('¿Eliminar este registro?')) return;
        try {
          await api.delete('/api/records/' + encodeURIComponent(record.id));
          await load();
          flash('Registro eliminado');
          render();
        } catch (e) {
          flash('No se pudo eliminar: ' + String(e), true);
        }
      };
      card.append(edit, remove);
      if (active === 'Inquiries') {
        const convert = node('button', '', 'Vincular al CRM');
        convert.onclick = async () => {
          convert.disabled = true;
          try {
            const crmResponse = await api.get('/api/records', { params: { module: 'CRM' } });
            const existing = (crmResponse.data.records ?? []) as RecordItem[];
            const normalize = (value: string) => (value || '').trim().toLocaleLowerCase();
            const matching = existing.filter(person =>
              (record.Correo && normalize(person.Correo) === normalize(record.Correo)) ||
              (record.Marca && normalize(person.Marca) === normalize(record.Marca))
            );
            if (matching.length) {
              alert('Esta marca o correo ya aparece en CRM. Revisa el contacto existente para evitar duplicados.');
              await navigate('CRM');
              return;
            }
            if (!confirm('¿Crear un contacto CRM para ' + record.Marca + '? No se enviará ningún mensaje.')) return;
            await api.post('/api/records', { module: 'CRM', values: {
              Marca: record.Marca || '', Website: record.Website || '',
              Correo: record.Correo || '', 'Nombre de contacto': record.Nombre || '',
              'Contacto público': '', Idea: record.Brief || '', Pitch: '',
              'Fecha de contacto': '', Seguimiento: record.Seguimiento || '',
              Respuesta: '', Presupuesto: record.Presupuesto || '',
              'Referencia de oportunidad': '', 'Remuneración original': '',
              'Derechos de uso': '', Estado: 'Inquiry'
            }});
            await api.put('/api/records/' + encodeURIComponent(record.id), {
              module: 'Inquiries',
              values: Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'id').map(([key,value]) => [key, key === 'Estado' ? 'En negociación' : value]))
            });
            await navigate('CRM');
          } catch(e) { flash('No se pudo completar la vinculación: ' + String(e), true); }
          finally { convert.disabled = false; }
        };
        card.append(convert);
      }

      addWorkflowActions(card,active,record,navigate);
      grid.append(card);
    }
    if (!grid.children.length)
      grid.append(node('p', 'muted', 'No hay registros que coincidan.'));
  };
  search.oninput = paint;
  paint();
}
function startEdit(record?: RecordItem): void {
  const form = document.getElementById('edit-form') as HTMLFormElement;
  const fields = definitions[active];
  editing = record?.id ?? null;
  for (const field of fields) {
    const fieldEl = form.elements.namedItem(field) as
      | HTMLInputElement
      | HTMLTextAreaElement
      | null;
    if (fieldEl) fieldEl.value = record?.[field] ?? '';
  }
  const details=document.getElementById('record-entry-details') as HTMLDetailsElement|null;
  if(details)details.open=true;
  form.scrollIntoView({ behavior: 'smooth' });
  (form.elements.namedItem(fields[0]) as HTMLInputElement)?.focus();
}
function showForm(root: HTMLElement): void {
  const fields = definitions[active];
  const details=node('details','entry-details') as HTMLDetailsElement;
  details.id='record-entry-details';
  const summary=node('summary','entry-summary','＋ Nuevo registro / Editar');
  details.append(summary);
  const form = node('form', 'entry-form') as HTMLFormElement;
  form.id = 'edit-form';
  form.append(node('h3', '', 'Crear o editar registro'));
  for (const field of fields) {
    const label = node('label');
    label.append(node('span', '', field));
    const long =
      /Guion|Brief|Prompt|Escenas|Caption|Notas|Descripción|Pitch|Feedback|Evidencia/i.test(
        field
      );
    const control = node(long ? 'textarea' : 'input') as
      | HTMLInputElement
      | HTMLTextAreaElement;
    control.name = field;
    if(field === 'Video externo'){
      control.setAttribute('placeholder','Enlace para compartir de YouTube, Vimeo o Google Drive');
      control.setAttribute('title','El video debe ser visible sin iniciar sesión para aparecer en el portfolio público');
    }
    if (field === fields[0]) control.required = true;
    label.append(control);
    form.append(label);
  }
  const save = node('button', 'primary', 'Guardar');
  save.type = 'submit';
  const clear = node('button', '', 'Limpiar');
  clear.type = 'button';
  clear.onclick = () => {
    form.reset();
    editing = null;
  };
  form.append(save, clear);
  form.onsubmit = async event => {
    event.preventDefault();
    const values = Object.fromEntries(
      fields.map(f => [
        f,
        (form.elements.namedItem(f) as HTMLInputElement).value,
      ])
    );
    if(active==='Portfolio'&&editing){
      const previous=records.find(record=>record.id===editing);
      const changed=previous&&['Título','Descripción','Imagen','Video','Video externo','Enlace','Tipo']
        .some(field=>(previous[field]||'')!==(values[field]||''));
      if(changed&&previous?.Aprobado==='Sí'){
        values.Aprobado='No';
        const approval=form.elements.namedItem('Aprobado') as HTMLInputElement|null;
        if(approval)approval.value='No';
        alert('La muestra cambió. Se revocó la aprobación anterior; deberás revisarla antes de volver a publicarla.');
      }
    }
    save.disabled = true;
    try {
      if (editing)
        await api.put('/api/records/' + encodeURIComponent(editing), {
          module: active,
          values,
        });
      else await api.post('/api/records', { module: active, values });
      editing = null;
      form.reset();
      await load();
      flash('Registro guardado');
      render();
    } catch (e) {
      flash('No se pudo guardar: ' + String(e), true);
    } finally {
      save.disabled = false;
    }
  };
  details.append(form);root.append(details);
}
function closeSidebar(): void {
  sidebarOpen = false;
  document.body.classList.remove('sidebar-open');
  document.querySelector('.sidebar')?.classList.remove('is-open');
  document.querySelector('.sidebar-overlay')?.classList.remove('visible');
  document.querySelector('.mobile-menu')?.setAttribute('aria-expanded', 'false');
}
async function navigate(name: string, back = false): Promise<void> {
  if (!(name in definitions)) return;
  const previous = active;
  if (!back && previous !== name) moduleHistory.push(previous);
  active = name;
  try { localStorage.setItem('ugc-appdeploy-active', name); } catch {}
  editing = null;
  flash('');
  closeSidebar();
  if (!['Dashboard','Verificación','Integraciones','Ajustes','Notificaciones','Media Kit'].includes(name)) {
    try { await load(); }
    catch (e) { records = []; flash('No se pudo cargar este módulo: ' + String(e), true); }
  }
  render();
}
function moduleIcon(name: string): HTMLImageElement {
  const img = node('img', 'module-icon') as HTMLImageElement;
  img.src = iconSource(icons[name] || 'dashboard');
  img.alt = '';
  img.loading = 'lazy';
  return img;
}
function sectionDashboard(root: HTMLElement): void {
  const intro = node('section','intro');
  intro.append(
    node('h2','','Your creative workspace'),
    node('p','','Organiza ideas, contenido y colaboraciones. Tus registros guardados en AppDeploy se sincronizan al entrar desde tus dispositivos.'),
    node('p','muted','Portfolio editable, proyectos y contenido editorial listos para trabajar. Las muestras son borradores hasta que decidas aprobarlas y publicarlas.')
  );
  root.append(intro);
  const quick = node('div','quick-links');
  for (const name of ['Calendario','Ideas','Prompts','CRM','Campañas','Portfolio']) {
    const button = node('button','quick-link');
    button.append(moduleIcon(name),node('span','',name));
    button.onclick = () => { void navigate(name); };
    quick.append(button);
  }
  root.append(quick);
}
type PortfolioView='home'|'projects'|'content'|'media-kit'|'publish';
function renderPortfolioHub(root:HTMLElement,initial:PortfolioView='home'):void{
  const name=node('section','portfolio-hub');
  const top=node('div','portfolio-hub-intro');
  top.append(node('h2','','Mi portfolio y Media Kit'),node('p','','Todo organizado en un lugar. Edita primero, revisa y publica solamente cuando estés lista.'));
  name.append(top);
  const tabs:[PortfolioView,string,string][]=[
    ['home','Inicio','house'],['projects','Proyectos','image'],['content','Textos y diseño','palette'],
    ['media-kit','Media Kit','file-text'],['publish','Vista previa y publicar','send']
  ];
  const menu=node('nav','portfolio-tabs');
  menu.setAttribute('aria-label','Pasos para preparar mi portfolio');
  const content=node('div','portfolio-hub-content');
  const status=node('p','portfolio-step-status');
  let tab:PortfolioView=initial;
  const buttons=new Map<PortfolioView,HTMLButtonElement>();
  function choose(next:PortfolioView){
    tab=next;
    try{localStorage.setItem('ugc-portfolio-tab',next)}catch{}
    if(active==='Media Kit' && next!=='media-kit'){
      void navigate('Portfolio');return;
    }
    for(const [id,button] of buttons){
      button.classList.toggle('active',id===next);
      button.setAttribute('aria-current',id===next?'step':'false');
    }
    content.replaceChildren();
    const section=node('section','portfolio-hub-panel');
    const h=next==='home'?'Empieza aquí':next==='projects'?'Tus proyectos':next==='content'?'Tu presentación':next==='media-kit'?'Tu Media Kit':'Revisar y compartir';
    section.append(node('h3','portfolio-panel-title',h));
    if(next==='home'){
      const approved=records.filter(r=>r.Aprobado==='Sí').length;
      const ready=node('div','portfolio-overview');
      for(const [label,value,desc] of [
        ['Proyectos',String(records.length),'Muestras de tu portfolio'],
        ['Aprobados',String(approved),'Listos para una próxima publicación'],
        ['Pendientes',String(records.length-approved),'Para completar o revisar']
      ]){
        const card=node('article','portfolio-overview-card');
        card.append(node('strong','',value),node('span','',label),node('small','',desc));
        ready.append(card);
      }
      section.append(ready);
      const guide=node('div','portfolio-guide');
      for(const [id,title,desc] of [
        ['projects','1. Añade tus proyectos','Fotos, videos y muestras ordenadas.'],
        ['content','2. Personaliza tu estilo','Textos, colores y tipos de letra.'],
        ['media-kit','3. Prepara tu Media Kit','Servicios, tarifas y condiciones.'],
        ['publish','4. Revisa antes de compartir','Previsualiza y publica cuando lo apruebes.']
      ] as [PortfolioView,string,string][]){
        const button=node('button','portfolio-guide-button');
        button.append(node('strong','',title),node('span','',desc));
        button.onclick=()=>choose(id);
        guide.append(button);
      }
      section.append(guide);
    }else if(next==='projects'){
      const help=node('p','portfolio-helper','Tus proyectos se guardan como borradores. Usa «Nuevo proyecto» para crear o «Editar proyecto» en una tarjeta. Subir archivos no publica nada.');
      const open=node('button','primary portfolio-add-project','＋ Nuevo proyecto');
      open.onclick=()=>startEdit();
      section.append(help,open);
      showForm(section);
      renderPortfolioMedia(section,records,async()=>{await load();render()},(row)=>startEdit(row));
    }else if(next==='content'){
      section.append(node('p','portfolio-helper','Empieza por tu presentación. Las redes, títulos especiales, colores y opciones avanzadas se abren solo cuando los necesites.'));
      void renderPortfolioStudio(section,records,'edit');
    }else if(next==='media-kit'){
      section.append(node('p','portfolio-helper','Aquí editas tus servicios y precios. Guardarlos no modifica tu portfolio público hasta que apruebes una nueva versión.'));
      void renderMediaKit(section);
    }else if(next==='publish'){
      section.append(node('p','portfolio-helper','Último paso: comprueba lo que verá una marca. Mantén los proyectos sin terminar como borradores.'));
      void renderPortfolioStudio(section,records,'publish');
    }
    content.append(section);
    status.textContent='Paso '+(tabs.findIndex(t=>t[0]===tab)+1)+' de '+tabs.length;
  }
  for(const [key,label] of tabs){
    const btn=node('button','portfolio-tab',label) as HTMLButtonElement;
    btn.type='button';
    btn.onclick=()=>choose(key);
    menu.append(btn);buttons.set(key,btn);
  }
  name.append(menu,status,content);root.append(name);
  choose(initial);
}

function render(): void {
  app.replaceChildren();
  document.body.classList.toggle('sidebar-compact', sidebarCompact);
  document.body.classList.toggle('sidebar-open', sidebarOpen);
  const layout = node('div', 'app-shell');
  const aside = node('aside','sidebar' + (sidebarOpen ? ' is-open' : ''));
  aside.id='studio-sidebar';
  const sideTop = node('div','side-top');
  const brand = node('div','brand');
  const logo = node('img','brand-image') as HTMLImageElement;
  logo.src=iconSource('app-oscuro'); logo.alt='Tech UGC Studio';
  brand.append(logo,node('span','brand-title','Tech UGC Studio'));
  const compact = node('button','compact-toggle','⇤');
  compact.type='button';
  compact.title='Contraer o expandir sidebar';
  compact.setAttribute('aria-label','Contraer o expandir menú lateral');
  compact.onclick=()=>{sidebarCompact=!sidebarCompact;
    try{localStorage.setItem('ugc-appdeploy-sidebar',sidebarCompact?'compact':'expanded')}catch{}
    render();};
  const mobileClose = node('button','mobile-close','✕');
  mobileClose.setAttribute('aria-label','Cerrar menú lateral');
  mobileClose.onclick=closeSidebar;
  sideTop.append(brand,compact,mobileClose);
  aside.append(sideTop);
  const nav=node('nav','side-nav');
  nav.setAttribute('aria-label','Navegación principal');
  for(const [group,modules] of Object.entries(groups)){
    const section=node('section','nav-section');
    section.append(node('h2','nav-group-title',group));
    for(const name of modules){
      const button=node('button','side-link'+(name===active?' selected':''));
      button.type='button';
      button.title=name;
      button.setAttribute('aria-label',name);
      if(name===active)button.setAttribute('aria-current','page');
      button.append(moduleIcon(name),node('span','nav-label',name));
      button.onclick=()=>{void navigate(name)};
      section.append(button);
    }
    nav.append(section);
  }
  aside.append(nav);
  const sideFoot=node('div','sidebar-footer');
  sideFoot.append(node('span','account-indicator','●  Espacio privado'));
  const out=node('button','sign-out','Cerrar sesión');
  out.onclick=async()=>{if(!confirm('¿Cerrar sesión en Tech UGC Studio?'))return;await auth.signOut();location.reload()};
  sideFoot.append(out);
  aside.append(sideFoot);
  const overlay=node('button','sidebar-overlay'+(sidebarOpen?' visible':''));
  overlay.setAttribute('aria-label','Cerrar menú');
  overlay.onclick=closeSidebar;
  const content=node('div','workspace');
  const head=node('header','topbar');
  const left=node('div','topbar-left');
  const hamburger=node('button','mobile-menu','☰');
  hamburger.setAttribute('aria-label','Abrir menú lateral');
  hamburger.setAttribute('aria-controls','studio-sidebar');
  hamburger.setAttribute('aria-expanded',String(sidebarOpen));
  hamburger.onclick=()=>{sidebarOpen=!sidebarOpen;render()};
  left.append(hamburger);
  if(moduleHistory.length){
    const back=node('button','back-button','← Atrás');
    back.onclick=()=>{const previous=moduleHistory.pop();if(previous)void navigate(previous,true)};
    left.append(back);
  }
  left.append(node('span','current-page',active));
  const controls=node('div','topbar-controls');
  const bell=node('button','top-icon','♧');
  bell.title='Notificaciones';bell.setAttribute('aria-label','Notificaciones');
  bell.onclick=()=>{void navigate('Notificaciones')};
  const profile=node('button','profile-button','U.');
  profile.title='Ajustes';profile.setAttribute('aria-label','Ajustes de perfil');
  profile.onclick=()=>{void navigate('Ajustes')};
  controls.append(bell,profile);
  head.append(left,controls);
  const main=node('main','main');
  main.id='workspace-main';
  main.append(node('h1','',active),msg);
  if(active==='Dashboard'){sectionDashboard(main);renderDashboardStats(main,navigate);}
  else if(active==='Archivos'){
    renderMediaLibrary(main);
    showForm(main);showRecords(main);
  }
  else if(active==='Media Kit'){
    renderPortfolioHub(main,'media-kit');
  }
  else if(active==='Portfolio'){
    const stored=(()=>{try{return localStorage.getItem('ugc-portfolio-tab')}catch{return null}})();
    const known:PortfolioView[]=['home','projects','content','media-kit','publish'];
    renderPortfolioHub(main,known.includes(stored as PortfolioView)?stored as PortfolioView:'home');
  }
  else if(active==='Notificaciones'){
    void renderNotificationControls(main);
    renderModuleOverview(main,active,records);showRecords(main);
  }
  else if(active==='Verificación'){
    renderRealQA(main);
  }
  else if(active==='Integraciones'){
    void renderIntegrations(main);
  }
  else if(active==='Ajustes'){
    renderPreferences(main,Object.keys(definitions));
    renderBackup(main,Object.keys(definitions).filter(name=>name!=='Dashboard'&&name!=='Ajustes'),async()=>{await load();render()});
  }
  else {renderModuleOverview(main,active,records,(row)=>startEdit(row as RecordItem),async()=>{await load();render()});showForm(main);showRecords(main);}
  content.append(head,main);
  layout.append(aside,overlay,content);
  app.append(layout);
}
async function boot(): Promise<void> {
  if(location.hash.startsWith('#portfolio/')){
    const slug=location.hash.slice('#portfolio/'.length);
    await renderPublicPortfolio(app,slug);
    return;
  }
  app.replaceChildren(node('p', 'loading', 'Verificando acceso privado…'));
  try {
    const user = await auth.getUser();
    if (!user) {
      const signin = node('section', 'login');
      signin.append(
        node('div', 'mark', 'U.'),
        node('h1', '', 'Tech UGC Studio'),
        node('p', '', 'Accede a tu espacio privado de creación.')
      );
      const button = node('button', 'primary', 'Iniciar sesión');
      button.onclick = async () => {
        button.disabled = true;
        try {
          await auth.signInWithRedirect();
        } catch (e) {
          flash('No se pudo iniciar sesión: ' + String(e), true);
          button.disabled = false;
        }
      };
      signin.append(button, msg);
      app.replaceChildren(signin);
      return;
    }
    try {
      const seeded=await api.post('/api/starter/initialize',{});
      if(seeded.data.status==='partial')flash('Se importó parte del contenido editorial. Se reconciliará al volver a entrar.',true);
    } catch(seedError){flash('No se pudo sincronizar la biblioteca inicial: '+String(seedError),true)}
    try{
      const promptSeed=await api.post('/api/prompts/initialize',{});
      if(promptSeed.data.status==='partial')flash('Algunas plantillas de prompts aún se están preparando; vuelve a entrar para reconciliar.',true);
    }catch(promptError){flash('No se pudo preparar la biblioteca de prompts: '+String(promptError),true)}
    if(active!=='Dashboard'&&active!=='Verificación'&&active!=='Ajustes'&&active!=='Integraciones'&&active!=='Media Kit'){
      try{await load()}catch(loadError){records=[];flash('No se pudo recuperar el módulo: '+String(loadError),true)}
    }
    render();
  } catch (e) {
    app.replaceChildren(
      node('p', 'error', 'No se pudo verificar la sesión: ' + String(e))
    );
  }
}
window.addEventListener('hashchange',()=>{location.reload()});
void boot();
