import { api } from '@appdeploy/client';
import { videoSource } from './video-links';
import { renderPortfolioReleases } from './portfolio-releases';

type Work=Record<string,string>;
type Profile={
 name:string;headline:string;about:string;services:string;contact:string;email:string;
 instagram:string;tiktok:string;youtube:string;linkedin:string;cta:string;
 formats:string;rates:string;terms:string;stats:string;statsPeriod:string;
 showAbout:boolean;showServices:boolean;showWork:boolean;showContact:boolean;
 showSocial:boolean;showInquiry:boolean;showMediaKit:boolean;showRates:boolean;showStats:boolean;
 eyebrow:string;aboutHeading:string;servicesHeading:string;workHeading:string;mediaKitHeading:string;formatsHeading:string;ratesHeading:string;statsHeading:string;termsHeading:string;socialHeading:string;inquiryHeading:string;inquiryIntro:string;
 titleFont:string;bodyFont:string;headingSize:string;bodySize:string;backgroundColor:string;textColor:string;accentColor:string;cardColor:string;
};
const el=(tag:string,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
const esc=(value:unknown)=>String(value??'').replace(/[&<>"']/g,character=>
 ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]||character));
const url=(value:string)=>{try{const u=new URL(value);
 return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:''}catch{return ''}};
const mediaUrl=(v:string)=>/^data:(?:image\/(?:png|jpeg|webp|heic|heif)|video\/(?:mp4|quicktime));base64,[A-Za-z0-9+/=]+$/.test(v)?v:url(v);
async function hydrate(works:Work[],slug?:string):Promise<Work[]>{
 const resolved:Work[]=[];
 for(const work of works){
  const copy={...work};
  for(const [field,mediaIdField] of [['Imagen','MediaId'],['Video','VideoId']]){
   const id=copy[mediaIdField];
   if(!id)continue;
   try{
    if(slug){
      const response=await api.get('/api/public-media/'+encodeURIComponent(slug)+'/'+encodeURIComponent(id));
      const data=response.data as {contentType:string;base64:string};
      copy[field]='data:'+data.contentType+';base64,'+data.base64;
    }else{
      const response=await api.get('/api/media/'+encodeURIComponent(id));
      copy[field]=response.data.url;
    }
   }catch{copy[field]='';}
  }
  resolved.push(copy);
 }
 return resolved.sort((a,b)=>(Number(a.Orden)||0)-(Number(b.Orden)||0));
}
const safeColor=(input:string,fallback:string)=>/^#[0-9a-fA-F]{6}$/.test(input||'')?input:fallback;
const fontFamily=(value:string)=>{
 const options:Record<string,string>={System:'system-ui,-apple-system,sans-serif',Georgia:'Georgia,serif',
 Arial:'Arial,sans-serif',Trebuchet:'"Trebuchet MS",sans-serif',
 Verdana:'Verdana,sans-serif',Serif:'"Times New Roman",serif'};
 return options[value]||options.System;
};
const appearanceCSS=(profile:Profile)=>{
 const heading=Math.max(24,Math.min(80,Number(profile.headingSize)||56));
 const body=Math.max(14,Math.min(22,Number(profile.bodySize)||16));
 return 'body{background:'+safeColor(profile.backgroundColor,'#FAF8F3')+'!important;color:'+
 safeColor(profile.textColor,'#191919')+'!important;font-family:'+fontFamily(profile.bodyFont)+
 '!important;font-size:'+body+'px!important}h1{font-family:'+fontFamily(profile.titleFont)+
 '!important;font-size:clamp(30px,7vw,'+heading+'px)!important}h2,h3{font-family:'+
 fontFamily(profile.titleFont)+'!important}article{background:'+
 safeColor(profile.cardColor,'#FFFFFF')+'!important}a{color:'+
 safeColor(profile.accentColor,'#315887')+'!important}a:focus-visible,button:focus-visible{outline:3px solid '+
 safeColor(profile.accentColor,'#315887')+'!important;outline-offset:3px}';
};

