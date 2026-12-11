import { notifications } from '@appdeploy/client';

const el=(tag:string,text='')=>{const node=document.createElement(tag);node.textContent=text;return node;};
export async function renderNotificationControls(root:HTMLElement):Promise<void>{
 const section=el('section');section.className='tool-panel';section.append(el('h2','Notificaciones y alertas'));
 const status=el('p','Comprobando compatibilidad…');status.setAttribute('role','status');section.append(status);
 const enable=el('button','Habilitar notificaciones push');enable.className='primary';
 const disable=el('button','Desactivar notificaciones en este dispositivo');
 enable.disabled=true;disable.disabled=true;
 section.append(enable,disable);
 root.append(section);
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
