import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAcademy,lessons} from '../creator-academy.js';
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.value='';this.textContent='';}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children}
 setAttribute(key,value){this.attrs[key]=value}
 get options(){return this.children.filter(c=>c.tag==='option')}
}
globalThis.document={createElement:tag=>new Element(tag)};
function find(root,predicate){if(predicate(root))return root;for(const child of root.children){const result=find(child,predicate);if(result)return result}}
const field=(root,label)=>find(root,n=>n.attrs['aria-label']===label);
const click=(root,label)=>find(root,n=>n.tag==='button'&&n.textContent===label).onclick();
const input=(root,label,value)=>{const n=field(root,label);n.value=value;n.oninput()};
const choose=(root,label,value)=>{const n=field(root,label);n.value=value;n.onchange?.()};
const mount=(data,save=()=>true,navigate=()=>{})=>{const root=new Element('main');mountAcademy(root,data,save,navigate);return root};
const row=(data,id)=>data['Creator Academy']?.find(r=>r.id===id);
test('curriculum has twelve unique modules and valid answers',()=>{assert.equal(lessons.length,12);assert.equal(new Set(lessons.map(l=>l[0])).size,12);for(const l of lessons){assert.equal(l.length,8);assert.ok(Number.isInteger(l[7])&&l[7]>=0&&l[7]<l[6].length)}});
test('notes and practice autosave, resume survives serialization, other records unchanged',()=>{const data={Producción:[{Título:'Demo'}]};let saves=0;const root=mount(data,()=>{saves++;return true});input(root,'Apuntes del módulo','My notes');input(root,'Evidencia de práctica','Practice');choose(root,'Elegir módulo','camera');assert.equal(saves,3);const restored=JSON.parse(JSON.stringify(data));const reopened=mount(restored);assert.equal(field(reopened,'Elegir módulo').value,'camera');choose(reopened,'Elegir módulo','foundations');assert.equal(field(reopened,'Apuntes del módulo').value,'My notes');assert.equal(field(reopened,'Evidencia de práctica').value,'Practice');assert.deepEqual(restored.Producción,[{Título:'Demo'}])});
test('completion requires correct answer and evidence; wrong answer resets completion',()=>{const data={};const root=mount(data);click(root,'Completar módulo');assert.equal(row(data,'foundations'),undefined);choose(root,'Respuesta','0');click(root,'Comprobar respuesta');click(root,'Completar módulo');assert.equal(row(data,'foundations').completed,false);input(root,'Evidencia de práctica','Recorded');click(root,'Completar módulo');assert.equal(row(data,'foundations').completed,true);assert.equal(field(root,'Progreso de módulos').value,1);choose(root,'Elegir módulo','foundations');choose(root,'Respuesta','1');click(root,'Comprobar respuesta');assert.equal(row(data,'foundations').completed,false);assert.equal(field(root,'Progreso de módulos').value,0)});
test('failed save rolls back state and does not switch lesson',()=>{const data={};const root=mount(data,()=>false);input(root,'Apuntes del módulo','Not saved');assert.equal(data['Creator Academy'],undefined);choose(root,'Elegir módulo','camera');assert.equal(field(root,'Elegir módulo').value,'foundations');assert.equal(data['Creator Academy'],undefined)});
test('production and calendar navigation only occur on explicit action',()=>{const calls=[];const root=mount({},()=>true,m=>calls.push(m));assert.deepEqual(calls,[]);click(root,'Abrir Producción');click(root,'Abrir Calendario');assert.deepEqual(calls,['Producción','Calendario'])});