const publicHTML=(p:Profile,works:Work[],draft=false):string=>{
 const safeWork=works.filter(r=>draft||r.Aprobado==='Sí');
 const social=(['instagram','tiktok','youtube','linkedin'] as const)
  .filter(k=>url(p[k])).map(k=>'<a href="'+esc(url(p[k]))+'" rel="noopener noreferrer">'+k+'</a>').join(' ');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.name)+' | Tech UGC</title>'+
 '<style>body{margin:0;background:#faf8f3;color:#191919;font:16px system-ui}main{max-width:960px;margin:auto;padding:35px 20px}h1{font:clamp(38px,7vw,72px) Georgia;line-height:1.05}section{padding:25px 0;border-top:1px solid #ddd}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}article{background:white;padding:17px;border-radius:14px}.video-external iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:9px}img,video{width:100%;max-height:420px;object-fit:contain}p{white-space:pre-wrap}a{color:#315887;display:inline-block;padding:12px}header small{letter-spacing:.2em}</style><style>'+appearanceCSS(p)+'</style><main>'+
 '<header><small>'+esc(p.eyebrow)+'</small><h1>'+esc(p.headline)+'</h1><h2>'+esc(p.name)+'</h2></header>'+
 (p.showAbout?'<section><h2>'+esc(p.aboutHeading)+'</h2><p>'+esc(p.about)+'</p></section>':'')+
 (p.showServices?'<section><h2>'+esc(p.servicesHeading)+'</h2><p>'+esc(p.services)+'</p></section>':'')+
 (p.showWork?'<section><h2>'+esc(p.workHeading)+'</h2><div class="grid">'+safeWork.map(r=>'<article>'+
 (mediaUrl(r.Imagen||'')?'<img alt="'+esc(r.Título)+'" src="'+esc(mediaUrl(r.Imagen))+'">':'')+
 (mediaUrl(r.Video||'')?'<video playsinline controls preload="metadata" src="'+esc(mediaUrl(r.Video))+'"></video>':'')+
 (videoSource(r['Video externo']||'')?'<div class="video-external"><iframe loading="lazy" title="'+esc(r.Título||'Video')+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="'+esc(videoSource(r['Video externo'])!.embed)+'"></iframe><p><a href="'+esc(videoSource(r['Video externo'])!.watch)+'" target="_blank" rel="noopener noreferrer">Watch on '+esc(videoSource(r['Video externo'])!.provider)+'</a></p></div>':'')+
 '<h3>'+esc(r.Título)+'</h3><p>'+esc(r.Descripción||'')+'</p></article>').join('')+'</div></section>':'')+
 (p.showMediaKit?'<section><h2>'+esc(p.mediaKitHeading)+'</h2><h3>'+esc(p.formatsHeading)+'</h3><p>'+esc(p.formats)+'</p>'+
 (p.showRates?'<h3>'+esc(p.ratesHeading)+'</h3><p>'+esc(p.rates)+'</p>':'')+
 (p.showStats&&p.statsPeriod?'<h3>'+esc(p.statsHeading)+'</h3><p>'+esc(p.stats)+'</p><small>'+esc(p.statsPeriod)+'</small>':'')+
 '<h3>'+esc(p.termsHeading)+'</h3><p>'+esc(p.terms)+'</p></section>':'')+
 (p.showContact?'<section><h2>'+esc(p.cta||'Let’s work together')+'</h2><p>'+esc(p.contact)+'</p>'+
 (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)?'<a href="mailto:'+esc(p.email)+'">Email me</a>':'')+'</section>':'')+
 (p.showSocial&&social?'<section><h2>'+esc(p.socialHeading)+'</h2>'+social+'</section>':'')+
 (p.showInquiry?'<section><h2>'+esc(p.inquiryHeading)+'</h2><p>'+esc(p.inquiryIntro)+'</p></section>':'')+
 '</main></html>';
};
const fields:Record<string,string>={
eyebrow:"Etiqueta superior (EN)",aboutHeading:"Título About (EN)",servicesHeading:"Título Servicios (EN)",workHeading:"Título Trabajos (EN)",mediaKitHeading:"Título Media Kit (EN)",formatsHeading:"Título Formatos (EN)",ratesHeading:"Título Tarifas (EN)",statsHeading:"Título Estadísticas (EN)",termsHeading:"Título Condiciones (EN)",socialHeading:"Título Redes (EN)",inquiryHeading:"Título Colaboraciones (EN)",inquiryIntro:"Texto para colaboraciones (EN)",name:'Nombre público',headline:'Titular (EN)',about:'Sobre mí (EN)',
 services:'Servicios (EN)',contact:'Información de contacto (EN)',email:'Correo comercial público',
 instagram:'Instagram HTTPS',tiktok:'TikTok HTTPS',youtube:'YouTube HTTPS',linkedin:'LinkedIn HTTPS',
 cta:'Título de contacto (EN)',formats:'Formatos (EN)',rates:'Tarifas (EN)',
 terms:'Condiciones (EN)',stats:'Estadísticas verificadas (EN)',statsPeriod:'Período de estadísticas'};
