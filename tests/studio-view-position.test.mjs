import test from 'node:test';
import assert from 'node:assert/strict';
import {readPosition,rememberPosition,restoreSelect,safeScroll} from '../studio-view-position.js';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('position patches preserve other preferences and isolate modules',()=>{const s=store();rememberPosition(s,'CRM',{query:'brand',scroll:42});rememberPosition(s,'CRM',{filter:'Active'});assert.deepEqual(readPosition(s,'CRM'),{query:'brand',scroll:42,filter:'Active'});assert.deepEqual(readPosition(s,'Clips'),{})});
test('corrupt or inaccessible storage does not block rendering',()=>{const s=store();s.setItem('ugc-view-position-v1:CRM','bad');assert.deepEqual(readPosition(s,'CRM'),{});const broken={getItem(){throw Error()},setItem(){throw Error()}};assert.equal(rememberPosition(broken,'CRM',{scroll:1}),false)});
test('removed filters are ignored and scroll is clamped to document bounds',()=>{const select={options:[{value:''},{value:'active'}],value:''};restoreSelect(select,'removed');assert.equal(select.value,'');restoreSelect(select,'active');assert.equal(select.value,'active');assert.equal(safeScroll(500,100),100);assert.equal(safeScroll(-5,100),0);assert.equal(safeScroll(NaN,100),0)});
