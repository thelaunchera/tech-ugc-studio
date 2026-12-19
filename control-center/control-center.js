const RECORDS_KEY = 'ugc-studio-v1';
const BACKUP_KEY = 'ugc-last-backup-export-v1';
const CONTROL_PREFS_KEY = 'ugc-control-center-v1';
const CONTROL_OPEN_KEY = 'ugc-control-center-last-open-v1';

const MODULES = {
  Dashboard: 'Dashboard',
  Calendario: 'Calendario',
  Produccion: 'Producción',
  CRM: 'CRM',
  Campanas: 'Campañas',
  Entregas: 'Entregas',
  Ingresos: 'Ingresos',
  Tareas: 'Tareas',
  Ideas: 'Ideas',
  Biblioteca: 'Biblioteca',
  Ajustes: 'Ajustes'
};

const CLOSED_STATES = /^(completad[oa]|cerrad[oa]|cancelad[oa]|rechazad[oa]|archivad[oa]|publicad[oa]|cobrado|pagad[oa])$/i;
const ACTIVE_CAMPAIGN_STATES = /^(aceptada|confirmada|producci[oó]n|revisi[oó]n|entregada)$/i;

const text = value => String(value ?? '').trim();
const normalized = value => text(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');
const rows = (records, key) => Array.isArray(records?.[key]) ? records[key] : [];
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(text(value));
const openRecord = record => !CLOSED_STATES.test(text(record?.Estado));
const amount = value => Number.isFinite(Number(value)) ? Number(value) : 0;

export function todayInNewYork(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);
}

export function safeRecords(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const clean = {};
  for (const [key, valueRows] of Object.entries(value)) {
    if (!Array.isArray(valueRows)) continue;
    clean[key] = valueRows.filter(item => item && typeof item === 'object' && !Array.isArray(item));
  }
  return clean;
}

export function buildControlSnapshot(input, today = todayInNewYork()) {
  const records = safeRecords(input);
  const tasks = rows(records, 'Tareas').filter(openRecord);
  const calendar = rows(records, 'Calendario').filter(openRecord);
  const campaigns = rows(records, 'Campañas').filter(openRecord);
  const deliveries = rows(records, 'Entregas').filter(openRecord);
  const crm = rows(records, 'CRM');
  const production = rows(records, 'Producción').filter(openRecord);
  const income = rows(records, 'Ingresos');

  const dated = [];
  const add = (module, record, title, date, state, priority = 1) => {
    if (['Campañas', 'Entregas'].includes(module) && /^entregad[oa]$/i.test(text(state))) return;
    if (!text(title) || !validDate(date)) return;
    dated.push({ module, title: text(title), date: text(date), state: text(state) || 'Pendiente', priority });
  };
  tasks.forEach(record => add('Tareas', record, record.Título, record.Fecha, record.Estado, record.Prioridad === 'Alta' ? 3 : 2));
  calendar.forEach(record => add('Calendario', record, record.Tema || record.Título, record.Fecha, record.Estado, 2));
  campaigns.forEach(record => add('Campañas', record, record.Título || record.Marca, record['Fecha de entrega'], record.Estado, 3));
  deliveries.forEach(record => add('Entregas', record, record.Título || record.Campaña, record['Fecha de entrega'], record.Estado, 3));

  const ordered = dated.sort((a, b) => a.date.localeCompare(b.date) || b.priority - a.priority || a.title.localeCompare(b.title));
  const overdue = ordered.filter(item => item.date < today);
  const dueToday = ordered.filter(item => item.date === today);
  const upcoming = ordered.filter(item => item.date > today);
  const awaitingReply = crm.filter(record => {
    const contacted = validDate(record['Fecha de contacto']) || /contactad|postulad|enviad/i.test(text(record.Estado));
    const hasReply = text(record.Respuesta) || /respond|aceptad|confirmad|rechazad|cerrad|archivad/i.test(text(record.Estado));
    return contacted && !hasReply;
  });
  const activeCampaigns = campaigns.filter(record => ACTIVE_CAMPAIGN_STATES.test(text(record.Estado)) || !text(record.Estado));
  const inProduction = production.filter(record => !/^(listo|programado)$/i.test(text(record.Estado)));

  let collected = 0;
  let pending = 0;
  for (const record of income) {
    const gross = amount(record['Importe USD']) + amount(record['Extras USD']);
    const received = text(record['Cobrado USD']) !== '' ? amount(record['Cobrado USD']) : /^(cobrado|pagado)$/i.test(text(record.Estado)) ? gross : 0;
    collected += received;
    pending += Math.max(0, gross - received);
  }

  return {
    today,
    overdue,
    dueToday,
    upcoming,
    awaitingReply,
    activeCampaigns,
    inProduction,
    deliveries,
    collected,
    pending,
    counts: {
      overdue: overdue.length,
      today: dueToday.length,
      campaigns: activeCampaigns.length,
      replies: awaitingReply.length,
      production: inProduction.length,
      deliveries: deliveries.length
    }
  };
}

