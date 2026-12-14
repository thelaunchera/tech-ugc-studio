import {loadCreatorSettings} from './settings.js?v=3';
import {initLanguage,getLanguage,tr,translatePage} from './language.js?v=2';
initLanguage();
const $=id=>document.getElementById(id);
const dialogs=[...document.querySelectorAll('dialog')];
function show(id){const d=$(id);if(!d)return;for(const other of dialogs)if(other!==d&&other.open)other.close();if(!d.open)d.showModal()}
document.querySelectorAll('[data-dialog]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.dialog)));
for(const d of dialogs){d.querySelector('.close')?.addEventListener('click',()=>d.close());d.addEventListener('click',e=>{if(e.target===d)d.close()})}
$('viewer').addEventListener('close',()=>{$('viewerMedia').replaceChildren()});
$('brief').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);const body=tr('Brand')+': '+f.get('brand')+'\n'+tr('Business email')+': '+f.get('email')+'\n\n'+tr('Project details')+':\n'+f.get('details');location.href='mailto:dailincreatesugc1@gmail.com?subject='+encodeURIComponent((getLanguage()==='es'?'Consulta UGC — ':'UGC inquiry — ')+f.get('brand'))+'&body='+encodeURIComponent(body)});
document.addEventListener('play',event=>{if(event.target.tagName==='VIDEO')for(const v of document.querySelectorAll('video'))if(v!==event.target)v.pause()},true);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');let paused=reduce.matches;
function motion(){document.body.classList.toggle('paused',paused);$('motionToggle').textContent=paused?'Resume motion':'Pause motion';$('motionToggle').setAttribute('aria-pressed',String(paused));translatePage()}
$('motionToggle').addEventListener('click',()=>{paused=!paused;motion()});motion();
if(!reduce.matches&&'IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('seen');observer.unobserve(e.target)}},{threshold:.06});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));document.body.classList.add('motion-ready')}
const categories=['Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness','Beauty & Skincare','Fashion & Accessories','Lifestyle & Wellness','Tech & Digital Products','Food & Beverage','Product Photography','Meet Dailin','AI Campaigns','Cinematic Product Videos','Creative Advertising','Product Animations','Concept Photography','Visual Storytelling','Mixed Media'];
function safeMedia(src,kind){if(typeof src!=='string')return null;try{const u=new URL(src,location.href);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)return null;const base=new URL('.',location.href);if(u.origin!==base.origin||!(u.pathname.startsWith(base.pathname+'media/')||/^\/v1\/public-portfolio\/media\/[0-9a-f-]{36}\/(?:video|photo)\.(?:mp4|webm|mov|jpg|png|webp)$/i.test(u.pathname)))return null;const ext=kind==='video'?/\.(mp4|webm|mov)$/i:/\.(jpg|jpeg|png|webp|avif)$/i;return ext.test(u.pathname)?u.href:null}catch{return null}}
function normalize(rows){return Array.isArray(rows)?rows.flatMap(r=>{if(!r||r.visible!==true||!['video','photo','ai'].includes(r.kind)||!categories.includes(r.category)||typeof r.title!=='string'||!r.title.trim())return [];const src=safeMedia(r.src,r.kind==='video'?'video':'photo');if(!src)return [];return [{kind:r.kind,title:r.title.slice(0,120),category:r.category,src,poster:safeMedia(r.poster,'photo')}] }):[]}
function nodeFor(r,preview=false){const media=document.createElement(r.kind==='video'?'video':'img');media.src=r.src;if(r.kind==='video'){media.playsInline=true;media.preload=preview?'none':'metadata';media.controls=!preview;if(r.poster)media.poster=r.poster;if(preview){media.muted=true;media.preload='metadata'}}else{media.alt=r.title;media.loading='lazy'}return media}
const campaignCategories=new Set(['AI & Creative','AI Campaigns','Cinematic Product Videos','Creative Advertising','Product Animations','Concept Photography','Visual Storytelling','Mixed Media']);
function renderGroup(rows,kind){const group=rows.filter(r=>r.category!=='Meet Dailin'&&(kind==='ai'?(r.kind==='ai'||campaignCategories.has(r.category)):(r.kind===kind&&!campaignCategories.has(r.category))));const grid=$(kind+'Grid');if(!grid)return;const intro=$(kind+'Intro');if(intro)intro.hidden=group.length>0;const filters=$(kind+'Filters');let active='All';
function render(){grid.replaceChildren();for(const r of group.filter(r=>active==='All'||r.category===active)){const b=document.createElement(r.kind==='video'?'article':'button');b.className='media-card';if(r.kind==='video'){const phone=document.createElement('div');phone.className='phone-frame';const video=nodeFor(r);video.preload='none';phone.append(video);b.append(phone);}else b.append(nodeFor(r,true));if(r.kind==='video'){const play=document.createElement('span');play.className='play-mark';play.textContent='▶';play.setAttribute('aria-hidden','true');const expand=document.createElement('button');expand.type='button';expand.className='video-expand';expand.textContent='View full screen';expand.addEventListener('click',e=>{e.stopPropagation();b.querySelector('video')?.pause();$('viewerMedia').replaceChildren(nodeFor(r));$('viewerTitle').textContent=r.title;show('viewer')});b.append(expand)}const title=document.createElement('strong');title.textContent=r.title;b.append(title);const category=document.createElement('span');category.className='media-category';category.textContent=r.category;b.append(category);if(r.kind!=='video')b.addEventListener('click',()=>{$('viewerMedia').replaceChildren(nodeFor(r));$('viewerTitle').textContent=r.title;show('viewer');const video=$('viewerMedia').querySelector('video');if(video)video.play().catch(()=>{})});grid.append(b)}translatePage();if(filters)for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.category===active))}
if(filters&&group.length){filters.hidden=false;for(const label of ['All',...new Set(group.map(r=>r.category))]){const b=document.createElement('button');b.textContent=label;b.dataset.category=label;b.addEventListener('click',()=>{active=label;render()});filters.append(b)}}render();translatePage()}
function applyPortrait(slot,src){
 const safe=safeMedia(src,'photo');if(!safe){if(slot==='hero')document.querySelector('.hero')?.classList.remove('cover-pending');return;}
 if(slot==='hero'){
  const target=document.querySelector('.hero-photo img');if(!target)return;
  target.addEventListener('error',()=>{target.hidden=true;target.removeAttribute('src');document.querySelector('.hero')?.classList.remove('cover-pending')},{once:true});
  target.addEventListener('load',()=>{if(target.src!==safe)return;target.hidden=false;document.querySelector('.hero')?.classList.remove('cover-pending');document.querySelector('.hero-mobile-summary')?.removeAttribute('hidden');target.alt='Dailin Creates — creator portrait';const caption=document.querySelector('.hero-photo figcaption');if(caption)caption.textContent='Dailin / Creator portrait';translatePage()},{once:true});target.src=safe;
 }else{
  const target=$('aboutArt');const img=document.createElement('img');img.alt='Dailin Creates — about me';img.className='creator-about-portrait';
  img.onload=()=>{if(target){target.replaceChildren(img);target.classList.add('has-creator-portrait');target.classList.remove('portrait-pending')}const kit=$('kit');if(kit&&!kit.querySelector('.kit-portrait')){const copy=img.cloneNode();copy.className='kit-portrait';kit.querySelector('h2')?.after(copy)}translatePage()};img.onerror=()=>target?.classList.remove('portrait-pending');img.src=safe;
 }
}
async function load(){
 let data={items:[]},remote=[];
 await Promise.all([fetch('./media.json',{cache:'no-cache'}).then(async res=>{if(res.ok)data=await res.json()}).catch(()=>{}),fetch('/v1/public-portfolio',{credentials:'omit',cache:'no-store'}).then(async response=>{if(response.ok){const result=await response.json();if(Array.isArray(result.items))remote=result.items}}).catch(()=>{})]);
 const rows=normalize([...(Array.isArray(data.items)?data.items:[]),...remote]);for(const kind of ['video','photo','ai'])renderGroup(rows,kind);const intro=rows.find(r=>r.category==='Meet Dailin'&&r.kind==='video');const host=$('meetVideo');if(intro&&host){const phone=document.createElement('div');phone.className='phone-frame';phone.append(nodeFor(intro));host.replaceChildren(phone);host.hidden=false}
 for(const slot of ['hero','about']){const approved=remote.find(r=>r.visible===true&&r.kind===slot);applyPortrait(slot,approved?.src||data[slot])}
}
load();

loadCreatorSettings();
