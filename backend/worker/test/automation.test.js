import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeWorkspace,automationTokenMatches} from '../src/automation.js';
test('summary exposes only aggregate counts and respects closed records and ET dates',()=>{
 const now=new Date('2026-12-15T03:00:00Z');
 const payload={records:{Inquiries:[{Estado:'Nuevo',Correo:'secret@example.invalid','Fecha de seguimiento':'2026-12-14'}],CRM:[{Estado:'Cerrado',Seguimiento:'2026-12-13'},{Estado:'Abierto',Seguimiento:'2026-12-13'}],Entregas:[{Estado:'Pendiente','Fecha de entrega':'2026-12-15'}],Calendario:[{Estado:'Programado',Fecha:'2026-12-14'}],Ingresos:[{Estado:'Parcial','Importe USD':100,'Cobrado USD':50,'Fecha de vencimiento':'2026-12-13'}]}};
 const result=summarizeWorkspace(payload,13,now);assert.equal(result.date,'2026-12-14');assert.equal(result.counts.crmFollowups,1);assert.equal(result.counts.inquiryFollowups,1);assert.equal(result.counts.deliverables,0);assert.equal(result.counts.contentToday,1);assert.equal(result.counts.payments,1);assert.equal(JSON.stringify(result).includes('secret@'),false);assert.equal(summarizeWorkspace({},0,now).state,'sync_required');
});
test('automation token is fail closed and distinct from browser login',async()=>{
 const secret='a'.repeat(48),env={UGC_AUTOMATION_TOKEN:secret};
 assert.equal(await automationTokenMatches(new Request('https://example.test',{headers:{Authorization:'Bearer '+secret}}),env),true);
 assert.equal(await automationTokenMatches(new Request('https://example.test',{headers:{Authorization:'Bearer '+'b'.repeat(48)}}),env),false);
 assert.equal(await automationTokenMatches(new Request('https://example.test'),env),false);
 assert.equal(await automationTokenMatches(new Request('https://example.test',{headers:{Authorization:'Bearer '+secret}}),{}),false);
});

test('deadline windows distinguish overdue, today and next three ET calendar days without private details',()=>{
 const now=new Date('2026-12-15T03:00:00Z');
 const payload={records:{
 Inquiries:[{Estado:'Nuevo','Fecha de seguimiento':'2026-12-13',Correo:'private@example.invalid'}],
 CRM:[{Estado:'Abierto',Seguimiento:'2026-12-14'},{Estado:'Cerrado',Seguimiento:'2026-12-14'}],
 'Campañas':[{Estado:'Activa','Fecha de seguimiento':'2026-12-17'}],
 Entregas:[{Estado:'Pendiente','Fecha de entrega':'2026-12-13'},{Estado:'Pendiente','Fecha de entrega':'2026-12-14'},{Estado:'Pendiente','Fecha de entrega':'2026-12-17'},{Estado:'Pendiente','Fecha de entrega':'2026-12-18'},{Estado:'Entregado','Fecha de entrega':'2026-12-16'}],
 Calendario:[{Estado:'Programado',Fecha:'2026-12-15'}],
 Tareas:[{Estado:'Pendiente',Fecha:'2026-02-30'}],
 Ingresos:[{Estado:'Parcial','Importe USD':100,'Cobrado USD':30,'Fecha de vencimiento':'2026-12-16'},{Estado:'Cobrado','Importe USD':100,'Fecha de vencimiento':'2026-12-14'}]
 }};
 const result=summarizeWorkspace(payload,13,now);
 assert.equal(result.date,'2026-12-14');
 assert.deepEqual(result.reminders.deliverables,{overdue:1,today:1,next3Days:1});
 assert.deepEqual(result.reminders.inquiryFollowups,{overdue:1,today:0,next3Days:0});
 assert.deepEqual(result.reminders.crmFollowups,{overdue:0,today:1,next3Days:0});
 assert.equal(result.reminders.campaignFollowups.next3Days,1);
 assert.equal(result.reminders.payments.next3Days,1);
 assert.equal(result.reminders.payments.today,0);
 assert.equal(result.reminders.content.next3Days,1);
 assert.deepEqual(result.reminders.tasks,{overdue:0,today:0,next3Days:0});
 assert.equal(result.counts.deliverables,2);
 assert.equal(JSON.stringify(result).includes('private@'),false);
});