const dayNumber = value => validDate(value) ? Math.floor(Date.parse(`${value}T12:00:00Z`) / 86400000) : null;

export function buildLocalAlerts(input, options = {}) {
  const records = safeRecords(input);
  const today = validDate(options.today) ? options.today : todayInNewYork();
  const todayNumber = dayNumber(today);
  const snapshot = buildControlSnapshot(records, today);
  const alerts = [];
  const push = alert => alerts.push({ id: canonical(alert), ...alert });

  for (const item of snapshot.overdue) push({
    level: 'danger', module: item.module, title: `Vencido: ${item.title}`,
    detail: `${item.module} · ${item.date} · ${item.state}`, date: item.date
  });

  for (const item of [...snapshot.dueToday, ...snapshot.upcoming]) {
    const days = dayNumber(item.date) - todayNumber;
    if (days < 0 || days > 3 || !/^(Campañas|Entregas)$/.test(item.module)) continue;
    push({
      level: days === 0 ? 'danger' : 'warning', module: item.module, title: `${item.module === 'Entregas' ? 'Entrega' : 'Campaña'} próxima: ${item.title}`,
      detail: days === 0 ? 'Vence hoy' : days === 1 ? 'Vence mañana' : `Vence en ${days} días`, date: item.date
    });
  }

  for (const record of snapshot.awaitingReply) {
    const contacted = text(record['Fecha de contacto']);
    const contactedNumber = dayNumber(contacted);
    if (contactedNumber === null || todayNumber - contactedNumber < 3) continue;
    const brand = text(record.Marca || record.Cliente || record.Título) || 'Contacto sin nombre';
    const days = todayNumber - contactedNumber;
    push({ level: 'info', module: 'CRM', title: `Seguimiento pendiente: ${brand}`, detail: `Sin respuesta desde hace ${days} días`, date: contacted });
  }

  const total = Object.values(records).reduce((sum, list) => sum + list.length, 0);
  if (total > 0) {
    const backupTime = Date.parse(options.lastBackup || '');
    const backupDays = Number.isFinite(backupTime) ? Math.floor((Date.parse(`${today}T23:59:59Z`) - backupTime) / 86400000) : null;
    if (backupDays === null || backupDays >= 7) push({
      level: 'warning', module: 'Sistema', title: backupDays === null ? 'Crea el primer respaldo' : 'El respaldo necesita actualizarse',
      detail: backupDays === null ? `${total} registros solo están en este dispositivo` : `Último respaldo hace ${backupDays} días`, date: today
    });
  }

  const order = { danger: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.level] - order[b.level] || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

export function addQuickTask(input, title, date = '', priority = 'Normal') {
  const records = safeRecords(structuredClone(input));
  const cleanTitle = text(title);
  if (!cleanTitle || cleanTitle.length > 240) throw Error('Escribe una tarea de hasta 240 caracteres.');
  if (date && !validDate(date)) throw Error('Revisa la fecha.');
  if (!['Alta', 'Normal', 'Baja'].includes(priority)) throw Error('Revisa la prioridad.');
  const list = rows(records, 'Tareas');
  if (list.some(record => normalized(record.Título) === normalized(cleanTitle) && openRecord(record))) throw Error('Esa tarea ya está pendiente.');
  records.Tareas = [{ Título: cleanTitle, Fecha: date, Prioridad: priority, Estado: 'Pendiente', Tipo: 'Centro de control' }, ...list];
  return records;
}

const canonical = value => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
};

