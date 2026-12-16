// Deterministic editorial animation parameters shared by Canvas and Remotion.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const num=(n,d,a,b)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,a,b):d;
const choice=(v,values,d)=>values.includes(v)?v:d;
export const TRANSITIONS=['none','dip-black','dip-white','wipe','iris','light-leak'];
export const ANIMATIONS=['none','fade','rise','push','pop','pull-back'];
export const LIGHTS=['none','warm','cool','sweep','vignette'];
export const TITLES=['classic','typewriter','slide','stamp','outline'];
export const CAMERAS=['none','dolly','drift','handheld'];
export function normalizeCreative(v={}){
 return {transition:choice(v?.transition,TRANSITIONS,'none'),entrance:choice(v?.entrance,ANIMATIONS,'none'),exit:choice(v?.exit,ANIMATIONS,'none'),light:choice(v?.light,LIGHTS,'none'),title:choice(v?.title,TITLES,'classic'),camera:choice(v?.camera,CAMERAS,'none'),intensity:num(v?.intensity,.65,0,1),duration:num(v?.duration,.35,.1,2),speed:num(v?.speed,1,.5,2)};
}
export const PRESETS={
 'clean-beauty':{label:'Clean Beauty',entrance:'fade',exit:'none',transition:'dip-white',light:'warm',title:'outline',camera:'dolly',intensity:.35,duration:.45,speed:.8},
 'editorial-launch':{label:'Editorial Launch',entrance:'rise',exit:'fade',transition:'wipe',light:'sweep',title:'slide',camera:'drift',intensity:.65,duration:.35,speed:1},
 'tech-demo':{label:'Tech Demo',entrance:'push',exit:'none',transition:'dip-black',light:'cool',title:'typewriter',camera:'none',intensity:.45,duration:.25,speed:1.25},
 'lifestyle-film':{label:'Lifestyle Film',entrance:'pull-back',exit:'fade',transition:'light-leak',light:'vignette',title:'classic',camera:'handheld',intensity:.35,duration:.6,speed:.7},
 'product-reveal':{label:'Product Reveal',entrance:'pop',exit:'pull-back',transition:'iris',light:'sweep',title:'stamp',camera:'dolly',intensity:.7,duration:.45,speed:1}
};
const ease=x=>1-(1-clamp(x,0,1))**3;
export function creativeFrame(scene,t){
 const c=normalizeCreative(scene.creative),duration=Math.max(.001,scene.seconds),d=Math.min(duration/2,c.duration/c.speed),p=clamp(t/duration,0,1),a=1-ease(t/d),b=1-ease((duration-t)/d),strength=c.intensity;
 const pose={x:0,y:0,scale:1,rotation:0,opacity:1};
 const apply=(name,k)=>{const v=k*strength;if(name==='fade')pose.opacity*=1-v;if(name==='rise'){pose.y+=.13*v;pose.opacity*=1-v}if(name==='push'){pose.x-=.2*v;pose.opacity*=1-v*.6}if(name==='pop'){pose.scale*=1-.3*v;pose.opacity*=1-v*.5}if(name==='pull-back')pose.scale*=1+.22*v};
 apply(c.entrance,a);apply(c.exit,b);
 if(c.camera==='dolly')pose.scale*=1+.13*p*strength;
 if(c.camera==='drift'){pose.x+=Math.sin(p*Math.PI)*.055*strength;pose.scale*=1+.08*strength}
 if(c.camera==='handheld'){pose.x+=Math.sin(t*6*c.speed)*.007*strength;pose.y+=Math.cos(t*4*c.speed)*.006*strength;pose.rotation+=Math.sin(t*3*c.speed)*.7*strength;pose.scale*=1+.035*strength}
 // Boundary treatments are deliberately single-scene, not overlapping cross-dissolves.
 const boundary=Math.max(a,b)*strength, titleProgress=ease(t/Math.min(duration,Math.max(.1,.65/c.speed)));
 return {pose,transition:c.transition,boundary,light:c.light,lightAmount:strength,lightX:p,title:c.title,titleProgress};
}
export function drawCreativeLight(ctx,f,w,h){
 if(f.light==='none'||!f.lightAmount)return;
 ctx.save();ctx.globalAlpha=f.lightAmount;
 let g;
 if(f.light==='vignette'){g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.18,w/2,h/2,Math.max(w,h)*.65);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,.5)')}
 else if(f.light==='sweep'){const x=(-.35+1.7*f.lightX)*w;g=ctx.createLinearGradient(x-w*.22,0,x+w*.22,h*.15);g.addColorStop(0,'transparent');g.addColorStop(.5,'rgba(255,244,213,.45)');g.addColorStop(1,'transparent')}
 else{g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,f.light==='warm'?'rgba(255,175,98,.28)':'rgba(110,177,255,.28)');g.addColorStop(1,'transparent')}
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore()
}
export function drawBoundary(ctx,f,w,h,bg){
 if(f.transition==='none'||f.boundary<=0)return;
 const a=f.boundary;ctx.save();
 if(f.transition==='dip-black'||f.transition==='dip-white'){ctx.globalAlpha=a;ctx.fillStyle=f.transition==='dip-black'?'#000':'#fff';ctx.fillRect(0,0,w,h)}
 else if(f.transition==='wipe'){ctx.fillStyle=bg;ctx.fillRect(0,0,w*a,h)}
 else if(f.transition==='iris'){ctx.fillStyle=bg;ctx.beginPath();ctx.rect(0,0,w,h);ctx.ellipse(w/2,h/2,Math.max(.01,w*(1-a)*.76),Math.max(.01,h*(1-a)*.76),0,0,Math.PI*2);ctx.fill('evenodd')}
 else{const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(255,95,35,.9)');g.addColorStop(.5,'rgba(255,220,150,.45)');g.addColorStop(1,'transparent');ctx.globalAlpha=a;ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
 ctx.restore()
}
export function titleReveal(text,f){
 if(f.title!=='typewriter')return text;
 const chars=Array.from(text);return chars.slice(0,Math.ceil(chars.length*f.titleProgress)).join('');
}
