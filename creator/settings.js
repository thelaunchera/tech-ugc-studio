import {getLanguage} from './language.js?v=5';
import {validateCreatorSettings,spanishTextFields,galleryDefaults} from '../creator-settings-schema.js?v=portfolio10';
const original=new Map();let lastSettings={};const localized=(settings,key)=>getLanguage()==='es'?(settings[key+'Es']??spanishTextFields[key+'Es']):settings[key];
export function applyCreatorSettings(input){
 let s;try{s=validateCreatorSettings(input)}catch{return false}
 lastSettings=s;const root=document.documentElement;for(const key of ['headingFont','bodyFont','headingScale','heroX','heroY','aboutX','aboutY','heroRadius','aboutRadius'])root.toggleAttribute('data-setting-'+key.toLowerCase(),s[key]!==undefined&&s[key]!=='original');
 const style=(key,value)=>{if(value===undefined)root.style.removeProperty(key);else root.style.setProperty(key,value)};
 for(const key of ['paper','ink','sage','forest'])style('--'+key,s[key]);
 style('--creator-heading',s.headingFont&&s.headingFont!=='original'?s.headingFont+',serif':undefined);
 style('--creator-body',s.bodyFont&&s.bodyFont!=='original'?s.bodyFont+',sans-serif':undefined);
 for(const [key,varName] of [['heroX','hero-x'],['heroY','hero-y'],['aboutX','about-x'],['aboutY','about-y']])style('--creator-'+varName,s[key]===undefined?undefined:s[key]+'%');
 for(const key of ['heroRadius','aboutRadius'])style('--creator-'+key,s[key]===undefined?undefined:s[key]+'px');
 style('--creator-scale',s.headingScale===undefined?undefined:String(s.headingScale/100));
 const set=(selector,value)=>{for(const n of document.querySelectorAll(selector)){if(!original.has(n))original.set(n,n.innerHTML);if(value===undefined)n.innerHTML=original.get(n);else n.textContent=value}};
 set('.hero h1 span:nth-child(1)',localized(s,'heroLine1'));set('.hero h1 span:nth-child(2)',localized(s,'heroLine2'));set('.hero h1 i',localized(s,'heroLine3'));
 set('.hero-copy .intro,.hero-mobile-summary .intro',localized(s,'intro'));set('#about .intro',localized(s,'about'));set('#meetIntro',localized(s,'meetIntro'));set('#meetStory',localized(s,'meetStory'));set('#kit h2',localized(s,'kitTitle'));set('#kitTerms',localized(s,'kitTerms'));
 for(const [id,key,visible] of [['kitFormats','kitFormats',true],['kitRates','kitRates',s.showRates===true],['kitStats','kitStats',s.showStats===true]]){const n=document.getElementById(id);if(n){n.textContent=localized(s,key)||'';n.hidden=!visible||!n.textContent.trim()}}
 for(const id of ['films','photos','lab','work','content-style','formats','services','process','why','about','meet','kit']){const hidden=(s.hiddenSections||[]).includes(id);if(id==='kit'){for(const b of document.querySelectorAll('[data-dialog="kit"]'))b.hidden=hidden;const d=document.getElementById('kit');if(hidden&&d?.open)d.close()}else{const n=document.getElementById(id);if(n)n.hidden=hidden;for(const a of document.querySelectorAll('a[href="#'+id+'"]'))a.hidden=hidden}}
 for(const [key,id] of [['instagramUrl','instagramLink'],['tiktokUrl','tiktokLink'],['youtubeUrl','youtubeLink']]){for(const link of document.querySelectorAll('#'+id+', [data-social="'+key+'"]')){link.hidden=!s[key];if(s[key])link.href=s[key];else link.removeAttribute('href')}}
 for(const key of Object.keys(galleryDefaults))root.dataset[key]=s[key]??galleryDefaults[key];
 window.dispatchEvent(new CustomEvent('creator-media-settings',{detail:{media:s.mediaPresentation||{},labels:s.categoryLabels||{},custom:s.customCategories||[]}}));
 return true;
}
let draftActive=false;
export async function loadCreatorSettings(){applyCreatorSettings(lastSettings);try{const response=await fetch('/v1/public-portfolio/settings',{credentials:'omit',cache:'no-store'});if(response.ok){const data=await response.json();if(!draftActive)applyCreatorSettings(data.settings||{})}}catch{}}
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent||window.parent===window||event.data?.type!=='creator-settings-preview')return;draftActive=true;applyCreatorSettings(event.data.settings)});

window.addEventListener('creator-language-change',()=>applyCreatorSettings(lastSettings));

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',loadCreatorSettings,{once:true});else void loadCreatorSettings();