export function recordsFromBackup(raw) {
  if (typeof raw !== 'string' || raw.length > 10_000_000) throw Error('El archivo no es válido o supera 10 MB.');
  let payload;
  try { payload = JSON.parse(raw); }
  catch { throw Error('El archivo no contiene JSON válido.'); }

  let candidate;
  if (payload?.format === 'tech-ugc-control-center-records' && payload?.version === 1) candidate = payload.records;
  else if (payload?.format === 'tech-ugc-backup' && payload?.version === 1 && payload?.records) {
    const stored = payload.records[RECORDS_KEY];
    if (typeof stored !== 'string') throw Error('El respaldo completo no contiene los registros del Studio.');
    try { candidate = JSON.parse(stored); }
    catch { throw Error('Los registros incluidos en el respaldo no son válidos.'); }
  } else throw Error('Selecciona un respaldo de Tech UGC Studio compatible.');

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) throw Error('El respaldo no contiene colecciones válidas.');
  const clean = {};
  let count = 0;
  for (const [name, list] of Object.entries(candidate)) {
    if (!/^[\p{L}\p{N} _-]{1,80}$/u.test(name) || !Array.isArray(list)) throw Error('El respaldo contiene una colección inválida.');
    if (!list.every(row => row && typeof row === 'object' && !Array.isArray(row))) throw Error(`La colección ${name} contiene registros inválidos.`);
    count += list.length;
    if (count > 50_000) throw Error('El respaldo contiene demasiados registros.');
    clean[name] = list;
  }
  return clean;
}

export function mergeRecordSets(currentInput, incomingInput) {
  const current = safeRecords(currentInput);
  const incoming = safeRecords(incomingInput);
  const records = structuredClone(current);
  const byModule = {};
  let added = 0;
  for (const [name, list] of Object.entries(incoming)) {
    const destination = records[name] || [];
    const seen = new Set(destination.map(canonical));
    for (const row of list) {
      const signature = canonical(row);
      if (seen.has(signature)) continue;
      destination.push(structuredClone(row));
      seen.add(signature);
      added += 1;
      byModule[name] = (byModule[name] || 0) + 1;
    }
    records[name] = destination;
  }
  return { records, added, byModule };
}

const make = (tag, className, copy) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (copy !== undefined) node.textContent = copy;
  return node;
};

