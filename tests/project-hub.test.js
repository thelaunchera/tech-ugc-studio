import test from 'node:test';
import assert from 'node:assert/strict';
import {projectTasks,newSteps,done,workRequest} from '../project-hub.js';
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
