import {backupCenter} from './backup-center.js?v=backup-2';
const root=document.getElementById('restore');
backupCenter(root);
const input=root.querySelector('input[type=file]');
input.setAttribute('aria-label','Seleccionar respaldo del Studio');
root.querySelector('section > p').textContent='El respaldo combina los registros y conserva el borrador existente si hay conflicto. Guarda el JSON privado en Archivos. No se envía al servidor.';
