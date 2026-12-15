import {readTemplate,validateTemplate,safeUrl} from './email-studio.js';
const clean=v=>String(v??'').trim();
const norm=v=>clean(v).toLowerCase();
const validEmail=v=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(clean(v))&&!/[\r\n]/.test(v);
const amount=v=>clean(v)!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
export function commercialChoices(module,row,today){
 const state=clean(row.Estado);
 if(module==='CRM')return ['thanks','renewal'];
 if(module==='Campañas')return [...(['Confirmada','Producción','Revisión','Entregada','Cerrada'].includes(state)?['welcome']:[]),...(clean(row.Brief)?['brief']:[]),...(['Entregada','Cerrada'].includes(state)?['complete']:[])];
 if(module==='Entregas')return [...(safeUrl(row['Enlace de revisión'])&&['Edición','En revisión','Cambios solicitados','Aprobado','Entregado'].includes(state)?['review']:[]),...(safeUrl(row['Enlace final'])&&['Aprobado','Entregado'].includes(state)&&clean(row['Fecha de aprobación'])?['delivery']:[])];
 if(module==='Ingresos'){
 const base=amount(row['Importe USD']),extra=clean(row['Extras USD'])?amount(row['Extras USD']):0,paid=amount(row['Cobrado USD']);
 const total=base===null||extra===null?null:base+extra;
 const invoice=clean(row.Factura),due=clean(row['Fecha de vencimiento']);
 return [...(invoice&&total!==null&&total>0&&['Pendiente','Parcial'].includes(state)&&(paid!==null?paid<total:state==='Pendiente')&&/^\d{4}-\d{2}-\d{2}$/.test(due)&&due<=today?['invoice']:[]),...(invoice&&state==='Cobrado'&&total!==null&&total>0&&paid!==null&&paid>=total?['payment']:[])];
 }
 return [];
}
export function findCommercialRecipient(module,row,crm){
 if(module==='CRM')return validEmail(row.Correo)?clean(row.Correo):'';
 const brand=norm(module==='Ingresos'?row.Cliente:row.Marca);
 const matches=(crm||[]).filter(c=>brand&&norm(c.Marca)===brand);
 return matches.length===1&&validEmail(matches[0].Correo)?clean(matches[0].Correo):'';
}
export function prepareCommercialTemplate({module,row,key,lang,today,records}){
 if(!commercialChoices(module,row,today).includes(key)||!['en','es'].includes(lang))throw Error('El registro no reúne los requisitos para este correo.');
 const t=readTemplate(records,key,lang);const es=lang==='es';const context=[];
 const add=(label,value)=>{if(clean(value))context.push(label+': '+clean(value).replace(/[\r\n]+/g,' '))};
 add(es?'Marca':'Brand',module==='Ingresos'?row.Cliente:row.Marca);
 add(es?'Proyecto':'Project',module==='Ingresos'?row.Proyecto:module==='CRM'?'':row.Campaña||row.Título);
 if(module==='Entregas')add(es?'Versión':'Version',row.Versión);
 if(key==='review'||key==='delivery'){const link=safeUrl(row[key==='review'?'Enlace de revisión':'Enlace final']);if(!link)throw Error('Falta enlace HTTPS');context.push((es?'Enlace privado':'Private link')+': '+link);}
 if(['invoice','payment'].includes(key)){add(es?'Factura':'Invoice',row.Factura);if(key==='invoice')add(es?'Vencimiento':'Due date',row['Fecha de vencimiento']);}
 const next={...t,body:[t.body,...(context.length?['',...context]:[])].join('\n')};
 if(key==='review'||key==='delivery'){next.showCta=true;next.ctaUrl=safeUrl(row[key==='review'?'Enlace de revisión':'Enlace final']);next.ctaLabel=key==='review'?(es?'Revisar contenido':'Review content'):(es?'Abrir entrega final':'Open final delivery');}
 if(!validateTemplate(next))throw Error('Revisa la plantilla o los datos del proyecto.');
 return next;
}
export function mountCommercialEmail(root,{module,row,data,today,canLeave=()=>true}){
 const choices=commercialChoices(module,row,today);
 if(!choices.length)return;
 const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
 const panel=el('details');panel.className='crm-mail';panel.append(el('summary','Correo personalizado · Email Studio'),el('p','Crea un borrador en Gmail. No se enviará automáticamente. Verifica la información y los permisos de enlaces antes de enviarlo.'));
 const labels={thanks:'Agradecimiento',renewal:'Futura colaboración',welcome:'Bienvenida',brief:'Brief recibido',complete:'Colaboración completada',review:'Revisión de contenido',delivery:'Entrega final',invoice:'Recordatorio de factura',payment:'Confirmación de pago'};
 const type=el('select'),language=el('select'),recipient=el('input'),subject=el('input'),body=el('textarea');body.rows=8;recipient.type='email';recipient.value=findCommercialRecipient(module,row,data.CRM);recipient.required=true;subject.maxLength=180;body.maxLength=4000;
 for(const key of choices){const o=el('option',labels[key]);o.value=key;type.append(o)}
 for(const [v,l] of [['en','English'],['es','Español']]){const o=el('option',l);o.value=v;language.append(o)}
 const status=el('p');status.setAttribute('role','status');const send=el('button','Crear borrador personalizado en Gmail');send.type='button';
 let template=null,busy=false;
 const draw=()=>{try{template=prepareCommercialTemplate({module,row,key:type.value,lang:language.value,today,records:data.EmailTemplates});subject.value=template.subject;body.value=template.body;send.disabled=false;status.textContent='Diseño cargado desde Email Studio.'}catch(e){template=null;send.disabled=true;status.textContent=e.message}};
 const change=()=>{if(busy)return;send.textContent='Crear borrador personalizado en Gmail';draw()};type.onchange=change;language.onchange=change;
 for(const [name,input] of [['Plantilla',type],['Idioma',language],['Correo de la marca',recipient],['Asunto',subject],['Mensaje',body]]){const l=el('label',name);l.append(input);panel.append(l)}
 send.onclick=async()=>{if(busy||!template||!canLeave())return;const to=recipient.value.trim(),draft={...template,subject:subject.value.trim(),body:body.value};if(!validEmail(to)||!validateTemplate(draft)){status.textContent='Revisa destinatario, asunto y mensaje.';return}if(!commercialChoices(module,row,today).includes(draft.template)){status.textContent='Revisa el estado actual del registro.';return}if(!confirm('¿Crear un borrador para '+to+'? Las imágenes visibles tendrán enlaces no listados válidos durante 90 días. No se enviará ningún correo.'))return;
 busy=true;send.disabled=type.disabled=language.disabled=true;status.textContent='Creando borrador…';try{const res=await fetch('/v1/gmail/draft',{method:'POST',credentials:'include',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,subject:draft.subject,body:draft.body,lang:draft.lang,studioTemplate:draft}),signal:AbortSignal.timeout(30000)});const result=await res.json();if(!res.ok||result.state!=='draft_created'||!result.branded)throw Error();status.textContent='Borrador creado. No enviado. Revísalo en Gmail.';const toast=el('div','✓ Borrador creado en Gmail');toast.setAttribute('role','status');toast.style.cssText='position:fixed;z-index:10000;top:calc(env(safe-area-inset-top,0px) + 12px);left:50%;transform:translateX(-50%);max-width:calc(100vw - 32px);padding:10px 15px;border-radius:12px;background:#292929;color:white;font-size:13px;text-align:center;pointer-events:none';panel.append(toast);setTimeout(()=>toast.remove(),3000);send.textContent='Borrador creado ✓';}catch{status.textContent='No se confirmó el borrador. Revisa Gmail antes de reintentar.';send.textContent='Comprobar Gmail antes de reintentar';}finally{busy=false;type.disabled=language.disabled=false}};
 const gmail=el('a','Abrir Gmail');gmail.href='https://mail.google.com/mail/';gmail.target='_blank';gmail.rel='noopener noreferrer';panel.append(send,gmail,status);root.append(panel);draw();
}
