// Shared art direction for editable PPTX and canvas previews. No external assets.
export const palettes={
 olive:['#F8F5EF','#262421','#89966C'],rose:['#FBE8E7','#32262A','#B46E80'],ink:['#222421','#FAF8F3','#CFD8BA'],sun:['#FAF8F3','#191919','#F2D85B'],
 strawberry:['#FCE4E8','#492435','#F44F88'],cherry:['#F7E9DF','#431A21','#B72140'],matcha:['#E3EBCF','#233B29','#87A84B'],lilac:['#E9E3FC','#332549','#A891E8'],
 cobalt:['#E3EBFF','#182A50','#375BDA'],peach:['#FFE1CE','#4A2C25','#E98258'],butter:['#FFF0B7','#463614','#E2AD27'],mocha:['#E5CBB6','#43291D','#A66C48'],
 ocean:['#D2F3EF','#153C43','#23A5A8'],plum:['#442941','#FFF1DE','#EE9CC5'],midnight:['#18213E','#FFF8EC','#9CAEFF'],forest:['#1D392D','#F6F3DC','#B7D67B'],
 citrus:['#FFF5E5','#382811','#FF8C36'],bubblegum:['#FFDCEB','#53243F','#FF80BF'],retro:['#F5E5CA','#302A27','#DB5C45'],mono:['#FFFFFF','#161616','#ADADAD'],
 terracotta:['#F3DDD0','#54332A','#B96249'],ice:['#E7F3FB','#203C57','#86BEDB'],espresso:['#352923','#FFF0DD','#D8A37D'],lavenderLime:['#EAE1FF','#2A2940','#CDEB58']
};
export const styles=[['editorial','Editorial magazine'],['minimal','Quiet luxury'],['seamless','Continuous ribbon'],['collage','Scrapbook pop'],['bold','Bold typography'],['product','Product campaign'],['retro','Retro poster'],['contrast','Color block'],['story','Story / checklist']];
export const roles=[['auto','Auto art direction'],['cover','Cover'],['feature','Feature'],['detail','Detail / note'],['quote','Quote'],['cta','Call to action']];
const valid=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
export function luminance(c){const n=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*n[0]+.7152*n[1]+.0722*n[2]}
export const contrasting=c=>luminance(c)>.39?'#191919':'#FFFFFF';
export function blend(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')}
export function sanitizeArt(s){const out={};if(styles.some(([k])=>k===s.artStyle))out.artStyle=s.artStyle;if(roles.some(([k])=>k===s.role)&&s.role!=='auto')out.role=s.role;if(Array.isArray(s.artColors)&&s.artColors.length===3&&s.artColors.every(c=>/^#[0-9a-f]{6}$/i.test(c)))out.artColors=s.artColors.slice();if(typeof s.photoId==='string'&&/^[a-f0-9-]{36}$/i.test(s.photoId))out.photoId=s.photoId;return out}
export function scene(p,s,i){const src=s.artColors||p.colors||palettes.olive;let [bg,fg,ac]=src.map((c,i)=>valid(c,palettes.olive[i]));const style=s.artStyle||p.style||'editorial';const role=s.role|| (i===0?'cover':i===p.slides.length-1?'cta':i%3===1?'feature':i%3===2?'detail':'quote');
const shapes=[],texts=[];const shape=(name,x,y,w,h,c,geom='rect')=>shapes.push({name,x,y,w,h,c,geom});const text=(name,value,x,y,w,h,size,c=fg,font='Arial',bold=false)=>texts.push({name,value:String(value??''),x,y,w,h,size,c,font,bold});const soft=blend(bg,ac,.25),paper=blend(bg,'#FFFFFF',.65),dark=contrasting(ac);let x=84,y=250,w=912,h=480,bodyY=790,bodyH=300,head=100,font='Georgia',photo=null;
if(style==='minimal'){shape('Hairline',84,180,912,5,ac);shape('Accent dot',905,76,72,72,ac,'ellipse');head=106;if(role==='quote'){y=350;shape('Quote block',70,220,12,850,ac)}if(role==='cta'){shape('CTA panel',55,1010,970,176,soft)}}
else if(style==='seamless'){shape('Ribbon continuous',0,960,1080,210,ac);shape('Ribbon shadow',0,1170,1080,28,soft);shape('Corner label',84,76,270,62,soft,'roundRect');head=99}
else if(style==='collage'){shape('Paper cutout',48,190,984,925,paper,'roundRect');shape('Tape',340,155,400,70,ac);shape('Sticker circle',820,88,176,176,ac,'ellipse');shape('Sticker center',853,121,110,110,paper,'ellipse');shape('Bottom note',110,1030,860,150,soft,'roundRect');font='Arial';head=98;x=110;w=850;y=role==='cover'?320:275;bodyY=790;if(role==='feature'||s.photoId){photo={x:545,y:585,w:410,h:420};w=850;h=275;bodyY=620;bodyH=340}}
else if(style==='bold'){font='Arial';head=132;shape('Headline slab',0,190,1080,635,ac);shape('Footer rule',80,1190,920,8,ac);fg=dark;x=70;y=250;w=940;h=550;bodyY=880;bodyH=260;if(role==='cta'){shape('CTA inset',65,895,950,230,soft,'roundRect')}}
else if(style==='product'){shape('Product background',530,180,490,965,soft,'roundRect');shape('Product halo',575,240,400,400,ac,'ellipse');shape('Product pedestal',575,970,400,112,paper,'roundRect');x=70;y=240;w=440;h=440;head=83;bodyY=740;bodyH=330;photo={x:555,y:340,w:440,h:580}}
else if(style==='retro'){shape('Outer poster',35,35,1010,1280,ac,'roundRect');shape('Inner poster',58,58,964,1234,bg,'roundRect');shape('Top circle',820,95,130,130,ac,'ellipse');shape('Bottom stripes',90,1040,900,48,ac);shape('Bottom stripes pale',90,1100,900,24,soft);x=105;w=870;y=270;head=110;bodyY=770;bodyH=250}
else if(style==='contrast'){shape('Upper field',0,0,1080,715,ac);shape('Lower field',0,715,1080,635,bg);shape('Graphic disc',850,85,155,155,dark,'ellipse');font='Arial';head=112;y=225;h=455;bodyY=805;bodyH=350;fg=dark}
else if(style==='story'){shape('Index rail',0,0,150,1350,ac);shape('Note card',190,220,820,840,soft,'roundRect');shape('Number chip',190,100,150,70,ac,'roundRect');x=230;w=730;y=270;head=90;bodyY=720;bodyH=300}
else{if(role==='cover'){shape('Accent column',780,0,300,1350,ac);shape('Inset',810,78,240,1194,bg);w=660;head=105}else if(role==='feature'){shape('Feature paper',60,190,960,990,soft,'roundRect');x=115;w=850;y=270;head=96}else if(role==='detail'){shape('Editorial block',0,930,1080,240,ac);shape('Upper accent',85,165,300,12,ac);head=95}else if(role==='quote'){shape('Quotation bar',60,220,18,850,ac);x=110;w=850;head=112;y=300}else{shape('CTA field',55,210,970,925,ac,'roundRect');x=115;y=300;w=850;h=470;head=108;bodyY=825;bodyH=245;fg=dark}}
if(s.photoId&&!photo){photo={x:550,y:650,w:440,h:430};if(w>500){bodyY=Math.min(bodyY,740);bodyH=340}}
if(photo&&s.photoId){shape('Photo backing',photo.x-12,photo.y-12,photo.w+24,photo.h+24,paper,'roundRect');if(w>500){h=Math.min(h,350);bodyY=Math.max(y+h+32,photo.y);bodyH=340}}
const bodyW=photo&&s.photoId&&w>500?Math.max(260,photo.x-x-30):w;
const bodyColor=(style==='bold'||style==='contrast')?src[1]:fg;const topColor=style==='contrast'?dark:src[1];const footColor=style==='seamless'?src[1]:src[1];
text('Label',s.eyebrow||'DAILIN CREATES',style==='story'?195:84,83,style==='story'?680:820,70,29,topColor,'Arial',true);
text('Headline',s.title,x,y,w,h,head,fg,font,true);
text('Body',s.body,x,bodyY,bodyW,bodyH,43,bodyColor,'Arial');
text('Brand','DAILIN CREATES / UGC',style==='story'?195:84,1230,650,62,26,footColor,'Arial',true);
text('Page',String(i+1).padStart(2,'0')+' / '+String(p.slides.length).padStart(2,'0'),875,1230,150,62,26,footColor,'Arial',true);
return {bg,shapes,texts,photo:s.photoId?photo:null,style,role}}
