import test from 'node:test';
import assert from 'node:assert/strict';
import {englishPractices,pronunciationWords,mountEnglishLab} from '../professional-english-lab.js';
class Element{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.value='';this.textContent=''}append(...c){this.children.push(...c)}replaceChildren(){this.children=[]}setAttribute(k,v){this.attrs[k]=v}}
globalThis.document={createElement:t=>new Element(t)};
const all=(n,p)=>[...(p(n)?[n]:[]),...n.children.flatMap(c=>all(c,p))];
const field=(n,label)=>all(n,x=>x.attrs['aria-label']===label)[0];
const click=(n,label)=>all(n,x=>x.tag==='button'&&x.textContent===label)[0].onclick();
const mount=(data,save=()=>true,load=()=>{})=>{const root=new Element('main');mountEnglishLab(root,data,save,load);return root};
test('eight distinct scenarios and pronunciation entries',()=>{assert.equal(englishPractices.length,8);assert.equal(new Set(englishPractices.map(x=>x[0])).size,8);assert.equal(pronunciationWords.length,8);assert.ok(englishPractices.every(x=>x.length===7))});
test('response, completion and resume persist independently',()=>{const data={Producción:[{Título:'Demo'}]};const root=mount(data);click(root,'Completar práctica');assert.equal(data['Professional English Lab'],undefined);const input=field(root,'Mi respuesta en inglés');input.value='My response';input.oninput();click(root,'Completar práctica');assert.equal(data['Professional English Lab'][0].completed,true);const pick=field(root,'Escenario de inglés');pick.value='pricing';pick.onchange();const restored=JSON.parse(JSON.stringify(data));const reopened=mount(restored);assert.equal(field(reopened,'Escenario de inglés').value,'pricing');assert.deepEqual(restored.Producción,data.Producción)});
test('failed persistence rolls back and teleprompter requires explicit action',()=>{const data={},calls=[];const root=mount(data,()=>false,s=>calls.push(s));const input=field(root,'Mi respuesta en inglés');input.value='Draft';input.oninput();assert.equal(data['Professional English Lab'],undefined);assert.deepEqual(calls,[]);click(root,'Practicar frase en teleprompter');assert.deepEqual(calls,[englishPractices[0][3]])});