const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
const readableDate = value => validDate(value) ? new Intl.DateTimeFormat('es-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(value + 'T12:00:00Z')) : 'Sin fecha';

function readRecords() {
  try { const raw = localStorage.getItem(RECORDS_KEY) || '{}'; return { raw, records: safeRecords(JSON.parse(raw)) }; }
  catch { return { raw: '{}', records: {} }; }
}

function saveRecords(expectedRaw, next) {
  const current = localStorage.getItem(RECORDS_KEY) || '{}';
  if (current !== expectedRaw) throw Error('Los datos cambiaron en otra pestaña. Actualiza antes de guardar.');
  const value = JSON.stringify(safeRecords(next));
  localStorage.setItem(RECORDS_KEY, value);
  localStorage.setItem('ugc-sync-dirty-v1', 'yes');
  return value;
}

function openStudioModule(module) {
  const value = MODULES[module] || module;
  location.href = '../device-studio.html?v=2&module=' + encodeURIComponent(value);
}

function metricCard(value, label, tone, action) {
  const button = make('button', 'metric-card ' + tone);
  button.type = 'button';
  button.append(make('strong', '', String(value)), make('span', '', label));
  if (action) button.addEventListener('click', action);
  return button;
}

const emptyState = copy => make('p', 'empty-state', copy);

function renderAgendaList(host, items, emptyCopy) {
  host.replaceChildren();
  if (!items.length) { host.append(emptyState(emptyCopy)); return; }
  for (const item of items) {
    const button = make('button', 'agenda-item');
    button.type = 'button';
    const copy = make('span');
    copy.append(make('strong', '', item.title), make('small', '', `${item.module} · ${item.state}`));
    button.append(make('time', '', readableDate(item.date)), copy, make('span', 'agenda-arrow', '→'));
    button.addEventListener('click', () => openStudioModule(item.module));
    host.append(button);
  }
}

function alertButton(alert, action) {
  const button = make('button', `alert-item ${alert.level}`);
  button.type = 'button';
  const copy = make('span');
  copy.append(make('strong', '', alert.title), make('small', '', alert.detail));
  button.append(make('span', 'alert-signal', ''), copy, make('span', 'agenda-arrow', '→'));
  button.addEventListener('click', action);
  return button;
}

function readPreferences() {
  try { return { compact: false, ...JSON.parse(localStorage.getItem(CONTROL_PREFS_KEY) || '{}') }; }
  catch { return { compact: false }; }
}

function backupFile(records) {
  const payload = { format: 'tech-ugc-control-center-records', version: 1, createdAt: new Date().toISOString(), records: safeRecords(records) };
  return new File([JSON.stringify(payload, null, 2)], `tech-ugc-records-${todayInNewYork()}.json`, { type: 'application/json' });
}

function exportRecords(records, setStatus) {
  const file = backupFile(records);
  const url = URL.createObjectURL(file);
  const link = make('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  localStorage.setItem(BACKUP_KEY, new Date().toISOString());
  setStatus('Respaldo descargado. Guárdalo en Archivos.');
}

async function shareRecords(records, setStatus) {
  const file = backupFile(records);
  if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try {
      await navigator.share({ title: 'Tech UGC Studio · Respaldo', text: 'Registros privados para transferir a mi otro dispositivo.', files: [file] });
      localStorage.setItem(BACKUP_KEY, new Date().toISOString());
      setStatus('Respaldo compartido. Impórtalo desde Sistema en el otro dispositivo.');
      return;
    } catch (error) {
      if (error?.name === 'AbortError') { setStatus('No se compartió ningún archivo.'); return; }
    }
  }
  exportRecords(records, setStatus);
}

function mount() {
  const root = document.querySelector('#control-app');
  const status = document.querySelector('#global-status');
  const prefs = readPreferences();
  let current = readRecords();
  let snapshot = buildControlSnapshot(current.records);
  let alerts = buildLocalAlerts(current.records, { today: snapshot.today, lastBackup: localStorage.getItem(BACKUP_KEY) });
  let currentView = 'overview';

  const setStatus = copy => { status.textContent = copy; clearTimeout(setStatus.timer); setStatus.timer = setTimeout(() => { status.textContent = ''; }, 3200); };
  const buttons = [...document.querySelectorAll('[data-view]')];
  const showView = id => {
    currentView = id;
    for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== id;
    for (const button of buttons) button.setAttribute('aria-current', button.dataset.view === id ? 'page' : 'false');
    try { sessionStorage.setItem('ugc-control-view', id); } catch {}
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  buttons.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));

  const overview = document.querySelector('[data-panel="overview"]');
  const todayPanel = document.querySelector('[data-panel="today"]');
  const alertsPanel = document.querySelector('[data-panel="alerts"]');
  const projectsPanel = document.querySelector('[data-panel="projects"]');
  const systemPanel = document.querySelector('[data-panel="system"]');
  const openAlert = alert => alert.module === 'Sistema' ? showView('system') : openStudioModule(alert.module);

  const hasRecords = () => Object.values(current.records).some(list => list.length);
  function renderOverview() {
    overview.replaceChildren();
    const hero = make('section', 'control-hero');
    const heroCopy = make('div', 'hero-copy');
    heroCopy.append(make('p','eyebrow','DAILIN CREATES · STUDIO LOCAL'),make('h1','','Tu espacio de trabajo'),make('p','','32 módulos · Los archivos y borradores se guardan en este navegador.'));
    const primary = make('button','primary-action','Abrir Studio completo');
    primary.type='button';primary.onclick=()=>openStudioModule('Dashboard');
    hero.append(heroCopy, primary); overview.append(hero);

    const metrics = make('section', 'metrics-grid');
    metrics.append(
      metricCard(snapshot.counts.today, 'Para hoy', 'blue', () => showView('today')),
      metricCard(snapshot.counts.campaigns, 'Campañas activas', 'lime', () => showView('projects')),
      metricCard(snapshot.counts.replies, 'Esperando respuesta', 'ivory', () => openStudioModule('CRM')),
      metricCard(snapshot.counts.deliveries, 'Entregas abiertas', 'lavender', () => openStudioModule('Entregas'))
    );
    const tools = make('section','panel-card studio-tools');
    tools.append(make('h2','','Studio completo'));
    const directory = make('div','studio-directory');
    for (const [group, names] of Object.entries({
      'Creación':['Producción','AI Video Lab','AI Voice Studio','Thumbnail Studio','Carousel Studio','Clips','Biblioteca','Brand Kit','Portfolio'],
      'Marcas y clientes':['CRM','Oportunidades','Inquiries','Creator Inbox','Email Studio','Campañas','Entregas','Contracts','Ingresos'],
      'Planificación':['Dashboard','Calendario','Tareas','Productos','Tendencias','Ideas','Prompts','Analytics'],
      'Formación y ajustes':['Creator Academy','Video Skills','Notificaciones','Ajustes','Integraciones','Automatizaciones']
    })) {
      const box=make('details');box.open=group==='Creación';
      box.append(make('summary','',group));
      for(const name of names){
        const link=make('a','system-link',name);
        link.href='../device-studio.html?v=2&module='+encodeURIComponent(name);
        box.append(link);
      }
      directory.append(box);
    }
    tools.append(directory);
    overview.append(tools,metrics);

    if (alerts.length) {
      const alertPreview = make('section', 'panel-card alert-preview');
      const alertHeading = make('div', 'section-heading');
      const headingCopy = make('div');
      headingCopy.append(make('p', 'eyebrow', 'NECESITA ATENCIÓN'), make('h2', '', 'Alertas importantes'));
      const all = make('button', 'text-action', 'Ver todas'); all.type = 'button'; all.addEventListener('click', () => showView('alerts'));
      alertHeading.append(headingCopy, all); alertPreview.append(alertHeading);
      const list = make('div', 'alert-list');
      alerts.slice(0, 3).forEach(alert => list.append(alertButton(alert, () => openAlert(alert))));
      alertPreview.append(list); overview.append(alertPreview);
    }

    const split = make('div', 'control-split');
    const priorities = make('section', 'panel-card');
    priorities.append(make('div', 'section-heading'), make('div', 'agenda-list'));
    priorities.firstChild.append(make('div'), make('button', 'text-action', 'Ver agenda'));
    priorities.firstChild.firstChild.append(make('p', 'eyebrow', 'NEXT UP'), make('h2', '', 'Lo próximo'));
    priorities.firstChild.lastChild.type = 'button'; priorities.firstChild.lastChild.addEventListener('click', () => showView('today'));
    renderAgendaList(priorities.lastChild, [...snapshot.overdue, ...snapshot.dueToday, ...snapshot.upcoming].slice(0, 6), 'No hay fechas pendientes registradas.');

    const finance = make('section', 'panel-card finance-card');
    finance.append(make('p', 'eyebrow', 'MONEY SNAPSHOT'), make('h2', '', money(snapshot.collected)), make('p', '', 'Cobrado registrado'), make('div', 'finance-row'));
    finance.lastChild.append(make('span', '', 'Pendiente'), make('strong', '', money(snapshot.pending)));
    const financeButton = make('button', 'secondary-action', 'Abrir ingresos'); financeButton.type = 'button'; financeButton.addEventListener('click', () => openStudioModule('Ingresos')); finance.append(financeButton);
    split.append(priorities, finance); overview.append(split);

    const quick = make('section', 'panel-card quick-panel');
    quick.append(make('div', 'section-heading'));
    quick.firstChild.append(make('div'));
    quick.firstChild.firstChild.append(make('p', 'eyebrow', 'QUICK CAPTURE'), make('h2', '', 'Añade una tarea sin salir de aquí'));
    const form = make('form', 'quick-form');
    const title = make('input'); title.name = 'title'; title.placeholder = 'Ej. Grabar video para Canva'; title.maxLength = 240; title.required = true; title.setAttribute('aria-label', 'Nueva tarea');
    const date = make('input'); date.type = 'date'; date.name = 'date'; date.setAttribute('aria-label', 'Fecha de la tarea');
    const priority = make('select'); priority.name = 'priority'; priority.setAttribute('aria-label', 'Prioridad');
    for (const value of ['Normal', 'Alta', 'Baja']) { const option = make('option', '', value); option.value = value; priority.append(option); }
    const save = make('button', 'primary-action', 'Guardar tarea'); save.type = 'submit';
    form.append(title, date, priority, save);
    form.addEventListener('submit', event => {
      event.preventDefault(); save.disabled = true;
      try {
        const next = addQuickTask(current.records, title.value, date.value, priority.value);
        current.raw = saveRecords(current.raw, next); current.records = next; snapshot = buildControlSnapshot(next);
        title.value = ''; date.value = ''; priority.value = 'Normal'; setStatus('Tarea guardada en este dispositivo.'); renderAll();
      } catch (error) { setStatus(error.message); }
      finally { save.disabled = false; }
    });
    quick.append(form); overview.append(quick);
  }

  function renderToday() {
    todayPanel.replaceChildren();
    const heading = make('section', 'page-heading'); heading.append(make('p', 'eyebrow', snapshot.today), make('h1', '', 'Hoy y lo próximo'), make('p', '', 'Prioridades construidas con Tareas, Calendario, Campañas y Entregas.')); todayPanel.append(heading);
    for (const [title, items, copy, tone] of [
      ['Vencidos', snapshot.overdue, 'No hay vencidos.', 'danger'],
      ['Para hoy', snapshot.dueToday, 'No hay compromisos para hoy.', 'today'],
      ['Próximos', snapshot.upcoming, 'No hay fechas próximas registradas.', 'future']
    ]) {
      const section = make('section', `panel-card agenda-section ${tone}`); section.append(make('div', 'section-heading'), make('div', 'agenda-list'));
      section.firstChild.append(make('h2', '', title), make('span', 'count-pill', String(items.length)));
      renderAgendaList(section.lastChild, items, copy); todayPanel.append(section);
    }
  }

  function renderAlerts() {
    alertsPanel.replaceChildren();
    const heading = make('section', 'page-heading');
    heading.append(make('p', 'eyebrow', 'LOCAL · PRIVADO'), make('h1', '', 'Alertas que necesitan atención'), make('p', '', 'Se calculan en este dispositivo usando tus fechas, estados y respaldos. No envían datos a ningún servicio.'));
    alertsPanel.append(heading);
    const section = make('section', 'panel-card alerts-page');
    const sectionHeading = make('div', 'section-heading');
    sectionHeading.append(make('h2', '', alerts.length ? `${alerts.length} ${alerts.length === 1 ? 'alerta activa' : 'alertas activas'}` : hasRecords() ? 'Sin alertas activas' : 'Sin registros locales'), make('span', 'count-pill', String(alerts.length)));
    section.append(sectionHeading);
    const list = make('div', 'alert-list');
    if (!hasRecords()) {
      list.append(emptyState('Añade una tarea en Resumen o importa un respaldo de tu otro dispositivo para ver tus alertas.'));
      const restore = make('button', 'secondary-local-action', 'Ir a Sistema');
      restore.onclick = () => showView('system');
      list.append(restore);
    } else if (!alerts.length) list.append(emptyState('No hay alertas para los registros de este dispositivo.'));
    alerts.forEach(alert => list.append(alertButton(alert, () => openAlert(alert))));
    section.append(list); alertsPanel.append(section);
  }

  function projectList(title, records, module, subtitle) {
    const section = make('section', 'panel-card project-section');
    const heading = make('div', 'section-heading'); heading.append(make('div'));
    heading.firstChild.append(make('p', 'eyebrow', subtitle), make('h2', '', title));
    const open = make('button', 'text-action', 'Abrir'); open.type = 'button'; open.addEventListener('click', () => openStudioModule(module)); heading.append(open); section.append(heading);
    const list = make('div', 'project-list');
    if (!records.length) list.append(emptyState('No hay registros activos.'));
    for (const record of records.slice(0, 8)) {
      const item = make('button', 'project-item'); item.type = 'button';
      const titleValue = record.Título || record.Marca || record.Cliente || 'Sin título';
      item.append(make('span', 'project-dot'), make('span'));
      item.lastChild.append(make('strong', '', titleValue), make('small', '', [record.Marca, record.Estado, record['Fecha de entrega']].filter(Boolean).join(' · ') || 'Registro activo'));
      item.addEventListener('click', () => openStudioModule(module)); list.append(item);
    }
    section.append(list); return section;
  }

  function renderProjects() {
    projectsPanel.replaceChildren();
    const heading = make('section', 'page-heading'); heading.append(make('p', 'eyebrow', 'WORKFLOW'), make('h1', '', 'Proyectos y marcas'), make('p', '', 'Campañas, producción, respuestas y entregas abiertas.')); projectsPanel.append(heading);
    const grid = make('div', 'project-grid');
    grid.append(
      projectList('Campañas activas', snapshot.activeCampaigns, 'Campañas', 'CAMPAIGNS'),
      projectList('En producción', snapshot.inProduction, 'Producción', 'PRODUCTION'),
      projectList('Esperando respuesta', snapshot.awaitingReply, 'CRM', 'OUTREACH'),
      projectList('Entregas abiertas', snapshot.deliveries, 'Entregas', 'DELIVERY')
    );
    projectsPanel.append(grid);
  }

  function renderSystem() {
    systemPanel.replaceChildren();
    const heading = make('section', 'page-heading'); heading.append(make('p', 'eyebrow', 'GITHUB · LOCAL FIRST'), make('h1', '', 'Sistema y respaldo'), make('p', '', 'El Centro de Control funciona con GitHub Pages, localStorage e IndexedDB del Studio.')); systemPanel.append(heading);
    const grid = make('div', 'system-grid');
    const state = make('section', 'panel-card');
    state.append(make('h2', '', 'Estado de este dispositivo'), make('div', 'status-list'));
    const total = Object.values(current.records).reduce((sum, list) => sum + list.length, 0);
    const lastBackup = localStorage.getItem(BACKUP_KEY);
    for (const [label, value, ok] of [
      ['Registros disponibles', String(total), total > 0],
      ['Conexión', navigator.onLine ? 'Online' : 'Offline', true],
      ['Almacenamiento', 'En este dispositivo', true],
      ['Último respaldo', lastBackup ? new Date(lastBackup).toLocaleString('es-US') : 'Pendiente', Boolean(lastBackup)]
    ]) { const row = make('div', 'status-row'); row.append(make('span', ok ? 'status-dot ok' : 'status-dot warn'), make('span', '', label), make('strong', '', value)); state.lastChild.append(row); }
    const transferActions = make('div', 'transfer-actions');
    const share = make('button', 'primary-action', 'Compartir con otro dispositivo');
    share.type = 'button';
    share.addEventListener('click', async () => { share.disabled = true; try { await shareRecords(current.records, setStatus); renderAll(); } finally { share.disabled = false; } });
    const backup = make('button', 'secondary-local-action', 'Descargar respaldo');
    backup.type = 'button';
    backup.addEventListener('click', () => { exportRecords(current.records, setStatus); renderAll(); });
    const importLabel = make('label', 'import-control', 'Importar y combinar respaldo');
    const input = make('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      try {
        if (file.size > 10_000_000) throw Error('El archivo supera el límite de 10 MB para registros.');
        const incoming = recordsFromBackup(await file.text());
        const merged = mergeRecordSets(current.records, incoming);
        if (!merged.added) { setStatus('No había registros nuevos para añadir.'); return; }
        const detail = Object.entries(merged.byModule).map(([name, count]) => `${count} en ${name}`).join(', ');
        if (!confirm(`Se añadirán ${merged.added} registros (${detail}). No se borrará nada de este dispositivo. ¿Continuar?`)) { setStatus('Importación cancelada.'); return; }
        localStorage.setItem(`ugc-before-sync-${Date.now()}`, current.raw);
        current.raw = saveRecords(current.raw, merged.records);
        current.records = merged.records;
        snapshot = buildControlSnapshot(current.records);
        renderAll();
        setStatus(`${merged.added} registros añadidos sin borrar los existentes.`);
      } catch (error) { setStatus(error.message || 'No se pudo importar el respaldo.'); }
    });
    importLabel.append(input);
    transferActions.append(share, backup, importLabel);
    state.append(transferActions, make('p', 'fine-print', 'La importación solo añade registros que faltan y conserva una copia de recuperación. Para incluir fotos y videos usa Ajustes → Copias de seguridad dentro del Studio.'));

    const github = make('section', 'panel-card'); github.append(make('h2', '', 'GitHub'), make('p', '', 'Código, historial y despliegues del Studio.'));
    for (const [label, href] of [
      ['Abrir repositorio', 'https://github.com/thelaunchera/tech-ugc-studio'],
      ['Ver Actions', 'https://github.com/thelaunchera/tech-ugc-studio/actions'],
      ['Ver cambios recientes', 'https://github.com/thelaunchera/tech-ugc-studio/commits/main']
    ]) { const link = make('a', 'system-link', label); link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer'; github.append(link); }
    const localTools = make('section', 'panel-card'); localTools.append(make('h2', '', 'Accesos directos'));
    for (const [label, module] of [['Ajustes y copias', 'Ajustes'], ['Biblioteca', 'Biblioteca'], ['Tareas', 'Tareas'], ['Volver al Studio', 'Dashboard']]) { const button = make('button', 'system-link', label); button.type = 'button'; button.addEventListener('click', () => openStudioModule(module)); localTools.append(button); }
    grid.append(state, github, localTools); systemPanel.append(grid);
  }

  function renderAll() {
    snapshot = buildControlSnapshot(current.records);
    alerts = buildLocalAlerts(current.records, { today: snapshot.today, lastBackup: localStorage.getItem(BACKUP_KEY) });
    document.body.dataset.compact = String(Boolean(prefs.compact));
    renderOverview(); renderToday(); renderAlerts(); renderProjects(); renderSystem(); showView(currentView);
    const count = Object.values(current.records).reduce((sum, list) => sum + list.length, 0);
    document.querySelector('#record-count').textContent = `${count} registros locales`;
    document.querySelector('#data-state').textContent = count ? 'Datos disponibles en este dispositivo' : 'Este dispositivo todavía no tiene registros';
    for (const badge of document.querySelectorAll('.nav-alert-count')) {
      badge.textContent = String(alerts.length);
      badge.hidden = alerts.length === 0;
    }
  }

  document.querySelector('#open-studio').addEventListener('click', () => openStudioModule('Dashboard'));
  document.querySelector('#refresh-control').addEventListener('click', () => {
    current = readRecords(); snapshot = buildControlSnapshot(current.records); renderAll(); setStatus('Centro de control actualizado.');
  });
  document.querySelector('#compact-toggle').addEventListener('click', event => {
    prefs.compact = !prefs.compact; localStorage.setItem(CONTROL_PREFS_KEY, JSON.stringify(prefs)); event.currentTarget.setAttribute('aria-pressed', String(prefs.compact)); renderAll();
  });
  document.querySelector('#compact-toggle').setAttribute('aria-pressed', String(prefs.compact));
  window.addEventListener('storage', event => { if (event.key === RECORDS_KEY) { current = readRecords(); snapshot = buildControlSnapshot(current.records); renderAll(); setStatus('Datos actualizados desde otra pestaña.'); } });
  window.addEventListener('online', renderAll); window.addEventListener('offline', renderAll);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { const fresh = readRecords(); if (fresh.raw !== current.raw || snapshot.today !== todayInNewYork()) { current = fresh; snapshot = buildControlSnapshot(current.records); renderAll(); } } });
  try { currentView = sessionStorage.getItem('ugc-control-view') || 'overview'; localStorage.setItem(CONTROL_OPEN_KEY, new Date().toISOString()); } catch {}
  if (!['overview', 'today', 'alerts', 'projects', 'system'].includes(currentView)) currentView = 'overview';
  renderAll(); root.removeAttribute('aria-busy');
}

if (typeof document !== 'undefined') {
 const {prepareRecords}=await import('../device-records.js');
 await prepareRecords();
 mount();
}
