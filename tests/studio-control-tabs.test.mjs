import test from 'node:test';
import assert from 'node:assert/strict';
import {makeControlTabs,matchesMessage,uniqueAlerts,buildStudioAlerts} from '../studio-control-tabs.js';
class Node{constructor(){this.children=[];this.attrs={}}append(...nodes){this.children.push(...nodes)}setAttribute(k,v){this.attrs[k]=v}focus(){}}
globalThis.document={createElement:()=>new Node()};
test('control tabs retain content and hide inactive panels',()=>{const root=new Node();const {panels,show}=makeControlTabs(root,[['a','A'],['b','B']],'test');assert.equal(panels.a.hidden,false);const child=new Node();panels.a.append(child);show('b');assert.equal(panels.a.hidden,true);assert.equal(panels.b.hidden,false);show('a');assert.equal(panels.a.children[0],child)});
test('inbox search is limited to loaded message metadata',()=>{const m={subject:'Tech collaboration',from:'Brand',unread:true};assert.equal(matchesMessage(m,'tech',true),true);assert.equal(matchesMessage({...m,unread:false},'tech',true),false);assert.equal(matchesMessage(m,'missing'),false)});
test('identical alerts deduplicate without merging different categories or dates',()=>{const a={module:'Tareas',title:'Demo',date:'2026-12-14',pref:'Tareas pendientes'};assert.equal(uniqueAlerts([a,{...a},{...a,date:'2026-12-15'},{...a,module:'CRM'}]).length,3)});

test('Studio reminders honor ET date, actual follow-up dates, preferences, closed status and three-day horizon',()=>{
 const data={Inquiries:[{Marca:'New inquiry',Estado:'Nuevo','Fecha recibida':'2026-12-14'},{Marca:'Applied only',Estado:'Contactada'},{Marca:'Follow-up',Estado:'Abierto','Fecha de seguimiento':'2026-12-13'}],Campañas:[{Título:'Campaign',Estado:'Activa','Fecha de entrega':'2026-12-17'},{Título:'Closed',Estado:'Entregada','Fecha de entrega':'2026-12-14'}],Tareas:[{Título:'Invalid date',Fecha:'2026-02-30'},{Título:'Too far',Fecha:'2026-12-18'}],Ingresos:[{Proyecto:'Paid',Estado:'Cobrado','Importe USD':100,'Fecha de vencimiento':'2026-12-14'},{Proyecto:'Partial',Estado:'Parcial','Importe USD':100,'Cobrado USD':50,'Fecha de vencimiento':'2026-12-14'}]};
 const now=new Date('2026-12-15T03:00:00Z');
 assert.deepEqual(buildStudioAlerts(data,{},now).map(x=>[x.title,x.bucket]),[['Follow-up','overdue'],['New inquiry','today'],['Partial','today'],['Campaign','upcoming']]);
 assert.deepEqual(buildStudioAlerts(data,{'Recordatorio de seguimiento':false,'Nueva solicitud de colaboración':false},now).map(x=>x.title),['Partial','Campaign']);
});
