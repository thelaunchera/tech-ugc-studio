import {makeControlTabs} from "./studio-control-tabs.js";
import {backupCenter} from "./backup-center.js";
import {migrationDiagnostics} from "./migration-diagnostics.js";
import {mountRecoveryCenter} from './recovery-center.js';
export function settingsCenter(root,{navigate,modules,readRemote,applyRecovery}){
const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
const read=(k,f='')=>{try{return localStorage.getItem(k)??f}catch{return f}};
const {panels}=makeControlTabs(root,[['preferences','Preferencias'],['backup','Respaldo'],['recovery','Recuperación'],['advanced','Diagnóstico']],'ugc-settings-tab');
const section=el('section');section.append(el('h3','Preferencias del Studio'));
const field=(label,options,value)=>{const l=el('label',label),s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o)}s.value=value;l.append(s);section.append(l);return s};
const theme=field('Apariencia',[['light','Claro'],['dark','Oscuro']],read('ugc-theme','light'));
theme.onchange=()=>{try{localStorage.setItem('ugc-theme',theme.value);document.body.classList.toggle('dark',theme.value==='dark')}catch{alert('No se pudo guardar')}};
const start=field('Pantalla al iniciar una sesión nueva',modules.map(m=>[m,m]),read('ugc-start-module','Dashboard'));start.onchange=()=>{try{localStorage.setItem('ugc-start-module',start.value)}catch{alert('No se pudo guardar')}};
section.append(el('p','Idioma actual: español. Portfolio público: inglés. Traducción completa del Studio pendiente.'),el('p','Calendario: hora del Este (America/New_York).'));
const name=el('input');name.value=read('ugc-display-name');const label=el('label','Nombre de perfil local');label.append(name);const save=el('button','Guardar perfil');save.onclick=()=>{try{localStorage.setItem('ugc-display-name',name.value.trim());alert('Perfil local guardado')}catch{alert('No se pudo guardar')}};section.append(label,save);

const sync=el('section');sync.append(el('h3','Datos y respaldo'),el('p','La sincronización de registros privados está disponible desde Integraciones. Comprueba allí su estado en este dispositivo.'),el('p','Las fotos y videos locales requieren respaldo independiente. Conserva los originales antes de borrar datos de Safari o cambiar de teléfono.'));const open=el('button','Ver estado de sincronización');open.type='button';open.onclick=()=>navigate('Integraciones');sync.append(open);panels.preferences.append(section);panels.backup.append(sync);backupCenter(panels.backup);mountRecoveryCenter(panels.recovery,{readRemote,applyRecovery});migrationDiagnostics(panels.advanced)
}