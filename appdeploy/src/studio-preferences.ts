const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
const safeGet=(k:string)=>{try{return localStorage.getItem(k)||''}catch{return ''}};
export function loadAppearance(){
 try{document.body.classList.toggle('studio-dark',safeGet('ugc-theme')==='dark')}catch{}
}
export function renderPreferences(root:HTMLElement,modules:string[]){
 const section=el('section');section.className='tool-panel';
 section.append(el('h2','Preferencias del Studio'),el('p','Ajustes del dispositivo. Todos los registros profesionales están protegidos por tu cuenta en AppDeploy.'));
 const container=el('div');container.className='settings-grid';
 const appearance=el('label','Apariencia');
 const theme=el('select') as HTMLSelectElement;
 for(const [value,label] of [['light','Claro'],['dark','Oscuro']]){
  const option=new Option(label,value);theme.append(option);
 }
 theme.value=safeGet('ugc-theme')||'light';
 theme.onchange=()=>{localStorage.setItem('ugc-theme',theme.value);loadAppearance()};
 appearance.append(theme);
 const preferred=el('label','Pantalla de inicio');
 const select=el('select') as HTMLSelectElement;
 for(const module of modules)select.append(new Option(module,module));
 select.value=safeGet('ugc-start-module')||'Dashboard';
 select.onchange=()=>localStorage.setItem('ugc-start-module',select.value);
 preferred.append(select);
 const profile=el('label','Nombre de perfil');
 const name=el('input') as HTMLInputElement;name.value=safeGet('ugc-display-name');name.maxLength=90;
 const save=el('button','Guardar nombre');
 const status=el('p');status.setAttribute('role','status');
 save.onclick=()=>{try{localStorage.setItem('ugc-display-name',name.value.trim());status.textContent='Nombre guardado en este dispositivo.'}catch(e){status.textContent='No se pudo guardar: '+String(e)}};
 profile.append(name,save,status);
 container.append(appearance,preferred,profile);
 section.append(container,el('p','Idioma del Studio: español. Portfolio público: inglés. Horario editorial: America/New_York.'));
 root.append(section);
}
