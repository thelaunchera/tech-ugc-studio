import test from 'node:test';
import assert from 'node:assert/strict';
import {addQuickTask, buildControlSnapshot, buildLocalAlerts, mergeRecordSets, recordsFromBackup, safeRecords} from '../control-center/control-center.js';

test('control snapshot combines local work without remote services', () => {
  const snapshot = buildControlSnapshot({
    Tareas: [
      {Título:'Ayer',Fecha:'2026-12-18',Estado:'Pendiente',Prioridad:'Alta'},
      {Título:'Hoy',Fecha:'2026-12-19',Estado:'Pendiente'},
      {Título:'Listo',Fecha:'2026-12-19',Estado:'Completada'}
    ],
    Campañas: [{Título:'Canva',Estado:'Producción','Fecha de entrega':'2026-12-21'}],
    CRM: [{Marca:'Cora',Estado:'Contactada','Fecha de contacto':'2026-12-18'}],
    Entregas: [{Título:'Video 1',Estado:'Pendiente','Fecha de entrega':'2026-12-20'}],
    Ingresos: [{Proyecto:'Canva','Importe USD':'300','Cobrado USD':'100',Estado:'Parcial'}]
  }, '2026-12-19');
  assert.equal(snapshot.counts.overdue, 1);
  assert.equal(snapshot.counts.today, 1);
  assert.equal(snapshot.counts.campaigns, 1);
  assert.equal(snapshot.counts.replies, 1);
  assert.equal(snapshot.counts.deliveries, 1);
  assert.equal(snapshot.collected, 100);
  assert.equal(snapshot.pending, 200);
});

test('quick capture preserves other records and rejects duplicate open tasks', () => {
  const source = {CRM:[{Marca:'Canva'}],Tareas:[{Título:'Grabar video',Estado:'Pendiente'}]};
  const next = addQuickTask(source, 'Editar video', '2026-12-20', 'Alta');
  assert.equal(next.Tareas[0].Título, 'Editar video');
  assert.equal(next.CRM[0].Marca, 'Canva');
  assert.throws(() => addQuickTask(next, ' grabar  vídeo ', '', 'Normal'), /pendiente/);
});

test('unsafe record shapes are ignored', () => {
  assert.deepEqual(safeRecords(null), {});
  assert.deepEqual(safeRecords({Tareas:'bad',CRM:[null,{Marca:'A'}]}), {CRM:[{Marca:'A'}]});
});

test('imports control center and complete Studio backups', () => {
  const records = {CRM:[{Marca:'Canva',Estado:'Contactada'}]};
  assert.deepEqual(recordsFromBackup(JSON.stringify({
    format:'tech-ugc-control-center-records',version:1,records
  })), records);
  assert.deepEqual(recordsFromBackup(JSON.stringify({
    format:'tech-ugc-backup',version:1,records:{'ugc-studio-v1':JSON.stringify(records)},media:[]
  })), records);
  assert.throws(() => recordsFromBackup('{bad'), /JSON válido/);
  assert.throws(() => recordsFromBackup(JSON.stringify({format:'other'})), /compatible/);
});

test('device transfer keeps local records and only adds missing exact records', () => {
  const local = {CRM:[{Marca:'Canva',Estado:'Contactada'}],Tareas:[{Título:'Grabar'}]};
  const incoming = {CRM:[{Estado:'Contactada',Marca:'Canva'},{Marca:'Cora',Estado:'Aplicada'}],Campañas:[{Título:'Eric'}]};
  const merged = mergeRecordSets(local, incoming);
  assert.equal(merged.added, 2);
  assert.deepEqual(merged.byModule, {CRM:1,'Campañas':1});
  assert.equal(merged.records.CRM.length, 2);
  assert.equal(merged.records.Tareas.length, 1);
  assert.equal(merged.records.Campañas[0].Título, 'Eric');
});

test('local alerts prioritize overdue work, imminent delivery, follow-up and backup', () => {
  const alerts = buildLocalAlerts({
    Tareas:[{Título:'Editar reel',Fecha:'2026-12-18',Estado:'Pendiente'}],
    Entregas:[{Título:'Video Canva','Fecha de entrega':'2026-12-21',Estado:'Pendiente'}],
    CRM:[{Marca:'Cora',Estado:'Contactada','Fecha de contacto':'2026-12-15'}]
  }, {today:'2026-12-19',lastBackup:''});
  assert.equal(alerts.length, 4);
  assert.equal(alerts[0].level, 'danger');
  assert.match(alerts[0].title, /Vencido/);
  assert.ok(alerts.some(alert => /Video Canva/.test(alert.title) && /2 días/.test(alert.detail)));
  assert.ok(alerts.some(alert => /Cora/.test(alert.title) && alert.module === 'CRM'));
  assert.ok(alerts.some(alert => /respaldo/i.test(alert.title) && alert.module === 'Sistema'));
});

test('alerts stay quiet for current records and a recent backup', () => {
  const alerts = buildLocalAlerts({
    Tareas:[{Título:'Hoy',Fecha:'2026-12-19',Estado:'Pendiente'}],
    CRM:[{Marca:'Canva',Estado:'Contactada','Fecha de contacto':'2026-12-18'}]
  }, {today:'2026-12-19',lastBackup:'2026-12-19T12:00:00Z'});
  assert.deepEqual(alerts, []);
});

test('delivery alerts include today and dates beyond the first eight tasks', () => {
  const records = {
    Tareas: Array.from({length: 9}, (_, i) => ({Título: String(i), Fecha:'2026-12-20'})),
    Entregas: ['19','21','22','23'].map(day => ({Título:day,'Fecha de entrega':'2026-12-'+day})),
    Campañas: [{Título:'Lista',Estado:'Entregada','Fecha de entrega':'2026-12-15'}]
  };
  const alerts = buildLocalAlerts(records, {today:'2026-12-19',lastBackup:'2026-12-19T12:00:00Z'});
  assert.deepEqual(alerts.map(a => a.detail), ['Vence hoy','Vence en 2 días','Vence en 3 días']);
  assert.equal(buildControlSnapshot(records,'2026-12-19').upcoming.length,12);
});
