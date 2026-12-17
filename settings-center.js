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

// Motion-inspired preferences remain device-local and never change public portfolio settings.
const motion=el('section');motion.append(el('h3','Motion & accesibilidad'),el('p','Preferencias visuales de este dispositivo. No modifican el portafolio público.'));
const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
const motionField=(title,key,choices,fallback)=>{const l=el('label',title),select=el('select');for(const [v,t] of choices){const o=el('option',t);o.value=v;select.append(o)}select.value=read(key,fallback);if(!select.value)select.value=fallback;l.append(select);motion.append(l);return select};
const speed=motionField('Movimiento','ugc-motion-mode',[['system','Según el dispositivo'],['subtle','Suave'],['off','Desactivado']],'system');
const density=motionField('Densidad visual','ugc-workspace-density',[['comfortable','Cómoda'],['compact','Compacta']],'comfortable');
const buttons=motionField('Estilo de botones','ugc-button-style',[['soft','Redondeado'],['pill','Cápsula'],['square','Editorial']],'soft');
const hero=motionField('Hero del dashboard','ugc-dashboard-hero',[['glow','Luz suave'],['solid','Color sólido'],['editorial','Editorial']],'glow');
const apply=()=>{document.body.dataset.ugcMotion=speed.value;document.body.dataset.ugcDensity=density.value;document.body.dataset.ugcButtons=buttons.value;document.body.dataset.ugcHero=hero.value};
const saveMotion=el('button','Guardar preferencias');saveMotion.type='button';saveMotion.onclick=()=>{try{localStorage.setItem('ugc-motion-mode',speed.value);localStorage.setItem('ugc-workspace-density',density.value);localStorage.setItem('ugc-button-style',buttons.value);localStorage.setItem('ugc-dashboard-hero',hero.value);apply();status.textContent='Preferencias guardadas';setTimeout(()=>{status.textContent=''},3000)}catch{status.textContent='No se pudieron guardar las preferencias'}};motion.append(saveMotion,status);panels.preferences.append(section,motion);
const sync=el('section');sync.append(el('h3','Datos y respaldo'),el('p','La sincronización de registros privados está disponible desde Integraciones. Comprueba allí su estado en este dispositivo.'),el('p','Las fotos y videos locales requieren respaldo independiente. Conserva los originales antes de borrar datos de Safari o cambiar de teléfono.'));const open=el('button','Ver estado de sincronización');open.type='button';open.onclick=()=>navigate('Integraciones');sync.append(open);panels.backup.append(sync);backupCenter(panels.backup);mountRecoveryCenter(panels.recovery,{readRemote,applyRecovery});migrationDiagnostics(panels.advanced)
}