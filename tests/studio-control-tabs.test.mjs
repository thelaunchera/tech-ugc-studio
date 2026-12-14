import test from 'node:test';
import assert from 'node:assert/strict';
import {makeControlTabs,matchesMessage,uniqueAlerts} from '../studio-control-tabs.js';
class Node{constructor(){this.children=[];this.attrs={}}append(...nodes){this.children.push(...nodes)}setAttribute(k,v){this.attrs[k]=v}focus(){}}
globalThis.document={createElement:()=>new Node()};
test('control tabs retain content and hide inactive panels',()=>{const root=new Node();const {panels,show}=makeControlTabs(root,[['a','A'],['b','B']],'test');assert.equal(panels.a.hidden,false);const child=new Node();panels.a.append(child);show('b');assert.equal(panels.a.hidden,true);assert.equal(panels.b.hidden,false);show('a');assert.equal(panels.a.children[0],child)});
test('inbox search is limited to loaded message metadata',()=>{const m={subject:'Tech collaboration',from:'Brand',unread:true};assert.equal(matchesMessage(m,'tech',true),true);assert.equal(matchesMessage({...m,unread:false},'tech',true),false);assert.equal(matchesMessage(m,'missing'),false)});
test('identical alerts deduplicate without merging different categories or dates',()=>{const a={module:'Tareas',title:'Demo',date:'2026-12-14',pref:'Tareas pendientes'};assert.equal(uniqueAlerts([a,{...a},{...a,date:'2026-12-15'},{...a,module:'CRM'}]).length,3)});