const toggles:Record<string,string>={showAbout:'Mostrar Sobre mí',showServices:'Mostrar servicios',
 showWork:'Mostrar trabajos aprobados',showContact:'Mostrar contacto',showSocial:'Mostrar redes',
 showInquiry:'Mostrar información de inquiries',showMediaKit:'Mostrar Media Kit',
 showRates:'Mostrar precios',showStats:'Mostrar estadísticas'};
export async function renderPortfolioStudio(root:HTMLElement,works:Work[],mode:'edit'|'publish'='edit'):Promise<void>{
 const section=el('section');section.className='tool-panel';section.append(el('h2','Portfolio Studio'));
 const loading=el('p','Cargando borrador privado…');section.append(loading);root.append(section);
 try{
  const response=await api.get('/api/portfolio/config');
  const profile:Profile=response.data.profile;let revision:number=response.data.revision;
  let slug:string|null=response.data.slug;
  loading.remove();
  section.append(el('p','Edita el portfolio en inglés. Solo los trabajos marcados como Aprobado: Sí aparecen en el enlace público. Las modificaciones del borrador no se publican automáticamente.'));
  const form=el('form') as HTMLFormElement;form.className='profile-fields';
  for(const [key,label] of Object.entries(fields)){
    const l=el('label',label);const wide=/about|services|formats|rates|terms|stats|contact/i.test(key);
    const input=el(wide?'textarea':'input') as HTMLInputElement|HTMLTextAreaElement;
    input.name=key;input.value=profile[key as keyof Profile] as string;
    input.oninput=()=>{(profile as unknown as Record<string,string|boolean>)[key]=input.value};
    l.append(input);form.append(l);
  }
  const visibility=el('div');visibility.className='checkbox-grid';
  for(const [key,label] of Object.entries(toggles)){
    const l=el('label');const c=el('input') as HTMLInputElement;c.type='checkbox';c.checked=profile[key as keyof Profile] as boolean;
    c.onchange=()=>{(profile as unknown as Record<string,string|boolean>)[key]=c.checked};
    l.append(c,document.createTextNode(label));visibility.append(l);
  }
  form.append(visibility);
  const design=el('fieldset');design.className='portfolio-design-settings';
  design.append(el('legend','Apariencia de mi portfolio'));
  const subtitle=el('p','Cambia los colores, tipografías y tamaños. Guarda el borrador y utiliza Vista previa antes de publicar.');
  design.append(subtitle);
  const fonts:Record<string,string>={System:'Sistema · limpio',Georgia:'Georgia · editorial',
    Arial:'Arial · moderno',Trebuchet:'Trebuchet · creativo',Verdana:'Verdana · legible',Serif:'Serif · clásico'};
  for(const [key,label] of [['titleFont','Letra de títulos'],['bodyFont','Letra del contenido']] as const){
    const wrap=el('label',label);
    const picker=el('select') as HTMLSelectElement;picker.name=key;
    for(const [value,title] of Object.entries(fonts))picker.append(new Option(title,value));
    picker.value=profile[key]||'System';
    picker.onchange=()=>{profile[key]=picker.value;updateDesignPreview()};
    wrap.append(picker);design.append(wrap);
  }
  for(const [key,label,min,max] of [
    ['headingSize','Tamaño de títulos',24,80],
    ['bodySize','Tamaño de textos',14,22]
  ] as const){
    const wrap=el('label',label);
    const slider=el('input') as HTMLInputElement;slider.type='range';slider.min=String(min);slider.max=String(max);slider.step='1';
    slider.value=profile[key]||String(min);
    const amount=el('output',slider.value+' px');
    slider.oninput=()=>{profile[key]=slider.value;amount.textContent=slider.value+' px';updateDesignPreview()};
    wrap.append(slider,amount);design.append(wrap);
  }
  for(const [key,label] of [
    ['backgroundColor','Fondo'],['textColor','Color de letras'],['accentColor','Enlaces y acentos'],
    ['cardColor','Tarjetas de proyectos']
  ] as const){
    const wrap=el('label',label);
    const picker=el('input') as HTMLInputElement;picker.type='color';picker.name=key;picker.value=profile[key]||'#FFFFFF';
    const code=el('span',picker.value);code.className='color-value';
    picker.oninput=()=>{profile[key]=picker.value;code.textContent=picker.value;updateDesignPreview()};
    wrap.append(picker,code);design.append(wrap);
  }
  const reset=el('button','Restablecer colores y letras');reset.type='button';
  reset.onclick=()=>{
    if(!confirm('¿Restablecer únicamente el diseño del portfolio? Se conservan todos tus textos, fotos y proyectos.'))return;
    Object.assign(profile,{titleFont:'Georgia',bodyFont:'System',headingSize:'56',bodySize:'16',
      backgroundColor:'#FAF8F3',textColor:'#191919',accentColor:'#315887',cardColor:'#FFFFFF'});
    for(const control of Array.from(design.querySelectorAll('input,select')) as Array<HTMLInputElement|HTMLSelectElement>){
      const key=control.name as keyof Profile;if(key&&key in profile)control.value=String(profile[key]);
      const out=control.parentElement?.querySelector('output, .color-value');
      if(out)out.textContent=control.type==='range'?control.value+' px':control.value;
    }
    updateDesignPreview();
  };
  design.append(reset);
  form.append(design);
  // Progressive disclosure: one simple edit surface, advanced settings folded away.
  const labelInputs=Array.from(form.querySelectorAll('label')).filter(node=>node.parentElement===form) as HTMLLabelElement[];
  const byName=new Map(labelInputs.map(label=>[label.querySelector('input,textarea')?.getAttribute('name')||'',label]));
  const start=el('section');start.className='portfolio-edit-main';
  start.append(el('h3','Tu presentación'));
  start.append(el('p','Edita tu nombre, presentación y forma de contacto. Los cambios son privados hasta que publiques.'));
  for(const key of ['name','headline','about','services','email','cta','contact']){
    const label=byName.get(key);if(label)start.append(label);
  }
  const accordion=(title:string,description:string,keys:string[])=>{
    const details=el('details');details.className='portfolio-advanced';
    details.append(el('summary',title),el('p',description));
    for(const key of keys){const label=byName.get(key);if(label)details.append(label)}
    form.append(details);
  };
  form.prepend(start);
  accordion('Redes sociales','Solo rellena las redes que quieras mostrar.',['instagram','tiktok','youtube','linkedin']);
  accordion('Nombres de secciones','Cambia los títulos de About, Services, Selected Work y demás secciones cuando los necesites.',
    ['eyebrow','aboutHeading','servicesHeading','workHeading','mediaKitHeading','formatsHeading','ratesHeading','statsHeading','termsHeading','socialHeading','inquiryHeading','inquiryIntro']);
  accordion('Información del Media Kit','Para editar tarifas y formatos más fácilmente, utiliza la pestaña Media Kit.',
    ['formats','rates','terms','stats','statsPeriod']);
  const sectionVisibility=el('details');sectionVisibility.className='portfolio-advanced';
  sectionVisibility.append(el('summary','Mostrar u ocultar secciones'),el('p','Puedes activar solamente las secciones que tengas preparadas.'));
  sectionVisibility.append(visibility);form.append(sectionVisibility);
  const sectionDesign=el('details');sectionDesign.className='portfolio-advanced';
  sectionDesign.append(el('summary','Diseño: letras, colores y tamaños'),el('p','Elige los colores y tipografías sin modificar el contenido.'));
  sectionDesign.append(design);form.append(sectionDesign);
  if(mode==='publish')form.hidden=true;

  const notice=el('p');notice.setAttribute('role','status');section.append(form);
  const save=el('button','Guardar borrador privado');save.className='primary';save.type='submit';
  form.append(save);
  form.onsubmit=async e=>{e.preventDefault();save.disabled=true;
    try{const saved=await api.put('/api/portfolio/config',{profile,revision});
      revision=saved.data.revision;slug=saved.data.slug;notice.textContent='Borrador guardado en AppDeploy.';}
    catch(err){notice.textContent='No se pudo guardar. '+String(err)}
    finally{save.disabled=false}};
  const preview=el('button','Vista previa del borrador');preview.type='button';
  const publicPreview=el('button','Vista previa pública');publicPreview.type='button';
  const frame=el('iframe') as HTMLIFrameElement;frame.title='Vista previa del portfolio';frame.setAttribute('sandbox','allow-scripts allow-popups allow-presentation');
  frame.className='portfolio-frame';frame.hidden=true;
  function updateDesignPreview(){
    if(frame.hidden)return;
    frame.srcdoc=publicHTML(profile,works,true);
  }
  preview.onclick=async()=>{notice.textContent='Preparando archivos privados…';frame.srcdoc=publicHTML(profile,await hydrate(works),true);frame.hidden=false;notice.textContent='Vista previa privada.'};
  publicPreview.onclick=async()=>{notice.textContent='Preparando vista pública…';frame.srcdoc=publicHTML(profile,await hydrate(works),false);frame.hidden=false;notice.textContent='Vista previa de muestras aprobadas.'};
  const approved=works.filter(r=>r.Aprobado==='Sí').length;
  const count=el('p','Muestras aprobadas: '+approved+' de '+works.length+'. Para aprobar una muestra, edítala abajo y escribe Sí en Aprobado.');
  const publish=el('button','Publicar versión aprobada');publish.type='button';
  publish.onclick=async()=>{if(!confirm('¿Publicar ahora una versión pública de este portfolio? Los trabajos no aprobados quedarán ocultos.'))return;
    publish.disabled=true;
    try{const result=await api.post('/api/portfolio/publish',{});
      slug=result.data.slug;const publicLink=location.origin+location.pathname+'#portfolio/'+slug;
      notice.textContent='Versión pública '+result.data.version+' publicada.';
      updateShare();
      notice.textContent='Versión pública '+result.data.version+' publicada. Puedes copiar el enlace.';
    }catch(err){notice.textContent='Publicación no completada: '+String(err)}
    finally{publish.disabled=false}
  };
  const publishPanel=el('section');publishPanel.className='portfolio-publish-panel';
  publishPanel.append(el('h3','Revisa y comparte tu portfolio'),el('p','Verifica primero los textos y las muestras. Solo Publicar versión aprobada hace cambios en el enlace que envías a marcas.'));
  const publishActions=el('div');publishActions.className='portfolio-publish-actions';
  publishActions.append(preview,publicPreview,publish);
  publishPanel.append(count,publishActions,notice,frame);
  section.append(publishPanel);
  if(mode==='edit')publishPanel.hidden=true;
  const releaseHolder=el('div');releaseHolder.className='portfolio-history';
  if(mode==='publish')renderPortfolioReleases(releaseHolder);
  section.append(releaseHolder);
  const share=el('div');share.className='share-link';
  const link=el('a','Abrir portfolio público');link.target='_blank';link.rel='noopener';
  const copy=el('button','Copiar enlace del portfolio');copy.type='button';
  copy.onclick=async()=>{
    if(!slug){notice.textContent='Publica primero una versión aprobada.';return;}
    const address=location.origin+location.pathname+'#portfolio/'+slug;
    try{await navigator.clipboard.writeText(address);notice.textContent='Enlace copiado. Comprueba que la versión esté publicada antes de compartirlo.'}
    catch{prompt('Copia este enlace:',address)}
  };
  const updateShare=()=>{
    share.hidden=!slug;
    if(slug)link.href=location.origin+location.pathname+'#portfolio/'+slug;
  };
  share.append(link,copy);publishPanel.append(share);updateShare();
 }catch(err){loading.textContent='No se pudo abrir el editor: '+String(err)}
}
export async function renderPublicPortfolio(root:HTMLElement,slug:string):Promise<void>{
 root.replaceChildren(el('p','Abriendo portfolio público…'));
 try{
  const response=await api.get('/api/public-portfolio/'+encodeURIComponent(slug));
  const data=response.data as {data:Profile;works:Work[]};
  const frame=el('iframe') as HTMLIFrameElement;
  frame.title='Public portfolio';frame.className='public-portfolio-frame';frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox allow-presentation');
  // All items here came from a server-side approved published snapshot.
  // Draft previews still filter out unapproved samples separately.
  frame.srcdoc=publicHTML(data.data,await hydrate(data.works,slug),true);root.replaceChildren(frame);
  if(data.data.showInquiry){
    const section=el('section');section.className='inquiry-public';
    section.append(el('h2','Start a collaboration'),el('p','Share a few details about your brand and project.'));
    const form=el('form') as HTMLFormElement;form.className='public-inquiry-form';
    const startedAt=Date.now();const inputs:Record<string,HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>={};
    const labels:Record<string,string>={brand:'Brand',name:'Your name',email:'Business email',
      website:'Website (optional)',type:'Collaboration type',brief:'Project brief',
      budget:'Estimated budget (USD)',due:'Preferred delivery date'};
    for(const [key,label] of Object.entries(labels)){
      const wrapper=el('label',label);
      let input:HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement;
      if(key==='brief')input=el('textarea') as HTMLTextAreaElement;
      else if(key==='type'){
        input=el('select') as HTMLSelectElement;
        for(const value of ['App demo','UGC video','Creative workflow','Other']){
          const option=el('option',value) as HTMLOptionElement;option.value=value;input.append(option);
        }
      }else{
        input=el('input') as HTMLInputElement;
        if(key==='email')input.type='email';
        if(key==='website')input.type='url';
        if(key==='budget')input.type='number';
        if(key==='due')input.type='date';
      }
      input.name=key;
      if(['brand','name','email','brief'].includes(key))input.required=true;
      wrapper.append(input);form.append(wrapper);inputs[key]=input;
    }
    const hidden=el('input') as HTMLInputElement;hidden.name='hidden';hidden.autocomplete='off';hidden.tabIndex=-1;
    hidden.className='inquiry-honeypot';hidden.setAttribute('aria-hidden','true');form.append(hidden);
    const send=el('button','Send inquiry');send.type='submit';send.className='primary';
    const message=el('p');message.setAttribute('role','status');
    form.append(send,message);
    form.onsubmit=async event=>{
      event.preventDefault();send.disabled=true;message.textContent='Sending…';
      const payload=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value]));
      try{
        await api.post('/api/inquiry/'+encodeURIComponent(slug),{...payload,hidden:hidden.value,startedAt});
        message.textContent='Thank you! Your inquiry has been received.';
        form.reset();send.hidden=true;
      }catch(error){
        message.textContent='Unable to submit right now. Please try again or use the business email provided.';
        send.disabled=false;
      }
    };
    section.append(form,el('p','Your information is used to review and respond to your collaboration inquiry. No automatic outreach.'));
    root.append(section);
  }
 }catch{root.replaceChildren(el('p','Este portfolio no está disponible.'))}
}
