const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
const presets:[string,string,string][]=[
 ['Google Drive','Archivos y originales','https://drive.google.com/'],
 ['Notion','Guiones, planificación y biblioteca','https://www.notion.so/'],
 ['Metricool','Calendario y métricas sociales','https://app.metricool.com/'],
 ['ElevenLabs','Voz y narración','https://elevenlabs.io/'],
 ['Canva','Diseño y Media Kit','https://www.canva.com/'],
 ['CapCut','Edición de videos','https://www.capcut.com/'],
 ['GitHub','Código de este Studio','https://github.com/thelaunchera/tech-ugc-studio']
];
const safe=(value:string)=>{try{const u=new URL(value.trim());return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
export function renderIntegrations(root:HTMLElement){
 const section=el('section');section.className='tool-panel';
 section.append(el('h2','Integration Center'),el('p','Accesos directos desde el Studio. Guardar una URL no conecta una API ni autoriza a un servicio. Nunca introduzcas contraseñas, tokens o claves aquí.'));
 let saved:Record<string,string>={};try{saved=JSON.parse(localStorage.getItem('ugc-integration-links-v1')||'{}')}catch{}
 const cards=el('div');cards.className='integrations-grid';
 for(const [name,description,home] of presets){
  const tile=el('article');tile.className='integration-tile';
  tile.append(el('h3',name),el('p',description));
  const link=el('a','Abrir '+name);link.href=safe(saved[name]||'')||home;link.target='_blank';link.rel='noopener noreferrer';
  const label=el('label','URL de tu espacio (opcional)');
  const input=el('input') as HTMLInputElement;input.type='url';input.autocomplete='url';input.value=saved[name]||'';label.append(input);
  const note=el('p','Acceso directo · conexión API no verificada');note.className='muted';
  const save=el('button','Guardar enlace');save.onclick=()=>{
   const value=safe(input.value);
   if(input.value.trim()&&!value){note.textContent='Introduce una URL HTTPS válida';return}
   if(value)saved[name]=value;else delete saved[name];
   try{localStorage.setItem('ugc-integration-links-v1',JSON.stringify(saved));
     link.href=value||home;note.textContent='Enlace guardado en este dispositivo · conexión API no verificada';
   }catch(e){note.textContent='No se pudo guardar: '+String(e)}
  };
  tile.append(link,label,save,note);cards.append(tile);
 }
 section.append(cards);root.append(section);
}
