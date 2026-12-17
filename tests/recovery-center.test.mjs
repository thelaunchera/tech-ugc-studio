import test from 'node:test';
import assert from 'node:assert/strict';
import {validCollections,compareCollections,mergeMissing} from '../recovery-center.js';
test('comparison detects different versions even with same counts',()=>{assert.deepEqual(compareCollections({Tareas:[{Título:'a'}]},{Tareas:[{Título:'b'}]}),[{name:'Tareas',local:1,remote:1,equal:false}])});
test('recovery adds only selected missing versions and preserves originals',()=>{const local={Tareas:[{Título:'a',Estado:'local'}],CRM:[{Marca:'X'}]},source={Tareas:[{Título:'a',Estado:'remote'},{Título:'a',Estado:'local'}],CRM:[{Marca:'Y'}]};const result=mergeMissing(local,source,['Tareas']);assert.equal(result.added,1);assert.equal(result.records.Tareas.length,2);assert.deepEqual(result.records.CRM,local.CRM);assert.equal(local.Tareas.length,1);assert.equal(mergeMissing(result.records,source,['Tareas']).added,0)});
test('invalid or unsafe collections are rejected',()=>{assert.equal(validCollections(JSON.parse('{"__proto__":[]}')),false);assert.equal(validCollections({Tareas:[null]}),false);assert.throws(()=>mergeMissing({}, {Tareas:'bad'},['Tareas']))});

import {collectAccountBackup,verifyAccountBackup} from '../account-backup.js';
test('account backup lists included and unavailable sections, never claims to contain media bytes',async()=>{
 const responses={'/v1/portfolio/settings':{settings:{title:'Example'}},'/v1/portfolio/settings/draft':{revision:2,draft:null},'/v1/public-portfolio':{items:[]}};
 const p=await collectAccountBackup({readRemote:async()=>({revision:3,payload:{records:{CRM:[{Marca:'Example'}]}}}),readJson:async path=>{if(!responses[path])throw Error('Unavailable');return responses[path]},listMedia:async({offset})=>offset===0?{items:[{mediaId:'a',sizeBytes:20}],nextOffset:50}:{items:[{mediaId:'b',sizeBytes:50}],nextOffset:null}});
 assert.deepEqual(verifyAccountBackup(p),{included:5,total:6,files:2});assert.equal(p.coverage.preferences,'unavailable');assert.equal(p.mediaBytesIncluded,false);assert.equal(p.sections.workspace.revision,3);
 assert.throws(()=>verifyAccountBackup({...p,sections:{}}));
});
test('invalid or duplicate media inventory is reported unavailable without hiding other sections',async()=>{
 const p=await collectAccountBackup({readRemote:async()=>({revision:1,payload:{records:{}}}),readJson:async()=>{throw Error()},listMedia:async()=>({items:[{mediaId:'a',sizeBytes:1},{mediaId:'a',sizeBytes:1}],nextOffset:null})});
 assert.equal(p.coverage.mediaInventory,'unavailable');assert.equal(p.coverage.workspace,'included');
});
