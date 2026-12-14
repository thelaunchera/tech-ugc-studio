import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateQuote,negotiationScenarios,mountPricingLab} from '../pricing-negotiation-lab.js';
class Element{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value='';this.textContent=''}append(...c){this.children.push(...c)}replaceChildren(){this.children=[]}setAttribute(k,v){this.attrs[k]=v}get options(){return this.children.filter(c=>c.tag==='option')}}
globalThis.document={createElement:t=>new Element(t)};
const all=(n,p)=>[...(p(n)?[n]:[]),...n.children.flatMap(c=>all(c,p))];
const field=(n,label)=>all(n,x=>x.attrs['aria-label']===label)[0];
const click=(n,label)=>all(n,x=>x.tag==='button'&&x.textContent===label)[0].onclick();
const mount=(data,save=()=>true)=>{const root=new Element('main');mountPricingLab(root,data,save);return root};
test('quote calculates production, licenses, extras, discount, cost and deposit',()=>{const q=calculateQuote({count:3,rate:200,license:30,raw:50,exclusive:10,extras:60,discount:10,deposit:50,expenses:80,hours:5,hourly:30});assert.equal(q.base,600);assert.equal(q.license,180);assert.equal(q.raw,300);assert.equal(q.exclusive,60);assert.equal(q.total,1080);assert.equal(q.cost,230);assert.equal(q.profit,850);assert.equal(q.deposit,540)});
test('invalid values and excessive discounts do not create negative total',()=>{const q=calculateQuote({count:-3,rate:Infinity,discount:200,deposit:200,expenses:25});assert.equal(q.total,0);assert.equal(q.deposit,0);assert.equal(q.profit,-25);assert.equal(q.margin,0)});
test('saved quote and practice responses remain independent of existing records',()=>{const data={Producción:[{Título:'Demo'}]};const root=mount(data);click(root,'Nuevo presupuesto');const price=field(root,'Tarifa por video USD');price.value='300';price.oninput();const reply=field(root,'Respuesta budget');reply.value='My offer';reply.oninput();const reopened=mount(JSON.parse(JSON.stringify(data)));assert.equal(field(reopened,'Tarifa por video USD').value,'300');assert.equal(field(reopened,'Respuesta budget').value,'My offer');assert.deepEqual(data.Producción,[{Título:'Demo'}]);assert.equal(negotiationScenarios.length,6)});
test('failed creation rolls back',()=>{const data={};const root=mount(data,()=>false);click(root,'Nuevo presupuesto');assert.equal(data['Pricing & Negotiation Lab'],undefined)});
