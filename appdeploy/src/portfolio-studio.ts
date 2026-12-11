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
const publicHTML=(p:Profile,works:Work[],draft=false):string=>{
 const safeWork=works.filter(r=>draft||r.Aprobado==='Sí');
 const social=(['instagram','tiktok','youtube','linkedin'] as const)
  .filter(k=>url(p[k])).map(k=>'<a href="'+esc(url(p[k]))+'" rel="noopener noreferrer">'+k+'</a>').join(' ');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.name)+' | Tech UGC</title>'+
 '<style>body{margin:0;background:#faf8f3;color:#191919;font:16px system-ui}main{max-width:960px;margin:auto;padding:35px 20px}h1{font:clamp(38px,7vw,72px) Georgia;line-height:1.05}section{padding:25px 0;border-top:1px solid #ddd}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}article{background:white;padding:17px;border-radius:14px}.video-external iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:9px}img,video{width:100%;max-height:420px;object-fit:contain}p{white-space:pre-wrap}a{color:#315887;display:inline-block;padding:12px}header small{letter-spacing:.2em}</style><main>'+
 '<header><small>CREATIVE TECHNOLOGY · UGC</small><h1>'+esc(p.headline)+'</h1><h2>'+esc(p.name)+'</h2></header>'+
 (p.showAbout?'<section><h2>About</h2><p>'+esc(p.about)+'</p></section>':'')+
 (p.showServices?'<section><h2>Services</h2><p>'+esc(p.services)+'</p></section>':'')+
 (p.showWork?'<section><h2>Selected work</h2><div class="grid">'+safeWork.map(r=>'<article>'+
 (mediaUrl(r.Imagen||'')?'<img alt="'+esc(r.Título)+'" src="'+esc(mediaUrl(r.Imagen))+'">':'')+
 (mediaUrl(r.Video||'')?'<video playsinline controls preload="metadata" src="'+esc(mediaUrl(r.Video))+'"></video>':'')+
 (videoSource(r['Video externo']||'')?'<div class="video-external"><iframe loading="lazy" title="'+esc(r.Título||'Video')+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="'+esc(videoSource(r['Video externo'])!.embed)+'"></iframe><p><a href="'+esc(videoSource(r['Video externo'])!.watch)+'" target="_blank" rel="noopener noreferrer">Watch on '+esc(videoSource(r['Video externo'])!.provider)+'</a></p></div>':'')+
 '<h3>'+esc(r.Título)+'</h3><p>'+esc(r.Descripción||'')+'</p></article>').join('')+'</div></section>':'')+
 (p.showMediaKit?'<section><h2>Media Kit</h2><h3>Formats</h3><p>'+esc(p.formats)+'</p>'+
 (p.showRates?'<h3>Rates</h3><p>'+esc(p.rates)+'</p>':'')+
 (p.showStats&&p.statsPeriod?'<h3>Audience & performance</h3><p>'+esc(p.stats)+'</p><small>'+esc(p.statsPeriod)+'</small>':'')+
 '<h3>Terms</h3><p>'+esc(p.terms)+'</p></section>':'')+
 (p.showContact?'<section><h2>'+esc(p.cta||'Let’s work together')+'</h2><p>'+esc(p.contact)+'</p>'+
 (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)?'<a href="mailto:'+esc(p.email)+'">Email me</a>':'')+'</section>':'')+
 (p.showSocial&&social?'<section><h2>Find me online</h2>'+social+'</section>':'')+
 (p.showInquiry?'<section><h2>Collaboration inquiries</h2><p>Share your project using the inquiry form below.</p></section>':'')+
 '</main></html>';
};
const fields:Record<string,string>={name:'Nombre público',headline:'Titular (EN)',about:'Sobre mí (EN)',
 services:'Servicios (EN)',contact:'Información de contacto (EN)',email:'Correo comercial público',
 instagram:'Instagram HTTPS',tiktok:'TikTok HTTPS',youtube:'YouTube HTTPS',linkedin:'LinkedIn HTTPS',
 cta:'Título de contacto (EN)',formats:'Formatos (EN)',rates:'Tarifas (EN)',
 terms:'Condiciones (EN)',stats:'Estadísticas verificadas (EN)',statsPeriod:'Período de estadísticas'};
const toggles:Record<string,string>={showAbout:'Mostrar Sobre mí',showServices:'Mostrar servicios',
 showWork:'Mostrar trabajos aprobados',showContact:'Mostrar contacto',showSocial:'Mostrar redes',
 showInquiry:'Mostrar información de inquiries',showMediaKit:'Mostrar Media Kit',
 showRates:'Mostrar precios',showStats:'Mostrar estadísticas'};
export async function renderPortfolioStudio(root:HTMLElement,works:Work[]):Promise<void>{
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
  section.append(count,preview,publicPreview,publish,notice,frame);
  renderPortfolioReleases(section);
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
  share.append(link,copy);section.append(share);updateShare();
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
