import test from 'node:test';
import assert from 'node:assert/strict';
import {validCollections,compareCollections,mergeMissing} from '../recovery-center.js';
test('comparison detects different versions even with same counts',()=>{assert.deepEqual(compareCollections({Tareas:[{Título:'a'}]},{Tareas:[{Título:'b'}]}),[{name:'Tareas',local:1,remote:1,equal:false}])});
test('recovery adds only selected missing versions and preserves originals',()=>{const local={Tareas:[{Título:'a',Estado:'local'}],CRM:[{Marca:'X'}]},source={Tareas:[{Título:'a',Estado:'remote'},{Título:'a',Estado:'local'}],CRM:[{Marca:'Y'}]};const result=mergeMissing(local,source,['Tareas']);assert.equal(result.added,1);assert.equal(result.records.Tareas.length,2);assert.deepEqual(result.records.CRM,local.CRM);assert.equal(local.Tareas.length,1);assert.equal(mergeMissing(result.records,source,['Tareas']).added,0)});
test('invalid or unsafe collections are rejected',()=>{assert.equal(validCollections(JSON.parse('{"__proto__":[]}')),false);assert.equal(validCollections({Tareas:[null]}),false);assert.throws(()=>mergeMissing({}, {Tareas:'bad'},['Tareas']))});
