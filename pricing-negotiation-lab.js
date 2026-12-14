export const negotiationScenarios=[
 ['budget','The budget is only $150. Can you include three videos?','Thanks for sharing your budget. I can offer a smaller package or adjust the deliverables to fit it.','Reduce el alcance, no tu tarifa automáticamente.'],
 ['rights','Can we use your video in paid ads forever?','I offer paid usage licenses for a defined period. Could you confirm the channels and duration?','Define tiempo, canales, territorio y renovación.'],
 ['raw','Could you include all the raw footage for free?','Raw footage is a separate deliverable. I can include it in a revised quote.','Diferencia material editado de originales.'],
 ['exclusive','We need six months of exclusivity.','Could you specify the competitors and product category? I can quote exclusivity separately.','Limita el alcance de exclusividad y considera oportunidades perdidas.'],
 ['revision','Can you reshoot everything after approval?','I can review the new scope and provide a separate quote for a reshoot.','Distingue revisión acordada de trabajo nuevo.'],
 ['payment','Can we pay after the campaign generates sales?','I prefer an agreed production fee and payment schedule independent of campaign performance.','No garantices ventas; acuerda condiciones claras.']
];
export function calculateQuote(values){
 const n=k=>{const v=Number(values[k]);return Number.isFinite(v)?Math.max(0,Math.min(v,1000000)):0};
 const count=Math.floor(n('count')),base=n('rate')*count,license=base*n('license')/100,raw=base*n('raw')/100,exclusive=base*n('exclusive')/100,extras=n('extras'),subtotal=base+license+raw+exclusive+extras,discount=subtotal*Math.min(100,n('discount'))/100,total=Math.round((subtotal-discount)*100)/100,cost=n('expenses')+n('hours')*n('hourly'),profit=total-cost;
 return {base,license,raw,exclusive,extras,discount,total,cost,profit,margin:total?profit/total*100:0,deposit:Math.round(total*Math.min(100,n('deposit')))/100};
}
export function mountPricingLab(view,data,save){
 const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
 const button=(text,fn)=>{const b=make('button',text);b.type='button';b.onclick=fn;return b};
 const key='Pricing & Negotiation Lab',rows=()=>Array.isArray(data[key])?data[key]:[];
 const persist=(id,patch)=>{const before=data[key],old=rows(),next={...old.find(r=>r.id===id),id,...patch};data[key]=old.some(r=>r.id===id)?old.map(r=>r.id===id?next:r):[...old,next];if(!save()){if(before===undefined)delete data[key];else data[key]=before;return false}return true};
 const root=make('section');root.setAttribute('aria-label','Pricing & Negotiation Lab');view.append(root);
 let active=rows().find(r=>r.kind==='quote')?.id||null;
 const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v);
 const draw=()=>{root.replaceChildren();root.append(make('h2','Pricing & Negotiation Lab'),make('p','Estima tarifas, costos y licencias. Todos los precios son ejemplos editables, no tarifas de mercado garantizadas.'));
 const status=make('p');status.setAttribute('role','status');
 root.append(button('Nuevo presupuesto',()=>{const id=crypto.randomUUID();if(persist(id,{kind:'quote',title:'Nuevo presupuesto',count:'1',rate:'200',license:'0',raw:'0',exclusive:'0',extras:'0',discount:'0',deposit:'50',expenses:'0',hours:'0',hourly:'0',days:'30'})){active=id;draw()}else status.textContent='No se pudo guardar.'}));
 const quotes=rows().filter(r=>r.kind==='quote');if(quotes.length){
 if(!quotes.some(r=>r.id===active))active=quotes[0].id;const id=active,record=()=>rows().find(r=>r.id===id);
 const picker=make('select');picker.setAttribute('aria-label','Presupuesto');quotes.forEach(r=>{const o=make('option',r.title||'Sin título');o.value=r.id;picker.append(o)});picker.value=id;picker.onchange=()=>{active=picker.value;draw()};root.append(picker);
 const result=make('p');result.setAttribute('aria-live','polite');const refresh=()=>{const q=calculateQuote(record());result.textContent='Total: '+money(q.total)+' · Depósito: '+money(q.deposit)+' · Saldo: '+money(q.total-q.deposit)+' · Costos estimados: '+money(q.cost)+' · Ganancia estimada antes de impuestos: '+money(q.profit)+' · Margen: '+q.margin.toFixed(1)+'%'};
 const field=(label,k,type='text')=>{const wrap=make('label',label),input=make(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;if(type==='number'){input.min='0';input.step='any'}input.setAttribute('aria-label',label);input.value=record()[k]??'';input.oninput=()=>{if(persist(id,{[k]:input.value})){status.textContent='Guardado local.';if(k==='title'){const o=Array.from(picker.options).find(o=>o.value===id);if(o)o.textContent=input.value||'Sin título'}refresh()}else status.textContent='No se pudo guardar.'};wrap.append(input);root.append(wrap)};
 field('Nombre del paquete','title');field('Marca / cliente','client');field('Entregables y revisiones incluidas','scope','textarea');for(const [label,k] of [['Cantidad de videos','count'],['Tarifa por video USD','rate'],['Licencia publicitaria %','license'],['Duración de licencia en días','days'],['Raw footage %','raw'],['Exclusividad %','exclusive'],['Extras USD','extras'],['Descuento %','discount'],['Depósito %','deposit'],['Gastos directos USD','expenses'],['Horas estimadas','hours'],['Valor de tu hora USD','hourly']])field(label,k,'number');field('Canales, territorio y exclusividad acordada','terms','textarea');root.append(result);refresh();
 const exportText=()=>{const r=record(),q=calculateQuote(r);return ['UGC PROJECT ESTIMATE',r.title,r.client||'',r.scope||'Scope to be agreed', 'Videos: '+Math.floor(Math.max(0,Math.min(1000000,Number(r.count)||0))), 'Production: '+money(q.base),'Paid usage: '+money(q.license)+' / '+(r.days||'0')+' days','Raw footage: '+money(q.raw),'Exclusivity: '+money(q.exclusive),'Extras: '+money(q.extras),'Discount: '+money(q.discount),'Total: '+money(q.total),'Deposit: '+money(q.deposit),'Balance: '+money(q.total-q.deposit),r.terms||'Usage terms subject to agreement','Estimate only; final scope and terms subject to written approval.'].join('\n')};
 root.append(button('Descargar presupuesto EN (.txt)',()=>{const url=URL.createObjectURL(new Blob([exportText()],{type:'text/plain;charset=utf-8'}));const a=make('a');a.href=url;a.download='ugc-estimate.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}));
 }
 const practice=make('details');practice.append(make('summary','Negotiation Lab · seis simulaciones'));for(const [id,question,example,tip] of negotiationScenarios){const item=make('article');item.append(make('h3',question),make('p',tip));const reply=make('textarea');reply.setAttribute('aria-label','Respuesta '+id);reply.placeholder='Escribe tu respuesta en inglés';reply.value=rows().find(r=>r.id==='practice-'+id)?.response||'';reply.oninput=()=>{status.textContent=persist('practice-'+id,{kind:'practice',response:reply.value})?'Guardado local.':'No se pudo guardar.'};const reveal=make('details');reveal.append(make('summary','Ver ejemplo de respuesta'),make('p',example));item.append(reply,reveal);practice.append(item)}root.append(practice,status);
 };draw();
}
