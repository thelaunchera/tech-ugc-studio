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
