import {canvaPptx,safeCanvaLink} from './carousel-canva.js?v=1';
// Private editorial carousel workspace. No external requests, credentials or automatic publishing.
export const MAX_SLIDES=10;
export const palettes={olive:['#F8F5EF','#262421','#89966C'],rose:['#FBE8E7','#32262A','#B46E80'],ink:['#222421','#FAF8F3','#CFD8BA'],sun:['#FAF8F3','#191919','#F2D85B']};
const limit=(v,n)=>String(v??'').slice(0,n);
const color=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:fallback;
export function normalizeSlides(input){
 if(!Array.isArray(input)||input.length<2||input.length>MAX_SLIDES)throw Error('Use 2–10 slides.');
 return input.map((s,i)=>{if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.title!=='string'||!s.title.trim()||s.title.length>110||String(s.body??'').length>240)throw Error('Slide '+(i+1)+': title required (110 characters), body maximum 240.');
 return {title:s.title.trim(),body:limit(s.body,240),eyebrow:limit(s.eyebrow,40)}});
}
export function blankSlides(topic,count=5){const n=Math.max(2,Math.min(MAX_SLIDES,Math.trunc(Number(count)||5)));return Array.from({length:n},(_,i)=>({title:i===0?limit(topic,110)||'Your hook':i===n-1?'Your call to action':'Your headline '+(i+1),body:'',eyebrow:i===0?'THE STORY':i===n-1?'NEXT STEP':'THE DETAILS'}))}
export function makePrompt(topic,count,style,language){return 'Create a cohesive editorial social carousel about: '+limit(topic,1200)+'. Write in '+(language==='es'?'Spanish':'English')+'. Use '+count+' slides, style: '+style+'. First slide: strong hook. Last slide: useful CTA. Do not invent product claims. Return ONLY a JSON array of objects with title (max 110 characters), body (max 240), eyebrow (max 40). No markdown.'}
export function parseSlides(text){return normalizeSlides(JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'')))}
function wrap(ctx,text,width){const lines=[];for(const paragraph of String(text).split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(!word)continue;let chunk=word;while(ctx.measureText(chunk).width>width&&chunk.length>1){let end=1;while(end<chunk.length&&ctx.measureText(chunk.slice(0,end+1)).width<=width)end++;if(line){lines.push(line);line=''}lines.push(chunk.slice(0,end));chunk=chunk.slice(end)}const next=line?line+' '+chunk:chunk;if(line&&ctx.measureText(next).width>width){lines.push(line);line=chunk}else line=next}lines.push(line)}return lines}
export function paintSlide(canvas,slide,project,index){const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');const w=canvas.width=1080,h=canvas.height=1350;
 const [bg,fg,accent]=project.colors||palettes.olive;ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.fillStyle=accent;
 if(project.style==='seamless'){ctx.fillRect(0,985,w,145);ctx.beginPath();ctx.ellipse(540,1055,620,110,0,0,Math.PI*2);ctx.fill()}else if(project.style==='minimal'){ctx.fillRect(90,160,85,9)}else{ctx.fillRect(780,0,300,h);ctx.fillStyle=bg;ctx.fillRect(810,78,240,1194)}
 ctx.fillStyle=fg;ctx.font='600 30px Arial';ctx.fillText(slide.eyebrow||'DAILIN CREATES',90,120);
 const maxWidth=project.style==='editorial'?660:900;let size=project.style==='minimal'?102:96;let lines;do{ctx.font='700 '+size+'px Georgia';lines=wrap(ctx,slide.title,maxWidth);if(lines.length*size*1.1<=620)break;size-=4}while(size>=36);
 let y=260;for(const line of lines){ctx.fillText(line,90,y);y+=size*1.1}
 let bodySize=44,bodyLines;do{ctx.font=bodySize+'px Arial';bodyLines=wrap(ctx,slide.body,maxWidth);if(y+38+bodyLines.length*bodySize*1.28<960)break;bodySize-=2}while(bodySize>=24);
 y+=35;for(const line of bodyLines){ctx.fillText(line,90,y);y+=bodySize*1.28}
 ctx.font='600 26px Arial';ctx.fillText('DAILIN CREATES  /  UGC',90,1260);ctx.textAlign='right';ctx.fillText(String(index+1).padStart(2,'0')+' / '+String(project.slides.length).padStart(2,'0'),990,1260);ctx.textAlign='left';
}
export function mountCarouselStudio(root,{data,save,onDirty=()=>{}}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const host=el('section');host.className='vault-panel';host.style.cssText='display:grid;gap:14px;min-width:0';root.append(host);
 host.append(el('h3','Editorial Carousel Studio'),el('p','Create · edit · save · export. Private workspace. AI copy is generated in ChatGPT and imported here; no paid API required.'));
 const status=el('p');status.setAttribute('role','status');host.append(status);
 const field=(label,control,parent=host)=>{const l=el('label',label);l.style.cssText='display:grid;gap:5px;min-width:0';l.append(control);parent.append(l);return control};
 const button=(label,fn,parent=host)=>{const b=el('button',label);b.type='button';b.onclick=fn;parent.append(b);return b};
 const select=(options)=>{const s=el('select');for(const [value,title] of options){const o=el('option',title);o.value=value;s.append(o)}return s};
 const library=field('Saved projects',select([]));const topic=field('Campaign / idea',el('textarea'));topic.maxLength=1200;topic.rows=3;
 const count=field('Number of slides',el('input'));count.type='number';count.min=2;count.max=10;count.value=5;
 const style=field('Layout',select([['editorial','Editorial'],['minimal','Minimal'],['seamless','Continuous accent']]));
 const lang=field('Copy language',select([['en','English'],['es','Español']]));
 const palette=field('Palette',select(Object.keys(palettes).map(x=>[x,x])));
 const colors=el('div');colors.style.cssText='display:flex;gap:10px;flex-wrap:wrap';host.append(colors);
 const pickers=['Background','Text','Accent'].map((n,i)=>{const c=el('input');c.type='color';c.value=palettes.olive[i];return field(n,c,colors)});
 const master=field('Master prompt (optional)',select([['','None'],...(data.Prompts||[]).filter(p=>p?.Prompt).map((p,i)=>[String(i),limit(p.Título||'Prompt '+(i+1),90)])]));
 const masterRows=(data.Prompts||[]).filter(p=>p?.Prompt);
 const canvaLink=field('Canva design link (optional)',el('input'));canvaLink.type='url';canvaLink.placeholder='https://www.canva.com/design/…/…/edit';
 const prompt=field('Prompt for ChatGPT',el('textarea'));prompt.readOnly=true;prompt.rows=5;
 const imported=field('Paste AI-generated slide JSON',el('textarea'));imported.rows=4;imported.maxLength=10000;
 let id=null,slides=blankSlides('',5),dirty=false;
 const mark=()=>{dirty=true;onDirty(true)};const clean=()=>{dirty=false;onDirty(false)};
 const projects=()=>Array.isArray(data.CarouselProjects)?data.CarouselProjects:[];
 const project=()=>({id,title:limit(topic.value.trim(),1200)||'Untitled carousel',style:style.value,language:lang.value,palette:palette.value,colors:pickers.map((c,i)=>color(c.value,palettes.olive[i])),masterPromptTitle:master.value===''?'':String(masterRows[Number(master.value)]?.Título||''),canvaLink:safeCanvaLink(canvaLink.value),slides:structuredClone(slides)});
 const list=()=>{library.replaceChildren();const o=el('option','New carousel');o.value='';library.append(o);for(const p of projects()){if(!p?.id)continue;const opt=el('option',limit(p.title,80));opt.value=p.id;library.append(opt)}library.value=id||''};
 const refreshPrompt=()=>{prompt.value=makePrompt(topic.value,Math.max(2,Math.min(10,Number(count.value)||5)),style.value,lang.value)+(master.value===''?'':'\nCreative reference (use as style guidance, preserve JSON requirements): '+limit(masterRows[Number(master.value)]?.Prompt,6000))};
 const slidesHost=el('div');slidesHost.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:14px;min-width:0';
 function render(){slidesHost.replaceChildren();const p=project();slides.forEach((s,i)=>{const card=el('article');card.style.cssText='display:grid;gap:8px;min-width:0';card.append(el('h4','Slide '+(i+1)));const c=el('canvas');c.style.cssText='width:100%;height:auto;display:block;border-radius:8px';c.setAttribute('aria-label','Slide '+(i+1)+' preview');card.append(c);
 const redraw=()=>paintSlide(c,s,project(),i);redraw();
 for(const [key,label,max] of [['eyebrow','Label',40],['title','Headline',110],['body','Body',240]]){const input=el(key==='eyebrow'?'input':'textarea');input.value=s[key];input.maxLength=max;field(label,input,card);input.oninput=()=>{s[key]=input.value;mark();redraw()}}
 button('Export PNG',()=>{const name='carousel-'+String(i+1).padStart(2,'0')+'.png';c.toBlob(blob=>{if(!blob){status.textContent='PNG could not be generated.';return}const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='PNG ready. Check Downloads or the Safari share menu.'},'image/png')},card);
 if(i>0)button('Move earlier',()=>{[slides[i-1],slides[i]]=[slides[i],slides[i-1]];mark();render()},card);slidesHost.append(card)})}
 const mayReplace=()=>!dirty||confirm('Replace unsaved carousel changes?');
 library.onchange=()=>{if(!mayReplace()){library.value=id||'';return}const p=projects().find(x=>x.id===library.value);try{if(p){const loaded=normalizeSlides(p.slides);id=p.id;topic.value=p.title||'';style.value=['editorial','minimal','seamless'].includes(p.style)?p.style:'editorial';lang.value=p.language==='es'?'es':'en';palette.value=Object.hasOwn(palettes,p.palette)?p.palette:'olive';pickers.forEach((c,i)=>c.value=color(p.colors?.[i],palettes[palette.value][i]));master.value='';const mi=masterRows.findIndex(row=>row.Título===p.masterPromptTitle);if(mi>=0)master.value=String(mi);canvaLink.value=safeCanvaLink(p.canvaLink);slides=loaded}else{id=null;topic.value='';master.value='';canvaLink.value='';style.value='editorial';lang.value='en';palette.value='olive';pickers.forEach((c,i)=>c.value=palettes.olive[i]);slides=blankSlides('',5)}count.value=slides.length;imported.value='';clean();refreshPrompt();render()}catch(e){status.textContent=e.message;list()}};
 for(const input of [topic,count,lang,master,canvaLink])input.oninput=()=>{mark();refreshPrompt()};
 style.onchange=()=>{mark();refreshPrompt();render()};palette.onchange=()=>{pickers.forEach((c,i)=>c.value=palettes[palette.value][i]);mark();render()};pickers.forEach(c=>c.oninput=()=>{mark();render()});
 button('Create blank layout',()=>{if(!mayReplace())return;slides=blankSlides(topic.value,count.value);count.value=slides.length;mark();render();refreshPrompt()});
 button('Copy prompt',async()=>{try{await navigator.clipboard.writeText(prompt.value);status.textContent='Prompt copied.'}catch{prompt.focus();prompt.select();status.textContent='Select and copy the prompt manually.'}});
 button('Import slides',()=>{try{const parsed=parseSlides(imported.value);if(!mayReplace())return;slides=parsed;count.value=slides.length;mark();refreshPrompt();render();status.textContent='Slides imported. Review before saving.'}catch(e){status.textContent='Import failed: '+e.message}});
 const canvaPanel=el('section');canvaPanel.className='vault-panel';canvaPanel.append(el('h4','Canva · editable design handoff'),el('p','Export the full carousel as an editable PPTX, then import it in Canva Projects. Automatic account connection is not configured. Canva may adapt fonts and layout. Nothing is sent automatically.'));
 button('Download editable PPTX',()=>{try{const p=project();p.slides=normalizeSlides(p.slides);const bytes=canvaPptx(p);const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='ugc-carousel.pptx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='PPTX ready. Import it in Canva Projects.'}catch(e){status.textContent=e.message}},canvaPanel);
 const canvaHome=el('a','Open Canva Projects');canvaHome.href='https://www.canva.com/projects';canvaHome.target='_blank';canvaHome.rel='noopener noreferrer';canvaPanel.append(canvaHome);
 button('Open linked Canva design',()=>{const url=safeCanvaLink(canvaLink.value);if(!url){status.textContent='Add a valid Canva design edit/view link first.';return}window.open(url,'_blank','noopener,noreferrer')},canvaPanel);host.append(canvaPanel);
 button('Save project',()=>{try{if(canvaLink.value.trim()&&!safeCanvaLink(canvaLink.value))throw Error('Use a valid www.canva.com design edit/view URL.');const p=project();p.slides=normalizeSlides(p.slides);p.id=id||crypto.randomUUID();p.updatedAt=new Date().toISOString();const prior=data.CarouselProjects;data.CarouselProjects=[...projects().filter(x=>x.id!==p.id),p];if(!save()){if(prior===undefined)delete data.CarouselProjects;else data.CarouselProjects=prior;return}id=p.id;clean();list();status.textContent='Saved to Studio workspace. Remote sync follows existing Studio rules.'}catch(e){status.textContent=e.message}});
 host.append(slidesHost);list();refreshPrompt();render();
}
