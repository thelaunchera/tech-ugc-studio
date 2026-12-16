// Independent public portrait loader. No editor or authentication dependencies.
(function(){
 const hero=document.querySelector('.hero'),heroImage=document.querySelector('.hero-photo img'),about=document.getElementById('aboutArt');
 function approvedSource(value){try{const url=new URL(value,location.href);if(url.origin!==location.origin||url.protocol!=='https:'||url.search||url.hash||url.username||url.password||!/^\/v1\/public-portfolio\/media\/[0-9a-f-]{36}\/photo\.(jpg|png|webp)$/i.test(url.pathname))return null;return url.href}catch{return null}}
 function heroSettled(){window.dispatchEvent(new Event('creator-hero-portrait-settled'))}
 function ready(){window.dispatchEvent(new Event('creator-portraits-ready'))}
 function fallback(slot){if(slot==='hero'){hero?.classList.remove('cover-pending');heroImage?.removeAttribute('src');if(heroImage)heroImage.hidden=true;heroSettled()}else about?.classList.remove('portrait-pending')}
 const draftPortraits={},publicPortraits={},revision={hero:0,about:0};
 function applyPortrait(slot,src,privateDraft=false){const current=++revision[slot];const safe=privateDraft?src:approvedSource(src);if(!safe){fallback(slot);return}const img=slot==='hero'?heroImage:document.createElement('img');if(!img)return;
  img.onload=()=>{if(current!==revision[slot])return;img.hidden=false;if(slot==='hero'){hero?.classList.remove('cover-pending');heroSettled()}else{img.className='creator-about-portrait';about?.replaceChildren(img);about?.classList.add('has-creator-portrait');about?.classList.remove('portrait-pending');const kit=document.getElementById('kit');if(kit){const copy=img.cloneNode();copy.className='kit-portrait';const existing=kit.querySelector('.kit-portrait');if(existing)existing.replaceWith(copy);else kit.querySelector('h2')?.after(copy)}}ready()};
  let imageTimer;if(slot==='hero')imageTimer=setTimeout(()=>{if(current!==revision[slot])return;img.onload=null;img.onerror=null;fallback(slot)},10000);const loaded=img.onload;img.onload=()=>{clearTimeout(imageTimer);loaded()};img.onerror=()=>{clearTimeout(imageTimer);if(current===revision[slot])fallback(slot)};img.fetchPriority=slot==='hero'?'high':'low';img.decoding='async';img.alt=slot==='hero'?'Dailin Creates — creator portrait':'Dailin Creates — about me';img.src=safe;
 }
 async function load(){let response;for(let attempt=0;attempt<2;attempt++){try{const data=attempt===0&&window.creatorInitialPortfolio?await window.creatorInitialPortfolio:await fetch('/v1/public-portfolio',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error();return r.json()});if(!Array.isArray(data?.items))throw Error();for(const slot of ['hero','about']){const approved=data.items.find(r=>r.visible===true&&r.kind===slot);publicPortraits[slot]=approved?.src;if(!draftPortraits[slot])applyPortrait(slot,approved?.src)}return}catch{if(!attempt)await new Promise(resolve=>setTimeout(resolve,500))}}fallback('hero');fallback('about')}
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==window.parent||window.parent===window||e.data?.type!=='creator-private-media-preview')return;
 const items=Array.isArray(e.data.items)?e.data.items:[];
 for(const slot of ['hero','about']){const x=items.find(x=>x?.kind===slot&&/^[0-9a-f-]{36}$/i.test(x.id)&&typeof x.src==='string'&&(x.src.startsWith('blob:'+location.origin+'/')||x.src==='/v1/media/'+encodeURIComponent(x.id)+'/content'));if(x){if(draftPortraits[slot]!==x.src){draftPortraits[slot]=x.src;applyPortrait(slot,x.src,true)}}else if(draftPortraits[slot]){delete draftPortraits[slot];if(publicPortraits[slot])applyPortrait(slot,publicPortraits[slot]);else{revision[slot]++;fallback(slot)}}}
 });
 void load();
})();
