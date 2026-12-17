// Shared public allowlist. No arbitrary CSS, markup, URLs or private workspace fields.
export const textFields={meetIntro:'I’m naturally curious, a little obsessed with the details, and always imagining what could be done differently.',meetStory:'I love bringing ideas to life through storytelling, creativity and technology.',heroLine1:'Real stories.',heroLine2:'Creative visuals.',heroLine3:'Content that connects.',intro:'Give me a product, a little creative freedom, and let me show you what’s possible.',about:'I’m an independent creator interested in the intersection of technology, creativity and everyday life. I love making ideas feel approachable, products feel personal, and visuals feel intentional.',kitTitle:"Let's collaborate.",kitFormats:'UGC videos · Product photography · AI creative campaigns · Product demonstrations · Voiceover & storytelling · Lifestyle content · Paid ad creatives',kitTerms:'Brief → Creative concept → Production → Editing → Delivery. Deliverables, usage rights and revisions are agreed per project.',kitRates:'',kitStats:''};
export const spanishTextFields={meetIntroEs:'Soy curiosa por naturaleza, me encantan los detalles y siempre imagino cómo hacer las cosas de otra manera.',meetStoryEs:'Me encanta dar vida a las ideas mediante historias, creatividad y tecnología.',"heroLine1Es":"Historias reales.","heroLine2Es":"Visuales creativos.","heroLine3Es":"Contenido que conecta.","introEs":"Dame un producto, un poco de libertad creativa y déjame mostrarte lo que es posible.","aboutEs":"Soy una creadora independiente interesada en la conexión entre tecnología, creatividad y vida cotidiana. Me encanta hacer que las ideas sean accesibles, los productos se sientan cercanos y cada imagen tenga intención.","kitTitleEs":"Colaboremos.","kitFormatsEs":"Videos UGC · Fotografía de producto · Campañas creativas con IA · Demostraciones de producto · Narración y voz en off · Contenido lifestyle · Creatividades publicitarias","kitTermsEs":"Brief → Concepto creativo → Producción → Edición → Entrega. Los entregables, derechos de uso y revisiones se acuerdan por proyecto.","kitRatesEs":"","kitStatsEs":""};
export const portfolioCategories=['Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness','Beauty & Skincare','Fashion & Accessories','Lifestyle & Wellness','Tech & Digital Products','Food & Beverage','Product Photography','Meet Dailin','AI Campaigns','Cinematic Product Videos','Creative Advertising','Product Animations','Concept Photography','Visual Storytelling','Mixed Media'];
export const galleryOptions={videoFrame:['phone','plain'],galleryLayout:['grid','carousel'],videoFit:['contain','cover']};
export const galleryDefaults={videoFrame:'phone',galleryLayout:'grid',videoFit:'contain'};
export const socialFields={instagramUrl:'',tiktokUrl:'',youtubeUrl:''};
export const colors={paper:'#f5f2e9',ink:'#20251e',sage:'#b9c4a9',forest:'#344531'};
export const fonts={heading:['original','Georgia','Palatino','Arial'],body:['original','Arial','Georgia','Verdana']};
export const sections=['films','photos','lab','work','content-style','formats','services','process','why','about','meet','kit'];
export const ranges={heroX:[0,100],heroY:[0,100],aboutX:[0,100],aboutY:[0,100],heroRadius:[0,40],aboutRadius:[0,40],headingScale:[80,120]};
export function validateMediaPresentation(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>100)throw Error('Invalid media presentation');
 const out={};
 for(const [id,entry] of Object.entries(value)){
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!entry||typeof entry!=='object'||Array.isArray(entry))throw Error('Invalid media entry');
  const row={};
  for(const [key,v] of Object.entries(entry)){
   if(['campaign','campaignEs','label','labelEs'].includes(key)){if(typeof v!=='string'||v.length>100||/[\u0000-\u001f]/.test(v))throw Error('Invalid public label');row[key]=v.trim()}
   else if(key==='frame'||key==='fit'){if(!(key==='frame'?galleryOptions.videoFrame:galleryOptions.videoFit).includes(v))throw Error('Invalid media option');row[key]=v}
   else if(key==='posterId'||key==='customCategory'){if(typeof v!=='string'||(v!==''&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)))throw Error('Invalid reference');row[key]=v}
   else if(key==='posterX'||key==='posterY'){if(!Number.isInteger(v)||v<0||v>100)throw Error('Invalid position');row[key]=v}
   else if(key==='order'){if(!Number.isInteger(v)||v<0||v>999)throw Error('Invalid order');row[key]=v}
   else if(key==='hidden'){if(typeof v!=='boolean')throw Error('Invalid visibility');row[key]=v}
   else throw Error('Unknown media field');
  }if(Object.keys(row).length)out[id]=row;
 }if(JSON.stringify(out).length>14000)throw Error('Media settings too large');return out;
}
export const heroElementTypes=['text','sparkle','star','ring','oval','line','arrow','bow','heart','snowflake','sticker'];
export function validateHeroElements(value){
 if(!Array.isArray(value)||value.length>16)throw Error('Invalid hero elements');
 const seen=new Set();return value.map(e=>{
  if(!e||typeof e!=='object'||Object.keys(e).some(k=>!['id','type','text','textEs','x','y','size','rotation','opacity','color','layer','visible','devices','mediaId','deviceLayout'].includes(k))||!/^[-0-9a-f]{36}$/i.test(e.id||'')||seen.has(e.id)||!heroElementTypes.includes(e.type))throw Error('Invalid hero element');
  seen.add(e.id);const limits={x:[0,100],y:[0,100],size:[3,45],rotation:[-180,180],opacity:[10,100]};
  for(const [k,[min,max]] of Object.entries(limits))if(!Number.isInteger(e[k])||e[k]<min||e[k]>max)throw Error('Invalid element range');
  if(!/^#[0-9a-f]{6}$/i.test(e.color||'')||!['behind','front'].includes(e.layer)||typeof e.visible!=='boolean'||!Array.isArray(e.devices)||!e.devices.length||e.devices.some(d=>!['phone','tablet','desktop'].includes(d)))throw Error('Invalid element style');
  for(const k of ['text','textEs'])if(typeof e[k]!=='string'||e[k].length>100||/[\u0000-\u001f]/.test(e[k]))throw Error('Invalid element text');
  if(e.type==='sticker'){if(typeof e.mediaId!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.mediaId))throw Error('Invalid sticker reference');}
  else if(e.mediaId!==undefined||e.deviceLayout!==undefined)throw Error('Unexpected sticker fields');
  if(e.deviceLayout!==undefined){if(!e.deviceLayout||typeof e.deviceLayout!=='object'||Array.isArray(e.deviceLayout))throw Error('Invalid sticker layout');for(const [device,row] of Object.entries(e.deviceLayout)){if(!['phone','tablet','desktop','laptop'].includes(device)||!row||typeof row!=='object'||Array.isArray(row))throw Error('Invalid sticker device');for(const [key,v] of Object.entries(row)){if(!limits[key]||!Number.isInteger(v)||v<limits[key][0]||v>limits[key][1])throw Error('Invalid sticker layout');}}}
  return {...e,devices:[...new Set(e.devices)]};
 });
}
export function resolveHeroElement(item,device,heroSync=true){return item.type==='sticker'&&!heroSync?{...item,...(item.deviceLayout?.[device]||(device==='laptop'?item.deviceLayout?.desktop:undefined))}:item}
export const textureTypes=['original','inherit','solid','grain','linen','canvas','marble','grid','festive','stripes'];
export const appearanceTargets=['global','hero','meet','ticker','films','photos','lab','work','content-style','formats','services','process','why','about','kit','contact','footer'];
export const texturePresets={
 'Soft Editorial':{texture:'grain',base:'#faf8f3',ink:'#344531',accent:'#aab49c',intensity:20},
 'Olive Minimal':{texture:'linen',base:'#e8ebdf',ink:'#344531',accent:'#78866d',intensity:18},
 'Warm Paper':{texture:'canvas',base:'#f5ebdc',ink:'#493c31',accent:'#bca88c',intensity:15},
 'Holiday Campaign':{texture:'festive',base:'#f8f2e7',ink:'#344531',accent:'#b49863',intensity:28},
 'Romantic Valentine':{texture:'grain',base:'#fae9e8',ink:'#743e4b',accent:'#c28791',intensity:23}
};
export function validateAppearance(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid appearance');
 const out={};for(const [target,row] of Object.entries(value)){
  if(!appearanceTargets.includes(target)||!row||typeof row!=='object'||Array.isArray(row))throw Error('Invalid appearance target');
  const style={};for(const [key,v] of Object.entries(row)){
   if(key==='texture'){if(!textureTypes.includes(v))throw Error('Invalid texture')}
   else if(['base','ink','accent'].includes(key)){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Invalid appearance color')}
   else if(['intensity','stripeWidth','stripeGap','angle'].includes(key)){const limits={intensity:[0,100],stripeWidth:[1,100],stripeGap:[1,100],angle:[0,180]}[key];if(!Number.isInteger(v)||v<limits[0]||v>limits[1])throw Error('Invalid appearance range')}
   else if(key==='font'){if(!fonts.heading.includes(v))throw Error('Invalid appearance font')}
   else throw Error('Unknown appearance field');
   style[key]=v;
  }out[target]=style;
 }return out;
}
export function validateDesktopType(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid desktop type');
 const out={};for(const [key,v] of Object.entries(value)){if(!['hero','heading','subheading','body','stripe'].includes(key)||!Number.isInteger(v)||v<75||v>150)throw Error('Invalid desktop type size');out[key]=v}return out;
}
export function validateStripeCopy(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid stripe copy');
 const out={};for(const [target,row] of Object.entries(value)){if(!['content-style','why','ticker'].includes(target)||!row||typeof row!=='object'||Array.isArray(row))throw Error('Invalid stripe target');const allowed=target==='ticker'?['item1','item2','item3','item4']:['kicker','title','accent',...Array.from({length:6},(_,i)=>'item'+(i+1))];const fields={};for(const [key,v] of Object.entries(row)){if(!allowed.includes(key.replace(/Es$/,''))||typeof v!=='string'||v.length>120||/[\u0000-\u001f]/.test(v))throw Error('Invalid stripe text');fields[key]=v}out[target]=fields}return out;
}
export function validateCreatorSettings(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid settings');
 const out={};for(const [k,v] of Object.entries(input)){
 if(Object.hasOwn(textFields,k)||Object.hasOwn(spanishTextFields,k)){if(typeof v!=='string'||v.length>1500)throw Error('Invalid text');out[k]=v}
 else if(Object.hasOwn(socialFields,k)){if(typeof v!=='string'||v.length>300)throw Error('Invalid social link');if(v){const u=new URL(v);const allowed={instagramUrl:['instagram.com','www.instagram.com'],tiktokUrl:['tiktok.com','www.tiktok.com'],youtubeUrl:['youtube.com','www.youtube.com']}[k];if(u.protocol!=='https:'||!allowed.includes(u.hostname)||u.username||u.password||u.port||u.search||u.hash||u.pathname==='/'||!/^\/[a-zA-Z0-9_.@/-]+$/.test(u.pathname))throw Error('Invalid social link')}out[k]=v}
 else if(k==='categoryLabels'){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>20)throw Error('Invalid category labels');const labels={};for(const [category,entry] of Object.entries(v)){if(!portfolioCategories.includes(category)||!entry||typeof entry!=='object'||Array.isArray(entry))throw Error('Invalid category');const row={};for(const [lang,label] of Object.entries(entry)){if(!['en','es'].includes(lang)||typeof label!=='string'||label.length>80||/[\u0000-\u001f]/.test(label))throw Error('Invalid category label');if(label.trim())row[lang]=label.trim()}if(Object.keys(row).length)labels[category]=row}out[k]=labels}
 else if(k==='customCategories'){if(!Array.isArray(v)||v.length>20)throw Error('Invalid custom categories');const seen=new Set();out[k]=v.map(entry=>{if(!entry||typeof entry!=='object'||Object.keys(entry).some(k=>!['id','en','es'].includes(k))||typeof entry.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)||seen.has(entry.id)||typeof entry.en!=='string'||!entry.en.trim()||entry.en.length>80||typeof entry.es!=='string'||entry.es.length>80)throw Error('Invalid custom category');seen.add(entry.id);return {id:entry.id,en:entry.en.trim(),es:entry.es.trim()}})}
 else if(k==='appearance'){out[k]=validateAppearance(v)}
 else if(k==='desktopType'){out[k]=validateDesktopType(v)}
 else if(k==='stripeCopy'){out[k]=validateStripeCopy(v)}
 else if(k==='heroElements'){out[k]=validateHeroElements(v)}
 else if(k==='heroSync'){if(typeof v!=='boolean')throw Error('Invalid hero sync');out[k]=v}
 else if(k==='heroDesign'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid hero design');const outDesign={};for(const [device,entry] of Object.entries(v)){if(!['desktop','laptop','tablet','phone'].includes(device)||!entry||typeof entry!=='object'||Array.isArray(entry))throw Error('Invalid device');const row={};for(const [key,value] of Object.entries(entry)){const limits={photoScale:[50,200],photoX:[-50,50],photoY:[-50,50],textScale:[50,180],textX:[-50,50],textY:[-50,50],overlap:[0,70]};if(Object.hasOwn(limits,key)){if(!Number.isInteger(value)||value<limits[key][0]||value>limits[key][1])throw Error('Invalid hero range');row[key]=value}else if(key==='layer'){if(!['front','behind'].includes(value))throw Error('Invalid layer');row[key]=value}else if(key==='font'){if(!fonts.heading.includes(value))throw Error('Invalid font');row[key]=value}else if(key==='color'){if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('Invalid color');row[key]=value}else throw Error('Invalid hero field')}outDesign[device]=row}out[k]=outDesign}
 else if(k==='heroCopy'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid hero copy');const copy={};for(const [key,value] of Object.entries(v)){if(!['title','accent','kicker','signature','titleEs','accentEs','kickerEs','signatureEs'].includes(key)||typeof value!=='string'||value.length>120||/[\u0000-\u001f]/.test(value))throw Error('Invalid hero text');copy[key]=value}out[k]=copy}
 else if(k==='showcaseCovers'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid covers');const covers={};for(const [slot,entry] of Object.entries(v)){if(!['beauty','tech','lifestyle'].includes(slot)||!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(x=>!['id','x','y'].includes(x))||typeof entry.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)||!Number.isInteger(entry.x)||entry.x<0||entry.x>100||!Number.isInteger(entry.y)||entry.y<0||entry.y>100)throw Error('Invalid cover');covers[slot]={id:entry.id,x:entry.x,y:entry.y}}out[k]=covers}
 else if(k==='mediaPresentation'){out[k]=validateMediaPresentation(v)}
 else if(Object.hasOwn(galleryOptions,k)){if(!galleryOptions[k].includes(v))throw Error('Invalid gallery option');out[k]=v}
 else if(Object.hasOwn(colors,k)){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Invalid color');out[k]=v}
 else if(k==='headingFont'||k==='bodyFont'){if(!fonts[k==='headingFont'?'heading':'body'].includes(v))throw Error('Invalid font');out[k]=v}
 else if(Object.hasOwn(ranges,k)){const [min,max]=ranges[k];if(!Number.isInteger(v)||v<min||v>max)throw Error('Invalid range');out[k]=v}
 else if(k==='hiddenSections'){if(!Array.isArray(v)||v.some(x=>!sections.includes(x)))throw Error('Invalid section');out[k]=[...new Set(v)]}
 else if(k==='showRates'||k==='showStats'){if(typeof v!=='boolean')throw Error('Invalid visibility');out[k]=v}
 else throw Error('Unknown setting');
 }return out;
}

// Shared composition is the default; old per-device values remain recoverable.
export function resolveHeroDesign(settings,device){const designs=settings.heroDesign||{};if(settings.heroSync===false)return designs[device]||(device==='laptop'?designs.desktop:undefined)||{};return {font:designs.phone?.font||'original',layer:designs.phone?.layer||'front',...designs.desktop};}

// Seasonal collection labels reuse existing bilingual campaign metadata.
export const seasonalCollections=Object.freeze([
 ['Christmas Collection','Colección de Navidad'],['Valentine’s Collection','Colección de San Valentín'],['New Year Collection','Colección de Año Nuevo'],['Spring Collection','Colección de Primavera'],['Summer Collection','Colección de Verano'],['Fall Collection','Colección de Otoño'],['Halloween Collection','Colección de Halloween'],['Mother’s Day Collection','Colección del Día de las Madres'],['Holiday Gift Guide','Guía de regalos']
].map(([en,es])=>Object.freeze({en,es}))); 
