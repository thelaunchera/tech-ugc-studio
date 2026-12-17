import { router, json, error, requireAuth, db } from '@appdeploy/sdk';
import type { RouterRoutes } from '@appdeploy/sdk';

type Profile = {
  name: string; headline: string; about: string; services: string; contact: string;
  email: string; instagram: string; tiktok: string; youtube: string; linkedin: string;
  cta: string; formats: string; rates: string; terms: string; stats: string; statsPeriod: string;
  showAbout: boolean; showServices: boolean; showWork: boolean; showContact: boolean;
  showSocial: boolean; showInquiry: boolean; showMediaKit: boolean; showRates: boolean; showStats: boolean;
  eyebrow:string;aboutHeading:string;servicesHeading:string;workHeading:string;mediaKitHeading:string;formatsHeading:string;ratesHeading:string;statsHeading:string;termsHeading:string;socialHeading:string;inquiryHeading:string;inquiryIntro:string;
  titleFont:string;bodyFont:string;headingSize:string;bodySize:string; backgroundColor:string;textColor:string;accentColor:string;cardColor:string;
};
type Config = { owner: string; data: Profile; revision: number; slug?: string };
type PublicEntry = { owner: string; data: Profile; works: Array<Record<string,string>>; version: number; updatedAt: number };
const defaults: Profile = {
  name: '', headline: 'Making tech feel human.',
  about: 'Screen-led product demos, practical tutorials and creative technology storytelling.',
  services: 'App demos\nUGC videos\nCreative workflows',
  contact: '', email: '', instagram: '', tiktok: '', youtube: '', linkedin: '',
  cta: 'Let’s work together', formats: 'Short-form UGC videos\nScreen-recorded app demos\nVoiceover tutorials',
  rates: 'UGC video (15–30s): from $125\nApp demo (30–60s): from $175\n3-video package: from $350',
  terms: 'Usage rights, exclusivity and additional revisions quoted separately.',
  stats: '', statsPeriod: '',
  showAbout: true, showServices: true, showWork: true, showContact: true,
  showSocial: true, showInquiry: true, showMediaKit: false, showRates: false, showStats: false,
  eyebrow:"CREATIVE TECHNOLOGY · UGC",aboutHeading:"About",servicesHeading:"Services",workHeading:"Selected work",mediaKitHeading:"Media Kit",formatsHeading:"Formats",ratesHeading:"Rates",statsHeading:"Audience & performance",termsHeading:"Terms",socialHeading:"Find me online",inquiryHeading:"Collaboration inquiries",inquiryIntro:"Share your project using the inquiry form below.",
  titleFont:'Georgia',bodyFont:'System',headingSize:'56',bodySize:'16',backgroundColor:'#FAF8F3',textColor:'#191919',accentColor:'#315887',cardColor:'#FFFFFF',
};
const table = (userId: string) => 'ugc_portfolio_' + userId.replace(/[^a-zA-Z0-9]/g, '');
const clean = (value: unknown): value is Record<string,unknown> => !!value&&typeof value==='object'&&!Array.isArray(value);
const acceptProfile=(value:unknown): Profile|null=>{
  if(!clean(value))return null;
  const normalized: Record<string,string|boolean>={};
  for(const [field,fallback] of Object.entries(defaults)){
    const input=value[field]===undefined?fallback:value[field];
    if(typeof input!==typeof fallback)return null;
    normalized[field]=input as string|boolean;
  }
  const allowedFonts=['System','Georgia','Arial','Trebuchet','Verdana','Serif'];
  if(!allowedFonts.includes(String(normalized.titleFont))||!allowedFonts.includes(String(normalized.bodyFont)))return null;
  if(!/^(?:2[4-9]|[3-7][0-9]|80)$/.test(String(normalized.headingSize)))return null;
  if(!/^(?:1[4-9]|2[0-2])$/.test(String(normalized.bodySize)))return null;
  for(const key of ["eyebrow","aboutHeading","servicesHeading","workHeading","mediaKitHeading","formatsHeading","ratesHeading","statsHeading","termsHeading","socialHeading","inquiryHeading","inquiryIntro"])if(String(normalized[key]).length>300)return null;
  for(const k of ['backgroundColor','textColor','accentColor','cardColor'])if(!/^#[0-9a-fA-F]{6}$/.test(String(normalized[k])))return null;
  return normalized as Profile;
};
const validExternalVideo=(value:string):boolean=>{
 try{
   const url=new URL(value.trim());
   if(url.protocol!=='https:'||url.username||url.password||url.hash)return false;
   const host=url.hostname.toLowerCase(),path=url.pathname;
   if(host==='youtu.be'||host==='www.youtu.be')return /^\/[A-Za-z0-9_-]{11}\/?$/.test(path);
   if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)){
     const id=path==='/watch'?url.searchParams.get('v'):path.match(/^\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
     return !!id&&/^[A-Za-z0-9_-]{11}$/.test(id);
   }
   if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host))
     return /^\/(?:video\/)?[0-9]{6,12}\/?$/.test(path);
   if(host==='drive.google.com')
     return /^\/file\/d\/[A-Za-z0-9_-]{10,}\/(?:view|preview)?\/?$/.test(path);
 }catch{}
 return false;
};
const safeUrl=(value:string)=>{try{const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash
    ?url.href:'';}catch{return ''}};
