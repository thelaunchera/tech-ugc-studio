// Local voice-over timing assistant: acoustic energy, not speech recognition.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function speechRegions(buffer,limit=60){
 const rate=buffer?.sampleRate;if(!Number.isFinite(rate)||rate<1000||!buffer.length)throw Error('Audio inválido.');
 const duration=Math.min(limit,buffer.length/rate),hop=Math.max(1,Math.round(rate*.025)),n=Math.floor(duration*rate/hop);
 if(n<8)return [];
 const samples=Array.from({length:Math.min(2,buffer.numberOfChannels||1)},(_,i)=>buffer.getChannelData(i)),energy=[];
 for(let j=0;j<n;j++){let e=0,k=0;for(const ch of samples)for(let i=j*hop;i<Math.min((j+1)*hop,ch.length);i+=4){e+=ch[i]*ch[i];k++}energy.push(Math.sqrt(e/Math.max(1,k)))}
 const sorted=[...energy].sort((a,b)=>a-b),noise=sorted[Math.floor(n*.15)],peak=sorted[Math.floor(n*.95)],threshold=Math.max(.003,Math.min(peak*.35,Math.max(noise*2.4,peak*.06)));
 if(peak<.004)return [];
 const ranges=[];let start=-1,last=-1;
 for(let j=0;j<n;j++){if(energy[j]>=threshold){if(start<0)start=j;last=j}else if(start>=0&&j-last>=8){if(last-start>=3)ranges.push({start:start*hop/rate,end:(last+1)*hop/rate});start=-1;last=-1}}
 if(start>=0&&last-start>=3)ranges.push({start:start*hop/rate,end:(last+1)*hop/rate});
 return ranges;
}
export function splitScript(script){
 if(typeof script!=='string'||script.length>6000)throw Error('Guion máximo: 6000 caracteres.');
 const words=script.trim().split(/\s+/).filter(Boolean),parts=[];let group=[];
 for(const w of words){if(w.length>100)throw Error('Hay una palabra demasiado larga.');if(group.length&&(group.length>=7||group.join(' ').length+w.length+1>58)){parts.push(group.join(' '));group=[]}group.push(w);if(group.length>=3&&/[.!?…]$/.test(w)){parts.push(group.join(' '));group=[]}}
 if(group.length)parts.push(group.join(' '));return parts;
}
export function alignScript(script,regions,duration){
 const parts=splitScript(script);if(!parts.length)throw Error('Escribe o pega el guion primero.');
 const spans=(regions||[]).filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.start>=0&&r.end>r.start).map(r=>({start:clamp(r.start,0,duration),end:clamp(r.end,0,duration)})).filter(r=>r.end>r.start).sort((a,b)=>a.start-b.start);
 const total=spans.reduce((s,r)=>s+r.end-r.start,0);if(total<.2||total/parts.length<.25)throw Error('No se detectó suficiente voz para este guion. Revisa audio y duración.');
 const weights=parts.map(t=>t.split(/\s+/).length),sum=weights.reduce((a,b)=>a+b,0);
 const at=(p,end=false)=>{let pos=clamp(p,0,total);for(let i=0;i<spans.length;i++){const r=spans[i],len=r.end-r.start;if(pos<len||(end&&pos<=len+.000001)||i===spans.length-1)return clamp(r.start+pos,r.start,r.end);pos-=len}return duration};
 let consumed=0;return parts.map((text,i)=>{const start=at(total*consumed/sum);consumed+=weights[i];const end=at(total*consumed/sum,true);return {start:Math.round(start*1000)/1000,end:Math.round(end*1000)/1000,text}}).filter(c=>c.end>c.start);
}
export function toSRT(cues){
 const fmt=t=>{const ms=Math.max(0,Math.round(t*1000)),p=(n,w=2)=>String(n).padStart(w,'0');return p(Math.floor(ms/3600000))+':'+p(Math.floor(ms/60000)%60)+':'+p(Math.floor(ms/1000)%60)+','+p(ms%1000,3)};
 return cues.map((c,i)=>(i+1)+'\n'+fmt(c.start)+' --> '+fmt(c.end)+'\n'+c.text).join('\n\n');
}
export function alignCuts(scenes,regions){
 if(scenes.length<2)return scenes;
 const total=scenes.reduce((a,s)=>a+s.seconds,0),pauses=[];
 for(let i=1;i<regions.length;i++){const a=regions[i-1].end,b=regions[i].start;if(b-a>=.18)pauses.push((a+b)/2)}
 let desired=0,prior=0;const next=scenes.map((s,i)=>{desired+=s.seconds;let end=i===scenes.length-1?total:desired;
 if(i<scenes.length-1){const candidates=pauses.filter(t=>Math.abs(t-desired)<=.5&&t-prior>=.5&&t-prior<=15&&total-t>=(scenes.length-i-1)*.5&&total-t<=(scenes.length-i-1)*15);if(candidates.length)end=candidates.sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired))[0];end=clamp(end,Math.max(prior+.5,total-(scenes.length-i-1)*15),Math.min(prior+15,total-(scenes.length-i-1)*.5))}
 const seconds=+(end-prior).toFixed(4);prior=end;return seconds===s.seconds?s:{...s,seconds,track:[]}});
 return next.every(s=>s.seconds>=.5&&s.seconds<=15)?next:scenes;
}
