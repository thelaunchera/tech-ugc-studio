// Local-only directory: no private links in source, no network requests or workspace writes.
export const archiveKey='ugc-creative-archive-v1';
export function validateArchive(input){
 if(!Array.isArray(input)||input.length>200)throw Error('Catálogo inválido');
 const seen=new Set();
 const url=(v)=>{if(!v)return '';const u=new URL(v);if(u.protocol!=='https:'||!['drive.google.com','docs.google.com'].includes(u.hostname)||u.username||u.password||u.port)throw Error('Enlace de Google Drive inválido');return u.href};
 return input.map(r=>{const name=String(r.name||'').trim();if(!name||name.length>150||seen.has(name.toLowerCase()))throw Error('Nombre inválido o repetido');seen.add(name.toLowerCase());return {name,category:String(r.category||'').slice(0,150),folder:url(r.folder),prompts:url(r.prompts),files:(Array.isArray(r.files)?r.files:[]).slice(0,200).map(f=>({name:String(f.name||'').slice(0,200),url:url(f.url)})).filter(f=>f.name&&f.url)}});
}
export function mountCreativeArchive(host){
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const panel=make('section');panel.className='shoot-guide-panel';panel.dataset.workspacePanel='archive';
 panel.append(make('h3','Creative Archive'),make('p','Accesos privados a originales y prompts. Los archivos permanecen en Drive; sus permisos no cambian.'));
 const note=make('p','El catálogo de enlaces se guarda solo en este dispositivo. Importa el mismo catálogo en otro dispositivo si lo necesitas.');
 const input=make('input');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','Importar catálogo creativo');
 const status=make('p');status.setAttribute('role','status');const search=make('input');search.type='search';search.placeholder='Buscar campaña o categoría';search.setAttribute('aria-label','Buscar campaña');
 const list=make('div');let rows=[];try{rows=validateArchive(JSON.parse(localStorage.getItem(archiveKey)||'[]'))}catch{status.textContent='No se pudo leer el catálogo local.'}
 function link(name,url){const a=make('a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function render(){list.replaceChildren();const q=search.value.toLowerCase().trim();for(const r of rows.filter(r=>(r.name+' '+r.category).toLowerCase().includes(q))){const card=make('details');card.className='record-detail';card.append(make('summary',r.name+' · '+r.category));const actions=make('div');actions.className='creator-actions';if(r.folder)actions.append(link('Abrir carpeta',r.folder));if(r.prompts)actions.append(link('Prompts originales',r.prompts));card.append(actions);for(const f of r.files){const p=make('p');p.append(link(f.name,f.url));card.append(p)}list.append(card)}if(!rows.length)list.append(make('p','Importa el catálogo de enlaces para empezar.'))}
 input.onchange=async()=>{try{const f=input.files?.[0];if(!f)return;if(f.size>1000000)throw Error('Catálogo demasiado grande');const next=validateArchive(JSON.parse(await f.text()));const merged=new Map(rows.map(r=>[r.name.toLowerCase(),r]));for(const r of next)merged.set(r.name.toLowerCase(),r);const combined=validateArchive([...merged.values()]);localStorage.setItem(archiveKey,JSON.stringify(combined));rows=combined;status.textContent=rows.length+' campañas importadas.';render()}catch{status.textContent='No se pudo importar. El catálogo anterior sigue intacto.'}finally{input.value=''}};
 const exportBtn=make('button','Exportar catálogo');exportBtn.type='button';exportBtn.onclick=()=>{const a=make('a');const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));a.href=url;a.download='creative-archive.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};search.oninput=render;panel.append(note,input,exportBtn,status,search,list);host.append(panel);render();
}
