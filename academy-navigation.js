import {lessons} from './creator-academy.js';
export const academyTabs=[['learning','Learning'],['recording','Recording'],['creative','Creative Direction'],['english','English'],['pricing','Pricing'],['teleprompter','Teleprompter'],['resources','Resources']];
export function academyProgress(data){
 const rows=Array.isArray(data?.['Creator Academy'])?data['Creator Academy']:[];
 const completed=lessons.filter(l=>rows.some(r=>r.id===l[0]&&r.completed===true)).length;
 const resume=rows.find(r=>r.id==='__academy_resume')?.lesson;
 const next=lessons.find(l=>l[0]===resume)||lessons.find(l=>!rows.some(r=>r.id===l[0]&&r.completed===true))||lessons[0];
 return {completed,total:lessons.length,percent:Math.round(completed/lessons.length*100),next:next[1]};
}
export function mountAcademyTabs(host,{initial='learning',onChange=()=>{},onLeave=()=>{}}={}){
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const shell=make('div');shell.className='academy-shell';const bar=make('div');bar.className='academy-tabs';bar.setAttribute('role','tablist');bar.setAttribute('aria-label','Creator Academy');shell.append(bar);host.append(shell);
 const panels={},buttons={};let active=null;
 for(const [id,label] of academyTabs){const b=make('button',label);b.type='button';b.id='academy-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','academy-panel-'+id);b.onclick=()=>show(id,true);bar.append(b);buttons[id]=b;const p=make('div');p.id='academy-panel-'+id;p.className='academy-panel';p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);panels[id]=p;shell.append(p)}
 function show(id,focus=false){if(!panels[id])id='learning';if(active&&active!==id)onLeave(active);active=id;for(const [key] of academyTabs){const selected=key===id;panels[key].hidden=!selected;buttons[key].setAttribute('aria-selected',String(selected));buttons[key].tabIndex=selected?0:-1}onChange(id);if(focus)buttons[id].focus?.();return id}
 bar.onkeydown=e=>{const i=academyTabs.findIndex(x=>x[0]===active);let next;if(e.key==='ArrowRight')next=(i+1)%academyTabs.length;else if(e.key==='ArrowLeft')next=(i+academyTabs.length-1)%academyTabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=academyTabs.length-1;else return;e.preventDefault();show(academyTabs[next][0],true)};
 show(initial);return {panels,show};
}
