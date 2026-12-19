import test from 'node:test';
import assert from 'node:assert/strict';
import {addQuickTask, buildControlSnapshot, safeRecords} from '../control-center/control-center.js';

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
