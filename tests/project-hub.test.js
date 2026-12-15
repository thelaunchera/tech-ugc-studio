import test from 'node:test';
import assert from 'node:assert/strict';
import {projectTasks,newSteps,done,workRequest,reviewPatch,handoffId,importHandoff,taskMetadata} from '../project-hub.js';
test('project tasks use stable campaign identity, not brand or title',()=>{
 const c={HubId:'a',Título:'Launch'};
 const d={Tareas:[{HubCampaignId:'a',Título:'One'},{HubCampaignId:'b',Título:'Two'},{Título:'Unassigned'}]};
 assert.deepEqual(projectTasks(d,c).map(t=>t.Título),['One']);
 assert.deepEqual(projectTasks(d,{Título:'Launch'}),[]);
});
test('checklist lines are trimmed and deduplicated',()=>{
 assert.deepEqual(newSteps('Guion\n Foto \nFOTO\nVideo',[{Título:'guion'}]),['Foto','Video']);
});
test('review is not completion and handoff requires authorization',()=>{
 assert.equal(done({Estado:'En revisión'}),false);
 assert.equal(done({Estado:'Completado'}),true);
 assert.match(workRequest({Título:'Demo'},{Título:'Guion'}),/sin autorización explícita/);
});

test('review preserves previous versions and requires explicit approval',()=>{
 const t={HubOwner:'ChatGPT',Estado:'Pendiente'};
 assert.equal(reviewPatch(t,'approve',''),null);
 Object.assign(t,reviewPatch(t,'submit','first','2026-12-15'));
 assert.equal(reviewPatch(t,'submit','duplicate'),null);
 Object.assign(t,reviewPatch(t,'changes','revise','2026-12-15'));
 Object.assign(t,reviewPatch(t,'submit','second','2026-12-15'));
 Object.assign(t,reviewPatch(t,'approve','','2026-12-15'));
 assert.equal(t.HubVersion,2);assert.equal(t.HubHistory[0].text,'first');assert.equal(t.HubHistory.length,4);assert.equal(done(t),true);
 assert.equal(reviewPatch(t,'submit','third'),null);
});

test('AI handoff is scoped to task and next version',()=>{
 const t={HubTaskId:'task-1',HubVersion:2,Estado:'Pendiente'};
 const raw=JSON.stringify({handoffId:'task-1:3',result:'Result'});
 assert.equal(handoffId(t),'task-1:3');assert.equal(importHandoff(raw,t),'Result');
 assert.equal(importHandoff(raw,{...t,HubTaskId:'task-2'}),null);
 assert.equal(importHandoff(raw,{...t,HubVersion:3}),null);
 assert.equal(importHandoff('invalid',t),null);
 assert.match(workRequest({Título:'Demo'},t),/task-1:3/);
});

test('task metadata rejects impossible dates and unknown priorities',()=>{
 assert.deepEqual(taskMetadata(' Script ','2026-12-15','Alta'),{Título:'Script',Fecha:'2026-12-15',Prioridad:'Alta'});
 assert.equal(taskMetadata('Script','2026-02-30','Alta'),null);
 assert.equal(taskMetadata('Script','','unknown'),null);
 assert.equal(taskMetadata('','','Normal'),null);
});
