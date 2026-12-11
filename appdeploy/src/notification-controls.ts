import { notifications, api } from '@appdeploy/client';

const el=(tag:string,text='')=>{const node=document.createElement(tag);node.textContent=text;return node;};
export async function renderNotificationControls(root:HTMLElement):Promise<void>{
 const section=el('section');section.className='tool-panel';section.append(el('h2','Notificaciones y alertas'));
 const status=el('p','Comprobando compatibilidad…');status.setAttribute('role','status');section.append(status);
 const enable=el('button','Habilitar notificaciones push');enable.className='primary';
 const disable=el('button','Desactivar notificaciones en este dispositivo');
 enable.disabled=true;disable.disabled=true;
 section.append(enable,disable);
 root.append(section);
 const controls=el('div');controls.className='notification-preferences';
 section.append(el('h3','Qué avisos quieres recibir'),el('p','Tus preferencias se guardan en tu cuenta. Las categorías sin automatización activa no generan envíos por sí solas.'),controls);
 const names:Record<string,string>={inquiries:'Nuevas solicitudes de colaboración',followups:'Recordatorios de seguimiento',deliveries:'Entregas próximas',payments:'Pagos pendientes',content:'Contenido programado',tasks:'Tareas pendientes'};
 const feedback=el('p');feedback.setAttribute('role','status');section.append(feedback);
 void api.get('/api/notification-preferences').then(response=>{
   for(const [key,label] of Object.entries(names)){
     const wrap=el('label');wrap.className='notification-toggle';
     const check=el('input') as HTMLInputElement;check.type='checkbox';check.checked=response.data[key]!==false;
     wrap.append(check,document.createTextNode(label));controls.append(wrap);
     check.onchange=async()=>{
       const values=Object.fromEntries(Object.keys(names).map(k=>[k,(controls.querySelector(`[data-key="${k}"]`) as HTMLInputElement)?.checked!==false]));
       feedback.textContent='Guardando preferencias…';
       try{await api.put('/api/notification-preferences',values);feedback.textContent='Preferencias guardadas.'}
       catch(error){check.checked=!check.checked;feedback.textContent='No se pudieron guardar: '+String(error)}
     };
     check.dataset.key=key;
   }
 }).catch(error=>{feedback.textContent='No se pudieron cargar preferencias: '+String(error)});
 try{
  const environment=await notifications.getEnvironment();
  const guidance=await notifications.getEnableGuidance();
  status.textContent=guidance.message;
  if(environment.platform==='ios'&&environment.mode!=='pwa'){
    section.append(el('p','En iPhone: abre el sitio en Safari, toca Compartir → Añadir a pantalla de inicio, abre la aplicación instalada e inicia sesión. Luego habilita las notificaciones.'));
  }
  if(guidance.steps?.length){
    const list=el('ol');for(const step of guidance.steps)list.append(el('li',step));section.append(list);
  }
  enable.disabled=!environment.isSupported||!environment.canRequestPermission;
  disable.disabled=false;
  enable.onclick=async()=>{enable.disabled=true;
    try{await notifications.subscribe();status.textContent='Permiso y registro de este dispositivo completados. Prueba el envío con un inquiry real.';}
    catch(err){status.textContent='No se pudieron habilitar: '+String(err)}
    finally{enable.disabled=false}
  };
  disable.onclick=async()=>{disable.disabled=true;
    try{await notifications.unsubscribe();status.textContent='Notificaciones desactivadas en este dispositivo.';}
    catch(err){status.textContent='No se pudieron desactivar: '+String(err)}
    finally{disable.disabled=false}
  };
 }catch(error){status.textContent='Notificaciones no disponibles: '+String(error)}
}
