// Observe the deployed public files, not GitHub commits or unpublished drafts.
export const PORTFOLIO_FILES=['index.html','style.css','hero-start.js','portraits.js','language.js','settings.js','app.js','media-experience.js','media.json','kit-print.js'];
export function previewURL(revision,origin=location.origin){const url=new URL('/creator/',origin);url.searchParams.set('previewRelease',String(revision));return url.href}
export function contentFingerprint(value){let hash=2166136261;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619)}return (hash>>>0).toString(36)}
export async function readPublishedRelease(fetcher=fetch,origin=location.origin,signal,nonce=Date.now()){
 const keys=await Promise.all(PORTFOLIO_FILES.map(async path=>{
  const url=new URL('/creator/'+path,origin);url.searchParams.set('releaseCheck',String(nonce));
  const response=await fetcher(url.href,{method:'HEAD',cache:'no-store',credentials:'omit',signal});
  const tag=response.ok&&response.headers.get('etag');
  if(tag)return path+':'+tag;
  const body=await fetcher(url.href,{cache:'no-store',credentials:'omit',signal});
  if(!body.ok)throw Error('Portfolio release unavailable');
  return path+':'+contentFingerprint(await body.text());
 }));
 return contentFingerprint(keys.join('|'));
}
export function mountPreviewSync(frame,{onStatus=()=>{},interval=60000}={}){
 let stopped=false,busy=false,loadedRelease='',pending='',manual=0,controller=null,restore=null,activePointer=false,navigating=false,expectedURL='';
 const capture=()=>{try{const w=frame.contentWindow;return {x:w.scrollX,y:w.scrollY}}catch{return null}};
 const interacting=()=>{try{const d=frame.contentDocument;return activePointer||!!d.querySelector('dialog[open]')||[...d.querySelectorAll('video')].some(v=>!v.paused&&!v.ended)}catch{return false}};
 function navigate(revision){if(stopped||!frame.isConnected)return;restore=capture();activePointer=false;navigating=true;expectedURL=previewURL(revision+'-'+(++manual));frame.src=expectedURL;onStatus('Actualizando vista publicada…');}
 const onLoad=()=>{try{const d=frame.contentDocument,w=frame.contentWindow;if(w.location.href!==expectedURL)return;navigating=false;if(!d.querySelector('main#home')){loadedRelease='';onStatus('No se pudo cargar la vista publicada · reintento automático');return}if(loadedRelease)onStatus('Vista sincronizada con el portafolio publicado');d.addEventListener('pointerdown',()=>{activePointer=true},true);for(const type of ['pointerup','pointercancel','lostpointercapture'])d.addEventListener(type,()=>{activePointer=false},true);w.addEventListener('blur',()=>{activePointer=false});const position=restore;restore=null;if(position){w.requestAnimationFrame(()=>w.scrollTo({left:position.x,top:position.y,behavior:'instant'}));}}catch{}};
 frame.addEventListener('load',onLoad);
 async function check(){
  if(stopped||busy||document.visibilityState==='hidden'||!frame.isConnected)return;
  busy=true;controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),12000);
  try{
   const revision=await readPublishedRelease(fetch,location.origin,controller.signal);
   if(stopped)return;
   if(revision!==loadedRelease)pending=revision;else pending='';
   if(pending&&!interacting()&&!navigating){loadedRelease=pending;pending='';navigate(loadedRelease+'-'+Date.now());}
   else if(pending&&!navigating)onStatus('Actualización disponible · se aplica al terminar de interactuar');
   else if(!navigating&&!pending)onStatus('Vista sincronizada con el portafolio publicado');
  }catch{if(!stopped)onStatus('Sin conexión para verificar la versión · se conserva la vista');}
  finally{clearTimeout(timeout);busy=false;controller=null;}
 }
 function refresh(){if(stopped)return;navigate((loadedRelease||'manual')+'-'+Date.now());void check();}
 const onVisible=()=>{if(document.visibilityState!=='hidden')void check()};
 const timer=setInterval(check,interval);window.addEventListener('focus',onVisible);window.addEventListener('pageshow',onVisible);document.addEventListener('visibilitychange',onVisible);
 // A unique initial navigation also covers browsers without an active service worker.
 void check().finally(()=>{if(!stopped&&!expectedURL)navigate('initial-'+Date.now())});
 return {refresh,dispose(){stopped=true;controller?.abort();clearInterval(timer);frame.removeEventListener('load',onLoad);window.removeEventListener('focus',onVisible);window.removeEventListener('pageshow',onVisible);document.removeEventListener('visibilitychange',onVisible);}};
}