function visibleProfile(profile:Profile):Profile{
 const p={...profile};
 if(!p.showAbout)p.about='';
 if(!p.showServices)p.services='';
 if(!p.showContact){p.contact='';p.email='';p.cta='';}
 if(!p.showSocial){p.instagram='';p.tiktok='';p.youtube='';p.linkedin='';}
 if(!p.showMediaKit){p.formats='';p.rates='';p.terms='';p.stats='';p.statsPeriod='';}
 else{
  p.rates='';p.showRates=false;
  if(!p.showStats){p.stats='';p.statsPeriod='';}
 }
 return p;
}
async function load(owner:string){
  const [config]=await db.get<Config>(table(owner),['config'],{consistent:true});
  if(config&&config.owner!==owner)throw Error('Invalid owner');
  return config;
}
export const portfolioRoutes:RouterRoutes={
 'GET /api/portfolio/config':[
   requireAuth(),
   async({user})=>{const config=await load(user!.userId);
     return json({profile:config?.data||defaults,revision:config?.revision||0,slug:config?.slug||null})}
 ],
 'PUT /api/portfolio/config':[
   requireAuth(),
   async({user,body})=>{
     const b=body as {profile?:unknown;revision?:unknown};
     const profile=acceptProfile(b?.profile);
     if(!profile||!Number.isSafeInteger(b?.revision)||Number(b.revision)<0)return error('Invalid portfolio',400);
     const old=await load(user!.userId);
     if((old?.revision||0)!==b.revision)return error('Revision conflict',409);
     const record:Config={owner:user!.userId,data:profile,revision:(b.revision as number)+1};
     if(old?.slug)record.slug=old.slug;
     if(old){const [ok]=await db.tx.update(table(user!.userId),
         [{id:'config',record,if:{revision:old.revision}}]);
       if(!ok)return error('Revision conflict',409);}
     else{const [id]=await db.tx.add(table(user!.userId),[{id:'config',...record}]);
       if(!id)return error('Revision conflict',409)}
     return json({revision:record.revision,slug:record.slug||null});
   }
 ],
 'POST /api/portfolio/publish':[
   requireAuth(),
   async({user})=>{
     const owner=user!.userId;const cfg=await load(owner);
     if(!cfg||!cfg.data.name.trim()||!cfg.data.headline.trim())return error('Complete name and headline first',400);
     if(cfg.data.showStats&&cfg.data.stats.trim()&&!cfg.data.statsPeriod.trim())return error('Stats period missing',400);
     const publicProfile=visibleProfile(cfg.data);
     for(const field of ['instagram','tiktok','youtube','linkedin'] as const)
       if(publicProfile[field]&&!safeUrl(publicProfile[field]))return error('Invalid social URL',400);
     const works:Record<string,string>[]=[];
     let nextToken:string|undefined;
     do{
       const page=await db.list<{owner:string;module:string;values:Record<string,string>}>(
         'ugc_'+owner.replace(/[^a-zA-Z0-9]/g,''),{limit:100,nextToken});
       for(const row of page.items){
         if(row.owner!==owner||row.module!=='Portfolio'||row.values.Aprobado!=='Sí')continue;
         if(!row.values.Título?.trim())return error('Approved work needs title',400);
         if(row.values.Imagen&&!safeUrl(row.values.Imagen))return error('Approved photo URL must be public HTTPS',400);
         if(row.values.Video&&!safeUrl(row.values.Video))return error('Approved video URL must be public HTTPS',400);
         if(row.values['Video externo']&&!validExternalVideo(row.values['Video externo']))return error('Approved external video must be a supported YouTube, Vimeo or Google Drive sharing link',400);
         const mediaId=row.values.MediaId||'',videoId=row.values.VideoId||'';
         for(const [mediaKey,mimePrefix] of [[mediaId,'image/'],[videoId,'video/']]){
           if(!mediaKey)continue;
           if(!/^[0-9a-f]{64}$/.test(mediaKey))return error('Invalid media reference',400);
           const [media]=await db.get<{owner:string;type:string}>('ugc_media_'+owner.replace(/[^a-zA-Z0-9]/g,''),[mediaKey],{consistent:true});
           if(!media||media.owner!==owner||!media.type.startsWith(mimePrefix))return error('An approved item references missing private media',400);
         }
         works.push({Título:row.values.Título,Descripción:row.values.Descripción||'',
           Imagen:row.values.Imagen||'',Video:row.values.Video||'','Video externo':row.values['Video externo']||'',Tipo:row.values.Tipo||'',
           MediaId:mediaId,VideoId:videoId,Orden:row.values.Orden||'',Aprobado:'Sí'});
       }
       nextToken=page.nextToken;
     }while(nextToken);
     works.sort((a,b)=>(Number(a.Orden)||0)-(Number(b.Orden)||0));
     let slug=cfg.slug||crypto.randomUUID();
     const [old]=await db.get<PublicEntry>('ugc_public_portfolios',[slug],{consistent:true});
     if(old&&old.owner!==owner)return error('Slug unavailable',409);
     const version=(old?.version||0)+1;
     const published:PublicEntry={owner,data:publicProfile,works,version,updatedAt:Date.now()};
     if(JSON.stringify(published).length>220000)return error('This release is too large; publish fewer approved media records per version',413);
     if(!cfg.slug){
       const [ok]=await db.tx.update(table(owner),[{id:'config',
         record:{slug},if:{revision:cfg.revision} }],{patch:true});
       if(!ok)return error('Portfolio changed. Try again.',409);
     }
     if(old){
       const [ok]=await db.tx.update('ugc_public_portfolios',
         [{id:slug,record:published,if:{version:old.version}}]);
       if(!ok)return error('Concurrent publication',409);
       await db.tx.add('ugc_public_portfolio_history',[{id:slug+'-'+old.version,owner,data:old.data,works:old.works,version:old.version,updatedAt:old.updatedAt}]);
     }else{
       const [id]=await db.tx.add('ugc_public_portfolios',[{id:slug,...published}]);
       if(!id)return error('Publication conflict',409);
     }
     return json({slug,version});
   }
 ],
 'GET /api/public-portfolio/:slug':[
   async({params})=>{
     if(!/^[0-9a-f-]{36}$/i.test(params.slug))return error('Not found',404);
     const [published]=await db.get<PublicEntry>('ugc_public_portfolios',[params.slug]);
     if(!published||(published as PublicEntry & {status?:string}).status==='withdrawn')return error('Not found',404);
     const {owner,...safe}=published;
     return json({...safe,data:visibleProfile(published.data),works:published.data.showWork?published.works:[]});
   }
 ],
};
