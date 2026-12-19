import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../device-records.js';

const key='ugc-studio-v1';
function fixture(){
 let state={revision:0,values:{}};
 const raw={getItem:k=>k===key?'old':null,setItem(){throw Error('QuotaExceededError')}};
 const open=()=>createStore(raw,structuredClone(state),async fn=>state=fn(structuredClone(state)),()=>{});
 return {open,read:()=>state.values};
}
test('restore with full Web Storage, keep rollback and reopen edited records',async()=>{
 const {open,read}=fixture();
 const store=open();
 await store.restoreLocal(new Map([[key,'merged']]),[[key,'old']]);
 assert.ok(Object.values(read()).includes('old'));
 assert.equal(open().getItem(key),'merged');
 store.setItem(key,'edit');
 store.setItem(key,'final');
 await new Promise(r=>setImmediate(r));
 assert.equal(open().getItem(key),'final');
});
test('reject stale restore without losing changes',async()=>{
 const {open}=fixture();
 const first=open(),second=open();
 await assert.rejects(first.restoreLocal(new Map([[key,'x']]),[[key,'wrong']]),/cambiaron/);
 assert.equal(open().getItem(key),'old');
 await first.restoreLocal(new Map([[key,'new']]),[[key,'old']]);
 await assert.rejects(second.restoreLocal(new Map([[key,'stale']]),[[key,'old']]),/pestaña/);
 assert.equal(open().getItem(key),'new');
});
