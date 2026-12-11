import { api } from '@appdeploy/client';
const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n};
const checks=[
 ['Acceso privado','Abrir el Studio sin sesión debe mostrar solo Inicio de sesión. Luego iniciar sesión y entrar al sidebar.'],
 ['Navegación móvil','Abrir menú ☰, cambiar de módulo, cerrar panel y usar Atrás dentro del Studio.'],
 ['Persistencia','Crear una idea de prueba, actualizar la página y confirmar que sigue allí.'],
 ['Recuperación antigua','En Ajustes importar respaldo del Studio original y revisar que los borradores y proyectos se conserven.'],
 ['Editor de portfolio','Añadir muestra, seleccionar foto/video privado, guardar, cambiar orden, revisar vista previa.'],
 ['Aprobación pública','Publicar únicamente una muestra aprobada y abrir el enlace público en Safari privado.'],
 ['Inquiries reales','Enviar una consulta desde el portfolio público y verificarla en Inquiries y Notificaciones.'],
 ['CRM','Vincular la consulta a un contacto existente o nuevo sin duplicarlo.'],
 ['PWA','Añadir Tech UGC a la pantalla de inicio desde Safari y abrirla como aplicación.'],
 ['Push','Dar permiso en la aplicación instalada, enviar aviso de prueba y comprobar su recepción real.'],
 ['Respaldo','Exportar copia, comprobar en Archivos, y probar importación sin sobrescribir registros existentes.'],
];
export function renderRealQA(root:HTMLElement){
 const section=el('section');section.className='tool-panel';
 section.append(el('h2','Verificación real · iPhone'),el('p','Estas comprobaciones las realizas tú con una sesión autorizada. Ninguna se marca como aprobada automáticamente.'));
 const status=el('p');status.setAttribute('role','status');
 const technical=el('button','Comprobar backend y persistencia');technical.className='primary';
 technical.onclick=async()=>{technical.disabled=true;status.textContent='Ejecutando verificación privada…';
  try{const r=await api.post('/api/qa/self-check',{});const c=r.data.checks;
    status.textContent='Auth: '+c.auth+' · Guardar: '+c.write+' · Leer: '+c.read+' · Limpiar prueba: '+c.delete;
  }catch(error){status.textContent='Falló la comprobación: '+String(error)}
  finally{technical.disabled=false}
 };
 const notify=el('button','Enviar push de prueba a este usuario');
 const msg=el('p');msg.setAttribute('role','status');
 notify.onclick=async()=>{notify.disabled=true;
  try{const response=await api.post('/api/qa/notify-self',{});
   msg.textContent='Envío solicitado: '+response.data.sent+' aceptados · '+response.data.failed+' fallidos. Comprueba si llegó al teléfono.';
  }catch(error){msg.textContent='No se pudo solicitar: '+String(error)}
  finally{notify.disabled=false}
 };
 const list=el('div');list.className='qa-checklist';
 for(const [title,description] of checks){
  const label=el('label');
  const box=el('input') as HTMLInputElement;box.type='checkbox';
  const text=el('span');text.append(el('strong',title),el('small',description));
  label.append(box,text);list.append(label);
 }
 const note=el('p','Los checks son un registro visual de esta sesión de prueba; no representan certificación automática ni se guardan como resultados del servidor. Si algo falla, anota el módulo y el mensaje exacto.');
 section.append(technical,status,notify,msg,list,note);root.append(section);
}
