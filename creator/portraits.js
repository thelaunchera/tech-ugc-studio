// Independent public portrait loader. No editor or authentication dependencies.
(function(){
 const hero=document.querySelector('.hero'),heroImage=document.querySelector('.hero-photo img'),about=document.getElementById('aboutArt');
 function approvedSource(value){try{const url=new URL(value,location.href);if(url.origin!==location.origin||url.protocol!=='https:'||url.search||url.hash||url.username||url.password||!/^\/v1\/public-portfolio\/media\/[0-9a-f-]{36}\/photo\.(jpg|png|webp)$/i.test(url.pathname))return null;return url.href}catch{return null}}
 function ready(){window.dispatchEvent(new Event('creator-portraits-ready'))}
 function fallback(slot){if(slot==='hero'){hero?.classList.remove('cover-pending');heroImage?.removeAttribute('src');if(heroImage)heroImage.hidden=true}else about?.classList.remove('portrait-pending')}
 function applyPortrait(slot,src){const safe=approvedSource(src);if(!safe){fallback(slot);return}const img=slot==='hero'?heroImage:document.createElement('img');if(!img)return;
  img.onload=()=>{img.hidden=false;if(slot==='hero'){hero?.classList.remove('cover-pending');document.querySelector('.hero-mobile-summary')?.removeAttribute('hidden')}else{img.className='creator-about-portrait';about?.replaceChildren(img);about?.classList.add('has-creator-portrait');about?.classList.remove('portrait-pending');const kit=document.getElementById('kit');if(kit&&!kit.querySelector('.kit-portrait')){const copy=img.cloneNode();copy.className='kit-portrait';kit.querySelector('h2')?.after(copy)}}ready()};
  img.onerror=()=>fallback(slot);img.alt=slot==='hero'?'Dailin Creates — creator portrait':'Dailin Creates — about me';img.src=safe;
 }
 async function load(){let response;for(let attempt=0;attempt<2;attempt++){try{response=await fetch('/v1/public-portfolio',{credentials:'omit',cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();if(!Array.isArray(data.items))throw Error();for(const slot of ['hero','about']){const approved=data.items.find(r=>r.visible===true&&r.kind===slot);applyPortrait(slot,approved?.src)}return}catch{if(!attempt)await new Promise(resolve=>setTimeout(resolve,500))}}fallback('hero');fallback('about')}
 void load();
})();
