import test from 'node:test';
import assert from 'node:assert/strict';
import {mountCreativeDirection,creativeGuides,defaultPalette} from '../creative-direction-lab.js';
class Element{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.value='';this.textContent='';}append(...c){this.children.push(...c)}replaceChildren(){this.children=[]}setAttribute(k,v){this.attrs[k]=v}get options(){return this.children.filter(c=>c.tag==='option')}}
globalThis.document={createElement:t=>new Element(t)};
const all=(n,p)=>[...(p(n)?[n]:[]),...n.children.flatMap(c=>all(c,p))];
const field=(n,label)=>all(n,x=>x.attrs['aria-label']===label)[0];
const click=(n,label)=>all(n,x=>x.tag==='button'&&x.textContent===label)[0].onclick();
const input=(n,label,value)=>{const x=field(n,label);x.value=value;x.oninput()};
const mount=(data,save=()=>true)=>{const root=new Element('main');mountCreativeDirection(root,data,save);return root};
test('four guides and valid palette',()=>{assert.equal(creativeGuides.length,4);assert.equal(defaultPalette.length,4);assert.ok(defaultPalette.every(c=>/^#[0-9A-F]{6}$/.test(c)))});
test('concept, palette and storyboard persist and remain isolated',()=>{const data={Producción:[{Título:'Existing'}]};const root=mount(data);click(root,'Nuevo concepto creativo');input(root,'Nombre del concepto','Demo');input(root,'Color 1','#123456');input(root,'Visual / acción 1','Screen recording');click(root,'Añadir escena');input(root,'Duración (segundos) 2','7');const restored=JSON.parse(JSON.stringify(data));const reopened=mount(restored);assert.equal(field(reopened,'Nombre del concepto').value,'Demo');assert.equal(field(reopened,'Color 1').value,'#123456');assert.equal(field(reopened,'Visual / acción 1').value,'Screen recording');assert.equal(field(reopened,'Duración (segundos) 2').value,'7');click(reopened,'Eliminar escena 2');assert.equal(restored['Creative Direction Lab'][0].scenes.length,1);assert.deepEqual(restored.Producción,[{Título:'Existing'}])});
test('failed creation does not mutate workspace',()=>{const data={};const root=mount(data,()=>false);click(root,'Nuevo concepto creativo');assert.equal(data['Creative Direction Lab'],undefined)});
