import {backupCenter} from "./backup-center.js";
import {migrationDiagnostics} from "./migration-diagnostics.js";
export function settingsCenter(root,{navigate,modules}){
const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
const read=(k,f='')=>{try{return localStorage.getItem(k)??f}catch{return f}};
const section=el('section');section.append(el('h3','Preferencias del Studio'));
const field=(label,options,value)=>{const l=el('label',label),s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o)}s.value=value;l.append(s);section.append(l);return s};
const theme=field('Apariencia',[['light','Claro'],['dark','Oscuro']],read('ugc-theme','light'));
theme.onchange=()=>{try{localStorage.setItem('ugc-theme',theme.value);document.body.classList.toggle('dark',theme.value==='dark')}catch{alert('No se pudo guardar')}};
const start=field('Pantalla al iniciar una sesión nueva',modules.map(m=>[m,m]),read('ugc-start-module','Dashboard'));start.onchange=()=>{try{localStorage.setItem('ugc-start-module',start.value)}catch{alert('No se pudo guardar')}};
section.append(el('p','Idioma actual: español. Portfolio público: inglés. Traducción completa del Studio pendiente.'),el('p','Calendario: hora del Este (America/New_York).'));
const name=el('input');name.value=read('ugc-display-name');const label=el('label','Nombre de perfil local');label.append(name);const save=el('button','Guardar perfil');save.onclick=()=>{try{localStorage.setItem('ugc-display-name',name.value.trim());alert('Perfil local guardado')}catch{alert('No se pudo guardar')}};section.append(label,save);
const backup=el('button','Ir al respaldo completo ↓');backup.type='button';backup.onclick=()=>{document.getElementById('ugc-full-backup')?.scrollIntoView({behavior:'smooth',block:'start'})};section.append(backup,el('p','El respaldo completo que aparece debajo incluye registros, configuración del Portfolio y archivos multimedia locales. Guárdalo fuera del teléfono. Los archivos multimedia locales no se sincronizan con los registros.'));
const sync=el('section');sync.append(el('h3','Datos y respaldo'),el('p','La sincronización de registros privados está disponible desde Integraciones. Comprueba allí su estado en este dispositivo.'),el('p','Las fotos y videos locales requieren respaldo independiente. Conserva los originales antes de borrar datos de Safari o cambiar de teléfono.'));const open=el('button','Ver estado de sincronización');open.type='button';open.onclick=()=>navigate('Integraciones');sync.append(open);root.append(section,sync);const advanced=el('details');advanced.append(el('summary','Diagnóstico técnico'));root.append(advanced);migrationDiagnostics(advanced);backupCenter(root)
}