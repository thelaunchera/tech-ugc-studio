export function makeControlTabs(root,items,storageKey){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const bar=el('div');bar.className='workspace-tabs';bar.setAttribute('role','tablist');const panels={},buttons={};let selected;
 function show(id,focus=false){if(!panels[id])id=items[0][0];selected=id;for(const [key] of items){panels[key].hidden=key!==id;buttons[key].setAttribute('aria-selected',String(key===id));buttons[key].tabIndex=key===id?0:-1}try{sessionStorage.setItem(storageKey,id)}catch{}if(focus)buttons[id].focus?.()}
 for(const [id,title] of items){const b=el('button',title);b.type='button';b.id=storageKey+'-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls',b.id+'-panel');b.onclick=()=>show(id,true);bar.append(b);buttons[id]=b;const p=el('div');p.id=b.id+'-panel';p.className='workspace-panel';p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);panels[id]=p}
 bar.onkeydown=e=>{const i=items.findIndex(x=>x[0]===selected);let j;if(e.key==='ArrowRight')j=(i+1)%items.length;else if(e.key==='ArrowLeft')j=(i+items.length-1)%items.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=items.length-1;else return;e.preventDefault();show(items[j][0],true)};
 root.append(bar,...Object.values(panels));let last;try{last=sessionStorage.getItem(storageKey)}catch{}show(last);return {panels,show};
}
export function matchesMessage(m,query,unreadOnly=false){const q=String(query||'').trim().toLowerCase();return (!unreadOnly||!!m.unread)&&(!q||[m.subject,m.from,m.to,m.snippet].join(' ').toLowerCase().includes(q))}
export function uniqueAlerts(items){const seen=new Set();return items.filter(x=>{const k=JSON.stringify([x.module,x.title,x.date,x.pref]);if(seen.has(k))return false;seen.add(k);return true})}
