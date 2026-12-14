import test from 'node:test';
import assert from 'node:assert/strict';
import {recordingDrills,qualityChecks,mountRecordingLab} from '../recording-lab.js';
class Element{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.value='';}append(...c){this.children.push(...c)}replaceChildren(){this.children=[]}setAttribute(k,v){this.attrs[k]=v}}
globalThis.document={createElement:t=>new Element(t)};
const all=(n,p)=>[...(p(n)?[n]:[]),...n.children.flatMap(c=>all(c,p))];
const mount=(data,save=()=>true,load=()=>{})=>{const root=new Element('main');mountRecordingLab(root,data,save,load);return root};
test('six unique drills with scripts and shot lists',()=>{assert.equal(recordingDrills.length,6);assert.equal(new Set(recordingDrills.map(d=>d[0])).size,6);for(const d of recordingDrills){assert.ok(d[3]);assert.ok(d[4].length>=3)}assert.equal(qualityChecks.length,8)});
test('quality and notes persist without modifying other collections',()=>{const data={Producción:[{Título:'Demo'}]};const root=mount(data);const c=all(root,n=>n.type==='checkbox')[0];c.checked=true;c.onchange();const note=all(root,n=>n.tag==='textarea')[0];note.value='Try again';note.oninput();const restored=JSON.parse(JSON.stringify(data));const reopened=mount(restored);assert.equal(all(reopened,n=>n.type==='checkbox')[0].checked,true);assert.equal(all(reopened,n=>n.tag==='textarea')[0].value,'Try again');assert.deepEqual(data.Producción,[{Título:'Demo'}])});
test('failed check save rolls back and teleprompter only loads on request',()=>{const data={},calls=[];const root=mount(data,()=>false,s=>calls.push(s));const c=all(root,n=>n.type==='checkbox')[0];c.checked=true;c.onchange();assert.equal(c.checked,false);assert.equal(data['Recording Lab'],undefined);assert.deepEqual(calls,[]);all(root,n=>n.tag==='button')[0].onclick();assert.deepEqual(calls,[recordingDrills[0][3]])});
