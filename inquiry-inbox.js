// Reads accepted public submissions through the authenticated owner endpoint.
export function mountInquiryInbox(root){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const panel=el('section');panel.append(el('h3','Solicitudes del portafolio'),el('p','Solicitudes recibidas y guardadas en Neon. Solo tú puedes verlas.'));
 const status=el('p');status.setAttribute('role','status');const results=el('div');const refresh=el('button','Actualizar solicitudes'),more=el('button','Cargar más');refresh.type=more.type='button';more.hidden=true;panel.append(refresh,status,results,more);root.append(panel);let next=null,generation=0;
 const labels={pending:'Agradecimiento pendiente',sending:'En proceso',accepted:'Aceptado por Resend',failed:'Envío pendiente de revisión'};
 async function load(append=false){const ticket=++generation;refresh.disabled=more.disabled=true;status.textContent='Cargando solicitudes…';try{
 const response=await fetch('/v1/inquiries?offset='+(append?next:0),{credentials:'include',cache:'no-store',redirect:'error'});if(!response.ok)throw Error('unavailable');const info=await response.json();if(!Array.isArray(info.items))throw Error('invalid');if(ticket!==generation||!panel.isConnected)return;
 if(!append)results.replaceChildren();for(const item of info.items){const card=el('article');const heading=el('h4',String(item.brand||''));const email=el('p',String(item.email||''));const detail=el('p',String(item.details||''));detail.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';card.append(heading,email,el('p',new Date(item.created_at).toLocaleString()),detail,el('p',labels[item.ack_state]||'Estado desconocido'));results.append(card)}
 next=Number.isSafeInteger(info.next)?info.next:null;more.hidden=next===null;status.textContent=(results.children.length?results.children.length+' solicitudes cargadas.':'Aún no hay solicitudes.')+(info.acknowledgmentConfigured?'':' El correo automático todavía necesita configuración.');
 }catch{if(ticket===generation&&panel.isConnected)status.textContent='No se pudieron cargar las solicitudes. Reintenta sin perder tus registros.'}finally{if(ticket===generation){refresh.disabled=more.disabled=false}}}
 refresh.onclick=()=>load();more.onclick=()=>load(true);void load();
}
