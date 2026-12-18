import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryPlan} from '../studio-sync-state.js';
const old={Tareas:[{Título:'Old'}]},newer={Tareas:[{Título:'New'}]},local={Tareas:[{Título:'Local edit'}]};
const base={enabled:true,localRevision:'1',localRecords:old,remote:{revision:2,payload:{records:newer}},dirty:false};
test('clean device may download newer revision',()=>assert.equal(recoveryPlan(base),'download'));
test('dirty or unknown legacy device never silently overwrites newer cloud revision',()=>{for(const dirty of [true,null,undefined])assert.equal(recoveryPlan({...base,dirty}),'review')});
test('offline edit retries only against original revision',()=>{assert.equal(recoveryPlan({...base,localRecords:local,dirty:true,remote:{revision:1,payload:{records:old}}}),'retry');assert.equal(recoveryPlan({...base,localRecords:local,dirty:true}),'review')});
test('lost acknowledgement is reconciled by matching records',()=>assert.equal(recoveryPlan({...base,localRecords:newer,dirty:true}),'acknowledge'));
test('invalid revision, metadata or opt-out is never overwritten',()=>{assert.equal(recoveryPlan({...base,enabled:false}),'disabled');for(const remote of [{revision:0,payload:{records:{}}},{revision:2,payload:{records:[]}},{revision:2,payload:{records:newer,extra:true}}])assert.equal(recoveryPlan({...base,remote}),'review');assert.equal(recoveryPlan({...base,localRevision:''}),'review')});

import {workspaceRetryDelay,mayRefreshWorkspace} from '../studio-sync-state.js';
test('transient retries are bounded and exponential',()=>{assert.deepEqual([0,1,2,3,4,5].map(workspaceRetryDelay),[2000,4000,8000,16000,null,null]);assert.equal(workspaceRetryDelay(-1),null)});
test('foreground auto-refresh never interrupts an editor or focused input',()=>{assert.equal(mayRefreshWorkspace('Dashboard'),true);for(const m of ['AI Video Lab','Thumbnail Studio','Carousel Studio','Portfolio','Campañas','Clips'])assert.equal(mayRefreshWorkspace(m),false);for(const flags of [{unsaved:true},{saving:true},{focused:true}])assert.equal(mayRefreshWorkspace('Dashboard',flags),false)});

import {recoverArchivedContacts} from '../studio-sync-state.js';
test('explicit local archive reconciles against newer cloud without losing campaigns or notes',()=>{
 const local={CRM:[{Marca:'Example',Correo:'hello@example.com',Estado:'Archivada','Estado anterior al archivo':'Contactada'}],Campañas:[{Título:'Old'}]};
 const cloud={CRM:[{Marca:'Example',Correo:'hello@example.com',Estado:'Contactada',Respuesta:'Remote update'},{Marca:'Other',Estado:'Contactada'}],Campañas:[{Título:'New'}]};
 const r=recoverArchivedContacts(local,cloud);
 assert.deepEqual(r.brands,['Example']);assert.equal(r.records.CRM[0].Estado,'Archivada');assert.equal(r.records.CRM[0].Respuesta,'Remote update');assert.equal(r.records.CRM[1].Estado,'Contactada');assert.deepEqual(r.records.Campañas,cloud.Campañas);assert.equal(cloud.CRM[0].Estado,'Contactada');
 for(const changed of [{...cloud,CRM:[{...cloud.CRM[0],Estado:'Aceptada'}]},{...cloud,CRM:[{...cloud.CRM[0],Correo:'different@example.com'}]},{...cloud,CRM:[cloud.CRM[0],cloud.CRM[0]]}])assert.deepEqual(recoverArchivedContacts(local,changed).brands,[]);
});
test('missing local records do not archive remote prospects',()=>assert.deepEqual(recoverArchivedContacts({CRM:[]},{CRM:[{Marca:'Example',Estado:'Contactada'}]}).brands,[]));
