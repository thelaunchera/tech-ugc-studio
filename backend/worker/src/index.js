import {handleLocalRecovery} from './local-recovery.js';
import {publishInquiryTemplate} from './live-email-templates.js';
import {canvaCallback,ownerCanva} from './canva.js';
import {imageId,storeEmailImage,readEmailImage,sharePreviewImages,readImageJson} from './email-images.js';
import {validateTemplate} from '../../../email-studio.js';
import {sendPreviewEmail,buildPreviewEmail} from './email-preview.js';
import {validateInquiry,inquiryDigest,sendInquiryAcknowledgment} from './inquiries.js';
import {summarizeWorkspace,automationTokenMatches} from './automation.js';
import {validateCreatorSettings} from '../../../creator-settings-schema.js';
import { neon } from '@neondatabase/serverless';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { validateMedia, beginDriveUpload, verifyDriveUpload, readDriveMedia, checkDriveReadiness, discoverExternalMedia, diagnoseDrivePhoto } from './drive.js';

const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status, headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}
});
const required = (env,keys) => keys.every(k=>typeof env[k]==='string' && env[k].length>0);
const sessionConfigured = env => required(env,['AUTH_ISSUER','OWNER_SUBJECT','DATABASE_URL','STUDIO_ORIGIN']);
const jwtConfigured = env => sessionConfigured(env) && required(env,['AUTH_AUDIENCE','AUTH_JWKS_URL']);
const configured = env => env.ENABLE_SESSIONS==='true'?sessionConfigured(env):jwtConfigured(env);
const jwksCache = new Map();
async function identity(request, env) {
  if(!jwtConfigured(env))return null;
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ') || auth.length>16384) return null;
  try {
    const url = new URL(env.AUTH_JWKS_URL);
    if(url.protocol!=='https:') return null;
    if(!jwksCache.has(url.href)) jwksCache.set(url.href,createRemoteJWKSet(url));
    const {payload} = await jwtVerify(auth.slice(7),jwksCache.get(url.href),{
      issuer:env.AUTH_ISSUER,audience:env.AUTH_AUDIENCE,algorithms:['RS256','ES256','EdDSA'],requiredClaims:['sub','exp','iat']
    });
    return payload.sub===env.OWNER_SUBJECT ? payload.sub : null;
  } catch { return null; }
}
const sessionCookie='__Host-ugc_session';
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const hashSession=async token=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
function cookieToken(request){
 const matches=(request.headers.get('Cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(sessionCookie+'='));
 if(matches.length!==1)return null;
 const token=matches[0].slice(sessionCookie.length+1);
 return /^[0-9a-f]{64}$/.test(token)?token:null;
}
const cookie=(token,age)=>sessionCookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
async function sessionIdentity(sql,token,env){
 if(!token)return null;
 const rows=await sql`SELECT * FROM ugc.read_session(${await hashSession(token)})`;
 return rows[0]?.auth_issuer===env.AUTH_ISSUER&&rows[0]?.auth_subject===env.OWNER_SUBJECT?rows[0].auth_subject:null;
}
// Only call the configured, trusted Neon Auth service, never a URL supplied by the browser.
async function ownerOtp(env,path,body,request){
 const base=new URL(env.AUTH_ISSUER);
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||!base.hostname.endsWith('.neon.tech')||!base.pathname.endsWith('/auth'))throw Error('Invalid auth configuration');
 const url=base.href.replace(/\/$/,'')+path;
 return request(url,{method:'POST',headers:{'Content-Type':'application/json',Origin:env.STUDIO_ORIGIN},body:JSON.stringify(body),redirect:'manual'}); // Any non-2xx is rejected by both OTP routes; never follow a redirect.
}
const WORKSPACE_WIRE_LIMIT = 1000000;
async function boundedJson(request, limit=205000) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||'')) throw Error('invalid');
  const reader=request.body?.getReader();
  if(!reader) throw Error('invalid');
  const chunks=[]; let size=0;
  try {
    while(true){const {value,done}=await reader.read(); if(done)break; size+=value.byteLength;
      if(size>limit){await reader.cancel();throw Error('large');} chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  } finally {reader.releaseLock();}
}
// Gmail credentials are dedicated Worker secrets; never return tokens or log message content.
const gmailConfigured=env=>env.ENABLE_GMAIL_DRAFTS==='true'&&required(env,['UGC_GMAIL_CLIENT_ID','UGC_GMAIL_CLIENT_SECRET','UGC_GMAIL_REFRESH_TOKEN','UGC_GMAIL_ACCOUNT']);
const emailValid=v=>typeof v==='string'&&v.length<=254&&/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(v);
const b64text=value=>btoa(Array.from(new TextEncoder().encode(value),b=>String.fromCharCode(b)).join(''));
async function gmailAccess(env,request){
 const tokenResponse=await request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.UGC_GMAIL_CLIENT_ID,client_secret:env.UGC_GMAIL_CLIENT_SECRET,refresh_token:env.UGC_GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'}),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!tokenResponse.ok)throw Error('authorization');
 const token=await tokenResponse.json();if(typeof token.access_token!=='string'||!token.access_token)throw Error('authorization');
 const headers={Authorization:'Bearer '+token.access_token};
 const response=await request('https://gmail.googleapis.com/gmail/v1/users/me/profile',{headers,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('authorization');const profile=await response.json();
 if(!emailValid(profile.emailAddress)||profile.emailAddress.toLowerCase()!==env.UGC_GMAIL_ACCOUNT.trim().toLowerCase())throw Error('account_mismatch');
 return {headers,email:profile.emailAddress};
}

const nativeLimit=16777216;
async function nativeUpload(request){
 const mime=(request.headers.get('Content-Type')||'').split(';')[0];
 const name=decodeURIComponent(request.headers.get('X-Media-Name')||'');
 validateMedia({name,mime,size:1});
 const reader=request.body?.getReader();if(!reader)throw Error('empty');
 let size=0;const chunks=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>nativeLimit){await reader.cancel();throw Error('large')}chunks.push(value)}}finally{reader.releaseLock()}
 if(!size)throw Error('empty');
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 const ascii=(a,b)=>String.fromCharCode(...bytes.slice(a,b));
 const valid=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==='image/png'?bytes[0]===137&&ascii(1,4)==='PNG':mime==='image/webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':mime==='image/gif'?ascii(0,6)==='GIF87a'||ascii(0,6)==='GIF89a':mime==='video/webm'?bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163:ascii(4,8)==='ftyp';
 if(!valid)throw Error('type');
 return {name,mime,base64:encodeNativePayload(bytes)};
}
// Avoid building a multi-megabyte JS string on runtimes with native encoding.
export function encodeNativePayload(bytes){
 if(typeof bytes.toBase64==='function')return bytes.toBase64();
 // Every chunk except the last is divisible by 3, so no interior padding.
 const encoded=[];for(let i=0;i<bytes.length;i+=12288)encoded.push(btoa(String.fromCharCode(...bytes.subarray(i,i+12288))));
 return encoded.join('');
}
// Native decoding avoids a per-byte callback on multi-megabyte images.
export function decodeNativePayload(payload){
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(payload);
 const binary=atob(payload);const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
async function readStoredMedia(sql,env,subject,media,range,publicRead,legacy){
 if(!String(media.drive_file_id).startsWith('native-'))return legacy(env,media,range);
 const size=Number(media.size_bytes);
 if(!Number.isSafeInteger(size)||size<1)throw Error('Invalid media size');
 let start=0,end=size-1;
 if(range!==null){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});if(!m[1]){const n=Number(m[2]);if(!Number.isSafeInteger(n)||n<1)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});start=Math.max(0,size-n)}else{start=Number(m[1]);end=m[2]?Math.min(size-1,Number(m[2])):size-1}if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})}
 const rows=range===null?await sql`SELECT * FROM ugc.read_native_media(${env.AUTH_ISSUER},${subject},${media.drive_file_id},${publicRead})`:await sql`SELECT * FROM ugc.read_native_media_range(${env.AUTH_ISSUER},${subject},${media.drive_file_id},${publicRead},${start},${end-start+1})`;
 if(!rows.length)throw Error('Missing native media');
 const bytes=decodeNativePayload(rows[0].payload);
 if(bytes.length!==end-start+1)throw Error('Incomplete media');
 return new Response(bytes,{status:range===null?200:206,headers:{'Content-Type':media.mime_type,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes',...(range===null?{}:{'Content-Range':'bytes '+start+'-'+end+'/'+size})}});
}

export function createHandler({authenticate=identity,connect=env=>neon(env.DATABASE_URL),beginUpload=beginDriveUpload,verifyUpload=verifyDriveUpload,readMedia=readDriveMedia,discoverMedia=discoverExternalMedia,authRequest=(url,options)=>globalThis.fetch(url,options)}={}) {
  return async (request,env)=>{
    const path=new URL(request.url).pathname;
    const origin=request.headers.get('Origin');
    // Short-lived deployment check. Returns no account or connection data.
    if(path==='/v1/ready' && request.method==='GET' && Date.now()<1797083951000 &&
       await hashSession(request.headers.get('X-Studio-Check')||'')==='7d1e61a09d2ae9c55f002bd29527af305c9e2e609a74b2318bf803b2da6f2859'){
      try{
        if(!env.DATABASE_URL)return json({ready:false},503);
        const sql=connect(env);
        const [result]=await sql`SELECT current_user='ugc_worker' AND current_database()='neondb' AND
          NOT has_table_privilege(current_user,'ugc.owners','SELECT') AND
          NOT EXISTS(SELECT FROM ugc.read_session(repeat('0',64))) AS ready`;
        if(result?.ready===true)return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
      }catch{}
      return json({ready:false},503);
    }
    if(path==='/health' && request.method==='GET') return json({service:'tech-ugc-api',configured:configured(env)});
    if(origin && origin!==env.STUDIO_ORIGIN) return json({error:'Forbidden'},403);
    const cors=origin===env.STUDIO_ORIGIN && origin ? {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Vary':'Origin'} : {};
    if(request.method==='OPTIONS') return origin===env.STUDIO_ORIGIN && origin
      ? new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type,Range,X-Media-Name','Access-Control-Max-Age':'600'}})
      : json({error:'Forbidden'},403);
    if(path==='/v1/session/recovery'||path==='/v1/session/recovery/logout')return handleLocalRecovery(request,env);
    // Service credential is scoped to aggregates; cannot act as an owner session.
    if(path==='/v1/automation/daily-summary'){
      if(request.method!=='GET')return json({error:'Method not allowed'},405,cors);
      if(!configured(env)||!await automationTokenMatches(request,env))return json({error:'Unauthorized'},401,cors);
      try{const sql=connect(env);const rows=await sql`SELECT * FROM ugc.read_workspace(${env.AUTH_ISSUER},${env.OWNER_SUBJECT})`;if(!rows.length)return json({error:'Workspace unavailable'},503,cors);
        return json(summarizeWorkspace(rows[0].payload,Number(rows[0].revision)),200,cors);
      }catch{return json({error:'Service unavailable'},503,cors)}
    }
    // Public form only. No recipient content is reflected in the acknowledgement.
    if(path==='/v1/public-portfolio/inquiry'){
      if(request.method!=='POST')return json({error:'Method not allowed'},405,cors);
      if(origin!==env.STUDIO_ORIGIN)return json({error:'Forbidden'},403,cors);
      if(!configured(env)||typeof env.UGC_AUTOMATION_TOKEN!=='string'||env.UGC_AUTOMATION_TOKEN.length<32)return json({error:'Service unavailable'},503,cors);
      let input;try{input=validateInquiry(await boundedJson(request));}catch{}
      if(!input)return json({error:'Invalid request'},400,cors);
      try{
        const sql=connect(env),secret=env.UGC_AUTOMATION_TOKEN;
        const ip=await inquiryDigest(secret,'ip:'+String(request.headers.get('CF-Connecting-IP')||'unknown'));
        const fp=await inquiryDigest(secret,'inquiry:'+JSON.stringify([input.brand.toLowerCase(),input.email,input.details]));
        const [row]=await sql`SELECT * FROM ugc.register_portfolio_inquiry(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${input.id}::uuid,${input.brand},${input.email},${input.details},${input.lang},${ip},${fp})`;
        if(!row)return json({error:'Service unavailable'},503,cors);
        if(row.state==='limited')return json({error:'Please try again later'},429,cors);
        if(!['created','duplicate'].includes(row.state))return json({error:'Service unavailable'},503,cors);
        try{await sendInquiryAcknowledgment({sql,env,id:row.inquiry_id,request:authRequest});}catch{console.warn('UGC inquiry acknowledgment pending');}
        return json({accepted:true},202,cors);
      }catch{return json({error:'Service unavailable'},503,cors)}
    }
    const publicEmailImage=/^\/v1\/email\/image\/([0-9a-f-]{36})$/i.exec(path);
    if(publicEmailImage){if(request.method!=='GET')return json({error:'Method not allowed'},405,cors);try{if(!configured(env)||!imageId('email-image:'+publicEmailImage[1]))throw Error();return await readEmailImage(connect(env),env,env.OWNER_SUBJECT,publicEmailImage[1],true)||json({error:'Not found'},404,cors);}catch{return json({error:'Not found'},404,cors)}}
    const privateEmailImage=/^\/v1\/email\/private-image\/([0-9a-f-]{36})$/i.exec(path);
    const emailImageUpload=path==='/v1/email/image-upload';
    const inquiryList=path==='/v1/inquiries';
    const emailPreview=path==='/v1/email/preview';
    const liveEmailTemplate=path==='/v1/email/inquiry-template';
    const automationStatus=path==='/v1/automation/status';
    const publicMatch=/^\/v1\/public-portfolio\/media\/([0-9a-f-]{36})\/(?:video|photo)\.(mp4|webm|mov|jpg|png|webp)$/i.exec(path);
    const posterMatch=/^\/v1\/public-portfolio\/poster\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/i.exec(path);
    const publicList=path==='/v1/public-portfolio';const publicSettings=path==='/v1/public-portfolio/settings';const writeSettings=path==='/v1/portfolio/settings';const writeDraft=path==='/v1/portfolio/settings/draft';const preferencesRoute=path==='/v1/studio/preferences';
    const publishRoute=path==='/v1/portfolio/publish'||path==='/v1/portfolio/unpublish'||path==='/v1/portfolio/portrait'||path==='/v1/portfolio/replace-video';
    const extensions={'video/mp4':'video.mp4','video/webm':'video.webm','video/quicktime':'video.mov','image/jpeg':'photo.jpg','image/png':'photo.png','image/webp':'photo.webp'};
    const showcaseMatch=/^\/v1\/public-portfolio\/showcase\/(beauty|tech|lifestyle)\/([0-9a-f-]{36})$/i.exec(path);
    const stickerMatch=/^\/v1\/public-portfolio\/sticker\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(path);
    if(publicList||publicMatch||publicSettings||posterMatch||showcaseMatch||stickerMatch){
      if(request.method!=='GET')return json({error:'Method not allowed'},405,cors);
      if(!configured(env))return json({error:'Portfolio unavailable'},503,cors);
      try{
        const sql=connect(env);
        if(stickerMatch){const rows=await sql`SELECT * FROM ugc.read_hero_sticker(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${stickerMatch[1]}::uuid)`;if(!rows.length||!['image/png','image/webp'].includes(rows[0].mime_type))return json({error:'Not found'},404,cors);return new Response(decodeNativePayload(rows[0].payload),{headers:{...cors,'Content-Type':rows[0].mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})}
        if(showcaseMatch){const rows=await sql`SELECT * FROM ugc.read_showcase_cover(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${showcaseMatch[1]},${showcaseMatch[2]}::uuid)`;if(!rows.length||!['image/jpeg','image/png','image/webp'].includes(rows[0].mime_type))return json({error:'Not found'},404,cors);return new Response(decodeNativePayload(rows[0].payload),{headers:{...cors,'Content-Type':rows[0].mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})}
        if(posterMatch){
          const valid=id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
          if(!valid(posterMatch[1])||!valid(posterMatch[2]))return json({error:'Not found'},404,cors);
          const rows=await sql`SELECT * FROM ugc.read_portfolio_poster(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${posterMatch[1]}::uuid,${posterMatch[2]}::uuid)`;
          if(!rows.length||!['image/jpeg','image/png','image/webp'].includes(rows[0].mime_type))return json({error:'Not found'},404,cors);
          const bytes=decodeNativePayload(rows[0].payload);
          return new Response(bytes,{headers:{...cors,'Content-Type':rows[0].mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
        }
        if(publicSettings){const rows=await sql`SELECT * FROM ugc.read_creator_settings(${env.AUTH_ISSUER},${env.OWNER_SUBJECT})`;const settings=validateCreatorSettings(rows[0]?.settings||{});delete settings.kitRates;delete settings.kitRatesEs;settings.showRates=false;if(settings.showStats!==true){delete settings.kitStats;delete settings.kitStatsEs}return json({settings},200,cors)}
        if(publicList){
          const rows=await sql`SELECT * FROM ugc.list_public_portfolio(${env.AUTH_ISSUER},${env.OWNER_SUBJECT})`;
          return json({items:rows.filter(r=>extensions[r.mime_type]).map(r=>({visible:true,title:r.title,category:r.category,kind:r.kind,src:'/v1/public-portfolio/media/'+r.media_id+'/'+extensions[r.mime_type]}))},200,cors);
        }
        if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(publicMatch[1]))return json({error:'Not found'},404,cors);
        const rows=await sql`SELECT * FROM ugc.read_public_portfolio_media(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${publicMatch[1]}::uuid)`;
        if(!rows.length||!extensions[rows[0].mime_type]||path.split('/').at(-1)!==extensions[rows[0].mime_type])return json({error:'Not found'},404,cors);
        const response=await readStoredMedia(sql,env,env.OWNER_SUBJECT,rows[0],request.headers.get('Range'),true,readMedia);
        const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');headers.set('X-Content-Type-Options','nosniff');headers.set('Cross-Origin-Resource-Policy','same-origin');
        return new Response(response.body,{status:response.status,headers});
      }catch{return json({error:'Portfolio unavailable'},503,cors);}
    }
    const canvaRoute=['/v1/canva/status','/v1/canva/connect','/v1/canva/callback','/v1/canva/return','/v1/canva/import','/v1/canva/import-status','/v1/canva/design'].includes(path);
    const nativeRoute=path==='/v1/media/native';
    const syncRoute=path==='/v1/media/sync';
    const uploadRoute=['/v1/media/begin','/v1/media/complete'].includes(path);
    const mediaMatch=/^\/v1\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/content$/i.exec(path);
    const mediaStatus=path==='/v1/media/status';
    const importsRoute=path==='/v1/imports';const gmailRoute=['/v1/gmail/status','/v1/gmail/draft','/v1/gmail/messages'].includes(path);
    const libraryRoute=importsRoute||mediaStatus||path==='/v1/media'||!!mediaMatch;
    const otpRoute=['/v1/session/code/send','/v1/session/code/verify'].includes(path);
    const sessionRoute=otpRoute||['/v1/session/login','/v1/session','/v1/session/logout'].includes(path);
    if(path!=='/v1/workspace' && !nativeRoute && !uploadRoute && !syncRoute && !libraryRoute && !sessionRoute && !gmailRoute && !publishRoute && !writeSettings && !writeDraft && !preferencesRoute && !automationStatus && !inquiryList && !emailPreview && !privateEmailImage && !emailImageUpload && !liveEmailTemplate && !canvaRoute) return json({error:'Not found'},404,cors);
    if(!(liveEmailTemplate?['GET','POST']:canvaRoute?(['/v1/canva/connect','/v1/canva/import'].includes(path)?['POST']:['GET']):(emailPreview||emailImageUpload)?['POST']:privateEmailImage?['GET']:(automationStatus||inquiryList)?['GET']:sessionRoute?(path==='/v1/session'?['GET']:['POST']):gmailRoute?(path==='/v1/gmail/draft'?['POST']:['GET']):(writeSettings||writeDraft||preferencesRoute)?['GET','POST']:(nativeRoute||uploadRoute||publishRoute||syncRoute)?['POST']:libraryRoute?['GET']:['GET','PUT']).includes(request.method)) return json({error:'Method not allowed'},405,cors);
    if(!configured(env)) return json({error:'Service unavailable'},503,cors);
    // Browser mutations require the exact trusted Origin, including cookie-authenticated writes.
    if(request.method!=='GET'&&origin!==env.STUDIO_ORIGIN)return json({error:'Forbidden'},403,cors);
    try {
      const sql=connect(env);
      const token=cookieToken(request);
      if(path==='/v1/canva/callback')return canvaCallback({request,env,sql,fetcher:authRequest});
      if(path==='/v1/canva/return')return new Response(null,{status:303,headers:{Location:env.STUDIO_ORIGIN+'/','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
      if(sessionRoute){
        if(env.ENABLE_SESSIONS!=='true')return json({error:'Session unavailable'},503,cors);
        if(otpRoute){
          if(env.ENABLE_OTP_LOGIN!=='true')return json({error:'Session unavailable'},503,cors);
          let input;try{input=await boundedJson(request);}catch{return json({error:'Invalid request'},400,cors);}
          const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
          const send=path==='/v1/session/code/send';
          const otp=typeof input?.otp==='string'?input.otp:'';
          if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||(!send&&!/^\d{6}$/.test(otp)))return json({error:'Invalid request'},400,cors);
          const accepted=()=>json({accepted:true},202,cors);
          const [owner]=await sql`SELECT * FROM ugc.reserve_login(${await hashSession(email)},${send})`;
          if(!owner||owner.issuer!==env.AUTH_ISSUER||owner.subject!==env.OWNER_SUBJECT)
            return send?accepted():json({error:'Invalid or expired code'},401,cors);
          if(send){
            // A uniform response does not disclose which address is authorized.
            const record=async(state,http=null)=>{
              try{await sql`SELECT ugc.record_otp_delivery(${owner.issuer},${owner.subject},${state},${http}::integer)`;}catch{console.warn('UGC OTP diagnostic unavailable');}
            };
            await record('requested');
            let delivery;
            try{delivery=await ownerOtp(env,'/email-otp/send-verification-otp',{email,type:'sign-in'},authRequest);}
            catch(err){await record(err?.message==='Invalid auth configuration'?'config_error':'network_error');return json({error:'Service unavailable'},503,cors);}
            if(!delivery.ok){await record('http_error',delivery.status);return json({error:'Service unavailable'},503,cors);}
            let result;
            try{result=await delivery.json();}catch{await record('invalid_response',delivery.status);return json({error:'Service unavailable'},503,cors);}
            if(result?.success!==true){await record('invalid_response',delivery.status);return json({error:'Service unavailable'},503,cors);}
            await record('accepted',delivery.status);
            return accepted();
          }
          const response=await ownerOtp(env,'/sign-in/email-otp',{email,otp},authRequest);
          if(!response.ok)return json({error:'Invalid or expired code'},401,cors);
          const result=await response.json();
          if(result?.user?.id!==owner.subject||result.user.email?.toLowerCase()!==email||result.user.emailVerified!==true||typeof result.token!=='string'||!result.token)
            return json({error:'Invalid or expired code'},401,cors);
          const fresh=hex(crypto.getRandomValues(new Uint8Array(32)));
          const rows=await sql`SELECT * FROM ugc.create_session(${owner.issuer},${owner.subject},${await hashSession(fresh)})`;
          if(!rows.length)return json({error:'Forbidden'},403,cors);
          if(token)await sql`SELECT ugc.revoke_session(${await hashSession(token)})`;
          return json({authenticated:true},200,{...cors,'Set-Cookie':cookie(fresh,2592000)});
        }
        if(path==='/v1/session/login'){
          if(!jwtConfigured(env))return json({error:'Session unavailable'},503,cors);
          const subject=await authenticate(request,env);
          if(!subject)return json({error:'Unauthorized'},401,cors);


          const fresh=hex(crypto.getRandomValues(new Uint8Array(32)));
          const rows=await sql`SELECT * FROM ugc.create_session(${env.AUTH_ISSUER},${subject},${await hashSession(fresh)})`;
          if(!rows.length)return json({error:'Forbidden'},403,cors);
          if(token)await sql`SELECT ugc.revoke_session(${await hashSession(token)})`;
          return json({authenticated:true},200,{...cors,'Set-Cookie':cookie(fresh,2592000)});
        }
        if(path==='/v1/session/logout'){
          if(token)await sql`SELECT ugc.revoke_session(${await hashSession(token)})`;
          return json({authenticated:false},200,{...cors,'Set-Cookie':cookie('',0)});
        }
        const subject=await sessionIdentity(sql,token,env);
        return json({authenticated:!!subject,otpAvailable:env.ENABLE_OTP_LOGIN==='true'},subject?200:401,cors);
      }
      const subject=env.ENABLE_SESSIONS==='true'?await sessionIdentity(sql,token,env):await authenticate(request,env);
      if(!subject)return json({error:'Unauthorized'},401,cors);
      if(privateEmailImage){if(!imageId('email-image:'+privateEmailImage[1]))return json({error:'Not found'},404,cors);return await readEmailImage(sql,env,subject,privateEmailImage[1],false)||json({error:'Not found'},404,cors);}
      if(emailImageUpload){try{const body=await readImageJson(request);const ref=await storeEmailImage(sql,env,subject,body?.image);return json({ref},201,cors)}catch{return json({error:'Image invalid or storage limit reached'},400,cors)}}
      if(canvaRoute)return ownerCanva({path,request,env,sql,subject,session:token,fetcher:authRequest,readJson:boundedJson,cors});
      if(liveEmailTemplate){
        if(request.method==='GET'){const rows=await sql`SELECT * FROM ugc.read_inquiry_template_status(${env.AUTH_ISSUER},${subject})`;return json({versions:rows},200,cors);}
        try{
          const body=await boundedJson(request);
          if(body?.action==='reset'&&['en','es'].includes(body.lang)){const [row]=await sql`SELECT ugc.reset_inquiry_template(${env.AUTH_ISSUER},${subject},${body.lang}) AS reset`;return json({state:row?.reset?'default':'failed'},row?.reset?200:400,cors);}
          if(body?.action!=='activate')throw Error();
          const version=await publishInquiryTemplate(sql,env,subject,body.template);
          return json({state:'active',version},201,cors);
        }catch{return json({error:'Invalid template or activation unavailable'},400,cors);}
      }
      if(emailPreview){
        let body;try{body=await boundedJson(request);if(!body||typeof body!=='object'||Array.isArray(body)||!body.template||Object.keys(body).some(k=>!['template','requestId'].includes(k)))throw Error();}catch{return json({error:'Invalid preview'},400,cors);}
        try{if(!validateTemplate(body.template)||!imageId('email-image:'+body.requestId))throw Error();if(!env.UGC_RESEND_API_KEY)return json({error:'Preview unavailable'},503,cors);const urls=await sharePreviewImages(sql,env,subject,body.template);const result=await sendPreviewEmail({template:body.template,id:body.requestId,env,urls,request:authRequest});return json(result,result.state==='accepted'?202:result.state==='limited'?429:503,cors);}catch{return json({error:'Preview unavailable or invalid'},400,cors);}
      }
      if(inquiryList){const offset=Number(new URL(request.url).searchParams.get('offset')||'0');if(!Number.isSafeInteger(offset)||offset<0||offset>10000)return json({error:'Invalid request'},400,cors);const rows=await sql`SELECT * FROM ugc.list_portfolio_inquiries(${env.AUTH_ISSUER},${subject},${offset})`;return json({items:rows,next:rows.length===50?offset+50:null,acknowledgmentConfigured:!!env.UGC_RESEND_API_KEY},200,cors);}
      if(automationStatus){const rows=await sql`SELECT * FROM ugc.read_workspace(${env.AUTH_ISSUER},${subject})`;return json({summary:summarizeWorkspace(rows[0]?.payload,Number(rows[0]?.revision)),serviceCredentialConfigured:typeof env.UGC_AUTOMATION_TOKEN==='string'&&env.UGC_AUTOMATION_TOKEN.length>=32},200,cors)}
      if(nativeRoute){let input;try{input=await nativeUpload(request)}catch{return json({error:'Invalid file or maximum 16 MiB exceeded'},400,cors)}const rows=await sql`SELECT * FROM ugc.save_native_media(${env.AUTH_ISSUER},${subject},${input.name},${input.mime},${input.base64})`;return rows.length?json({mediaId:rows[0].media_id,filename:rows[0].filename,mimeType:rows[0].mime_type,sizeBytes:Number(rows[0].size_bytes)},201,cors):json({error:'Storage limit reached'},413,cors)}
      if(preferencesRoute){
        if(request.method==='GET'){const [row]=await sql`SELECT ugc.read_studio_preferences(${env.AUTH_ISSUER},${subject}) AS preferences`;return json({preferences:row?.preferences||{}},200,cors)}
        let input;const choices={'ugc-theme':['light','dark'],'ugc-motion-mode':['system','subtle','off'],'ugc-workspace-density':['comfortable','compact'],'ugc-button-style':['soft','pill','square'],'ugc-dashboard-hero':['glow','solid','editorial','aurora','grid','spotlight']};
        const valid=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([k,v])=>typeof v==='string'&&(Object.hasOwn(choices,k)?choices[k].includes(v):k==='ugc-display-name'?v.length<=100:k==='ugc-start-module'?v.length>0&&v.length<=80:k==='ugc-nav-favorites'?(()=>{try{const a=JSON.parse(v);return Array.isArray(a)&&a.length<=6&&a.every(x=>typeof x==='string'&&x.length>0&&x.length<=80)&&new Set(a).size===a.length}catch{return false}})():false));
        try{input=await boundedJson(request);if(!input||!valid(input.seed)||!valid(input.patch)||Object.keys(input).some(k=>!['seed','patch'].includes(k)))throw Error()}catch{return json({error:'Invalid preferences'},400,cors)}
        const [row]=await sql`SELECT ugc.patch_studio_preferences(${env.AUTH_ISSUER},${subject},${JSON.stringify(input.seed)}::jsonb,${JSON.stringify(input.patch)}::jsonb) AS preferences`;return row?.preferences?json({preferences:row.preferences},200,cors):json({error:'Owner unavailable'},403,cors)
      }
      if(writeDraft){if(request.method==='GET'){const rows=await sql`SELECT * FROM ugc.read_creator_draft(${env.AUTH_ISSUER},${subject})`;return json(rows.length?{draft:rows[0].draft,base:rows[0].base,revision:Number(rows[0].revision)}:{draft:null,base:null,revision:0},200,cors)}let body;try{body=await boundedJson(request);if(!body||!Number.isSafeInteger(body.revision)||body.revision<0||!body.draft||!body.base)throw Error();const draft=validateCreatorSettings(body.draft),base=validateCreatorSettings(body.base);const rows=await sql`SELECT * FROM ugc.save_creator_draft(${env.AUTH_ISSUER},${subject},${JSON.stringify(draft)}::jsonb,${JSON.stringify(base)}::jsonb,${body.revision}::bigint)`;if(!rows.length)return json({error:'Owner unavailable'},403,cors);return json({saved:rows[0].saved,revision:Number(rows[0].revision)},rows[0].saved?200:409,cors)}catch{return json({error:'Invalid draft'},400,cors)}}
      if(writeSettings){if(request.method==='GET'){const rows=await sql`SELECT * FROM ugc.read_creator_settings(${env.AUTH_ISSUER},${subject})`;return json({settings:validateCreatorSettings(rows[0]?.settings||{})},200,cors)}let settings;try{const input=await boundedJson(request);if(input?.approved!==true)throw Error();settings=validateCreatorSettings(input.settings)}catch{return json({error:'Explicit approval and valid settings required'},400,cors)}for(const mediaId of new Set((settings.heroElements||[]).filter(e=>e.type==='sticker').map(e=>e.mediaId))){const eligible=await sql`SELECT * FROM ugc.check_hero_sticker(${env.AUTH_ISSUER},${subject},${mediaId}::uuid)`;if(!eligible.length)return json({error:'Sticker not eligible'},409,cors)}for(const entry of Object.values(settings.showcaseCovers||{})){const eligible=await sql`SELECT * FROM ugc.check_showcase_cover(${env.AUTH_ISSUER},${subject},${entry.id}::uuid)`;if(!eligible.length)return json({error:'Cover not eligible'},409,cors)}for(const [videoId,entry] of Object.entries(settings.mediaPresentation||{})){if(!entry.posterId)continue;const eligible=await sql`SELECT * FROM ugc.check_portfolio_poster(${env.AUTH_ISSUER},${subject},${videoId}::uuid,${entry.posterId}::uuid)`;if(!eligible.length){const current=await sql`SELECT * FROM ugc.read_creator_settings(${env.AUTH_ISSUER},${subject})`;if(current[0]?.settings?.mediaPresentation?.[videoId]?.posterId!==entry.posterId)return json({error:'Poster not eligible'},409,cors);delete entry.posterId}}const rows=await sql`SELECT * FROM ugc.save_creator_settings(${env.AUTH_ISSUER},${subject},${JSON.stringify(settings)}::jsonb)`;return rows.length?json({published:true,settings:validateCreatorSettings(rows[0].settings)},200,cors):json({error:'Not saved'},409,cors)}
      if(publishRoute){
        let input;try{input=await boundedJson(request)}catch{return json({error:'Invalid request'},400,cors)}
        if(!input||typeof input.mediaId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.mediaId))return json({error:'Invalid media'},400,cors);
        if(path.endsWith('/replace-video')){
          if(input.approved!==true||typeof input.previousMediaId!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.previousMediaId))||input.previousMediaId===input.mediaId)return json({error:'Explicit replacement approval required'},400,cors);
          const media=await sql`SELECT * FROM ugc.read_media(${env.AUTH_ISSUER},${subject},${input.mediaId}::uuid)`;
          if(!media.length||!['video/mp4','video/webm','video/quicktime'].includes(media[0].mime_type))return json({error:'Video not found'},404,cors);
          const probe=await readStoredMedia(sql,env,subject,media[0],'bytes=0-0',false,readMedia);
          await probe.body?.cancel();
          if(probe.status!==206)return json({error:'File unavailable'},409,cors);
          const rows=await sql`SELECT * FROM ugc.replace_portfolio_video(${env.AUTH_ISSUER},${subject},${input.previousMediaId}::uuid,${input.mediaId}::uuid)`;
          return rows.length?json({published:true,mediaId:rows[0].media_id},200,cors):json({error:'Replacement not eligible'},409,cors);
        }
        if(path.endsWith('/portrait')){
          
          if(!['hero','about'].includes(input.slot)||input.approved!==true)return json({error:'Explicit portrait approval required'},400,cors);
          const media=await sql`SELECT * FROM ugc.read_media(${env.AUTH_ISSUER},${subject},${input.mediaId}::uuid)`;
          if(!media.length||!['image/jpeg','image/png','image/webp'].includes(media[0].mime_type))return json({error:'Photo not found'},404,cors);
          const probe=await readStoredMedia(sql,env,subject,media[0],'bytes=0-0',false,readMedia);
          await probe.body?.cancel();
          if(probe.status!==206)return json({error:'File unavailable'},409,cors);
          const rows=await sql`SELECT * FROM ugc.set_portfolio_portrait(${env.AUTH_ISSUER},${subject},${input.slot},${input.mediaId}::uuid)`;
          return rows.length?json({published:true,slot:input.slot},200,cors):json({error:'Photo not eligible'},409,cors);
        }
        if(path.endsWith('/unpublish')){
          const rows=await sql`SELECT * FROM ugc.unpublish_portfolio_media(${env.AUTH_ISSUER},${subject},${input.mediaId}::uuid)`;
          return json({removed:rows.length>0},200,cors);
        }
        
        if(typeof input.title!=='string'||!input.title.trim()||input.title.trim().length>120||!['Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness','Beauty & Skincare','Fashion & Accessories','Lifestyle & Wellness','Tech & Digital Products','Food & Beverage','Product Photography','Meet Dailin','AI Campaigns','Cinematic Product Videos','Creative Advertising','Product Animations','Concept Photography','Visual Storytelling','Mixed Media'].includes(input.category)||!['video','photo','ai'].includes(input.kind)||(input.category==='Meet Dailin'&&input.kind!=='video')||input.approved!==true)return json({error:'Explicit approval and valid metadata required'},400,cors);
        const media=await sql`SELECT * FROM ugc.read_media(${env.AUTH_ISSUER},${subject},${input.mediaId}::uuid)`;
        if(!media.length)return json({error:'File not found'},404,cors);
        const probe=await readStoredMedia(sql,env,subject,media[0],'bytes=0-0',false,readMedia);
        await probe.body?.cancel();
        if(probe.status!==206)return json({error:'File unavailable'},409,cors);
        const rows=await sql`SELECT * FROM ugc.publish_portfolio_media(${env.AUTH_ISSUER},${subject},${input.mediaId}::uuid,${input.title.trim()},${input.category},${input.kind})`;
        return rows.length?json({published:true},200,cors):json({error:'File not eligible'},409,cors);
      }
      if(gmailRoute){
 if(!gmailConfigured(env))return path==='/v1/gmail/status'?json({state:'configuration_required'},200,cors):json({error:'Gmail unavailable'},503,cors);
 let input;if(path==='/v1/gmail/draft'){
  try{input=await boundedJson(request)}catch{return json({error:'Invalid request'},400,cors)}
  if(!emailValid(input?.to)||typeof input.subject!=='string'||!input.subject.trim()||input.subject.length>(input.studioTemplate?180:120)||/[\r\n\u0000]/.test(input.subject)||typeof input.body!=='string'||!input.body.trim()||input.body.length>20000)return json({error:'Invalid message'},400,cors);
 }
 let access;try{access=await gmailAccess(env,authRequest)}catch{return json({state:'authorization_required'},path==='/v1/gmail/status'?200:503,cors)}
 if(path==='/v1/gmail/status')return json({state:'ready',email:access.email,mode:'draft'},200,cors);
 if(path==='/v1/gmail/messages'){
  const query=new URL(request.url).searchParams;const folder=query.get('folder')||'INBOX';
  if(!['INBOX','SENT','DRAFT'].includes(folder))return json({error:'Invalid folder'},400,cors);
  try{
   const base='https://gmail.googleapis.com/gmail/v1/users/me/messages';
   const params=new URLSearchParams({labelIds:folder,maxResults:'15'});
   const page=query.get('page');if(page){if(page.length>512)return json({error:'Invalid page'},400,cors);params.set('pageToken',page)}
   const get=async url=>{const response=await authRequest(url,{headers:access.headers,redirect:'error',signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('gmail');return response.json()};
   const list=await get(base+'?'+params);const ids=(list.messages||[]).slice(0,15).filter(x=>typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x.id));
   const messages=[];for(let i=0;i<ids.length;i+=5){const batch=await Promise.all(ids.slice(i,i+5).map(async ({id})=>{const params=new URLSearchParams({format:'metadata'});for(const name of ['From','To','Subject','Date'])params.append('metadataHeaders',name);const m=await get(base+'/'+encodeURIComponent(id)+'?'+params);const header=name=>String(m.payload?.headers?.find(x=>String(x.name).toLowerCase()===name.toLowerCase())?.value||'').slice(0,1000);return {id,threadId:String(m.threadId||''),from:header('From'),to:header('To'),subject:header('Subject'),date:header('Date'),snippet:String(m.snippet||'').slice(0,500),unread:Array.isArray(m.labelIds)&&m.labelIds.includes('UNREAD')}}));messages.push(...batch)}
   return json({state:'ready',email:access.email,messages,nextPage:typeof list.nextPageToken==='string'?list.nextPageToken:null},200,cors);
  }catch{return json({error:'Gmail messages unavailable'},502,cors)}
 }
 const subjectParts=Array.from(input.subject).reduce((parts,ch)=>{const i=parts.length-1;if(i<0||new TextEncoder().encode(parts[i]+ch).length>36)parts.push(ch);else parts[i]+=ch;return parts},[]);
 const encodedSubject=subjectParts.map(part=>'=?UTF-8?B?'+b64text(part)+'?=').join('\r\n ');
 const body=b64text(input.body.replace(/\r?\n/g,'\r\n')).match(/.{1,76}/g).join('\r\n');
 let mime=['From: '+access.email,'To: '+input.to,'Subject: '+encodedSubject,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',body].join('\r\n');
 if(input.brandActions===true||['contact','review','final','renewal'].includes(input.brandKind)){
 const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const action=(label,subject,body)=>'<a style="display:block;background:#262421;color:#ffffff;text-decoration:none;padding:14px;margin:12px 0;border-radius:8px;text-align:center" href="'+esc('mailto:'+access.email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body))+'">'+label+'</a>';
 const kind=input.brandActions===true?'proposal':input.brandKind;const es=input.lang==='es';const headings={proposal:es?'Propuesta de colaboración':'Your collaboration proposal',contact:es?'Colaboraciones':'Creative collaborations',review:es?'Contenido para revisión':'Content for review',final:es?'Entrega final':'Final delivery',renewal:es?'Renovación de licencia':'License renewal'};const contact=action(es?'Contactar':'Contact me','Question: '+input.subject,es?'Hola Dailin, ':'Hello Dailin, ');const actions=kind==='proposal'?action(es?'Aceptar propuesta':'Accept proposal','Acceptance: '+input.subject,es?'Acepto la propuesta; esto no constituye un contrato firmado.':'I accept the proposal. This is not a signed contract.')+action(es?'Solicitar cambios':'Request changes','Changes: '+input.subject,es?'Solicito los siguientes cambios: ':'I would like to request the following changes: ')+contact:kind==='review'?action(es?'Confirmar aprobación':'Confirm approval','Approval: '+input.subject,es?'Confirmo la aprobación de esta versión.':'I confirm approval of this version.')+action(es?'Solicitar cambios':'Request changes','Changes: '+input.subject,'')+contact:kind==='renewal'?action(es?'Consultar renovación':'Discuss renewal','Renewal: '+input.subject,'')+contact:kind==='final'?action(es?'Confirmar recepción':'Confirm receipt','Receipt: '+input.subject,'')+contact:contact;
 const html='<div style="font-family:Arial,sans-serif;background:#f8f5ef;padding:24px;color:#262421"><div style="max-width:600px;margin:auto;background:white;padding:24px"><div style="text-align:center;padding:12px"><img src="https://ugc.thelaunchera.com/assets/brand/dailin-email-v1.png" width="190" alt="Dailin Creates UGC" style="display:block;margin:0 auto;width:190px;max-width:100%;height:auto"><p style="font-size:12px;letter-spacing:1px">Human stories. Creative vision.</p></div><h2 style="text-align:center">'+headings[kind]+'</h2><div style="white-space:pre-wrap">'+esc(input.body)+'</div>'+actions+'<p style="font-size:12px">'+(es?'Los botones abren una respuesta de correo; envíala para confirmar.':'Buttons open an email reply; send it to confirm.')+'</p></div></div>';
 const boundary='ugc-'+crypto.randomUUID();const encode=v=>b64text(v).match(/.{1,76}/g).join('\r\n');
 mime=['From: Dailin Creates UGC <'+access.email+'>','To: '+input.to,'Subject: '+encodedSubject,'MIME-Version: 1.0','Content-Type: multipart/alternative; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',body,'--'+boundary,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',encode(html),'--'+boundary+'--',''].join('\r\n');
 }
 if(input.studioTemplate){
  try{
   const t=input.studioTemplate;
   if(t.template==='inquiry'||!validateTemplate(t)||t.subject!==input.subject||t.body!==input.body||t.lang!==input.lang||input.brandActions||input.brandKind)throw Error();
   const urls=await sharePreviewImages(sql,env,subject,t);
   const message=buildPreviewEmail(t,urls);
   const boundary='ugc-'+crypto.randomUUID();const encode=v=>b64text(v.replace(/\r?\n/g,'\r\n')).match(/.{1,76}/g).join('\r\n');
   mime=['From: Dailin Creates UGC <'+access.email+'>','To: '+input.to,'Subject: '+encodedSubject,'MIME-Version: 1.0','Content-Type: multipart/alternative; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',encode(message.text),'--'+boundary,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',encode(message.html),'--'+boundary+'--',''].join('\r\n');
  }catch{return json({error:'Invalid Studio template or image unavailable'},400,cors);}
 }
 const raw=b64text(mime).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 try{const response=await authRequest('https://gmail.googleapis.com/gmail/v1/users/me/drafts',{method:'POST',headers:{...access.headers,'Content-Type':'application/json'},body:JSON.stringify({message:{raw}}),redirect:'error',signal:AbortSignal.timeout(15000)});if(!response.ok)return json({error:'Draft not confirmed'},502,cors);const result=await response.json();if(typeof result.id!=='string'||!result.id)return json({error:'Draft not confirmed'},502,cors);return json({state:'draft_created',draftId:result.id,branded:!!input.studioTemplate||input.brandActions===true||['contact','review','final','renewal'].includes(input.brandKind)},201,cors)}catch{return json({error:'Draft status unknown; check Gmail before retrying'},502,cors)}
 }
 if(importsRoute){const rows=await sql`SELECT * FROM ugc.read_pending_imports(${env.AUTH_ISSUER},${subject})`;return json({imports:rows.map(r=>({key:r.import_key,records:r.payload}))},200,cors);}
      if(syncRoute){
        if(env.ENABLE_DRIVE_READS!=='true')return json({state:'reads_disabled'},503,cors);
        const result=await discoverMedia(env);
        if(result.state!=='ready')return json({state:result.state},503,cors);
        let imported=0;
        for(let i=0;i<result.files.length;i+=100){
          const rows=await sql`SELECT * FROM ugc.register_external_media(${env.AUTH_ISSUER},${subject},${JSON.stringify(result.files.slice(i,i+100))}::jsonb)`;
          imported+=rows.length;
        }
        return json({state:'ready',discovered:result.files.length,imported,partial:!!result.partial},200,cors);
      }
      if(mediaStatus){
        const readiness=await checkDriveReadiness(env);
        const portraits=[];
        if(readiness.readsEnabled){
          const rows=await sql`SELECT * FROM ugc.list_public_portfolio(${env.AUTH_ISSUER},${subject})`;
          for(const row of rows.filter(r=>['hero','about'].includes(r.kind))){
            const media=await sql`SELECT * FROM ugc.read_media(${env.AUTH_ISSUER},${subject},${row.media_id}::uuid)`;
            portraits.push({slot:row.kind,state:media.length?await diagnoseDrivePhoto(env,media[0],readMedia):'not_registered'});
          }
        }
        return json({...readiness,portraits},200,cors);
      }
      if(libraryRoute){
        
        if(!mediaMatch){
          const offset=Number(new URL(request.url).searchParams.get('offset')||0);
          if(!Number.isSafeInteger(offset)||offset<0||offset>10000)return json({error:'Invalid page'},400,cors);
          const rows=await sql`SELECT * FROM ugc.list_media(${env.AUTH_ISSUER},${subject},${offset}::integer)`;
          return json({items:rows.slice(0,50).map(m=>({mediaId:m.media_id,filename:m.filename,mimeType:m.mime_type,sizeBytes:Number(m.size_bytes),createdAt:m.created_at})),nextOffset:rows.length>50&&offset<10000?offset+50:null},200,cors);
        }
        const rows=await sql`SELECT * FROM ugc.read_media(${env.AUTH_ISSUER},${subject},${mediaMatch[1]}::uuid)`;
        if(!rows.length)return json({error:'File not found'},404,cors);
        const response=await readStoredMedia(sql,env,subject,rows[0],request.headers.get('Range'),false,readMedia);
        const headers=new Headers(response.headers);
        for(const [k,v] of Object.entries(cors))headers.set(k,v);
        headers.set('Cache-Control','private, no-store');
        headers.set('X-Content-Type-Options','nosniff');
        headers.set('Access-Control-Expose-Headers','Content-Length,Content-Range,Accept-Ranges');
        return new Response(response.body,{status:response.status,headers});
      }
      if(uploadRoute){
        if(env.ENABLE_DRIVE_UPLOADS!=='true') return json({error:'Uploads unavailable'},503,cors);
        let input;try{input=await boundedJson(request);}catch{return json({error:'Invalid request'},400,cors);}
        if(!input || typeof input!=='object' || Array.isArray(input)) return json({error:'Invalid request'},400,cors);
        if(path==='/v1/media/begin'){
          let media;try{media=validateMedia(input);}catch{return json({error:'Unsupported file or size'},400,cors);}
          const marker=crypto.randomUUID();
          const rows=await sql`SELECT * FROM ugc.create_upload_grant(${env.AUTH_ISSUER},${subject},${marker}::uuid,${media.name},${media.mime},${media.size}::bigint)`;
          if(!rows.length) return json({error:'Upload unavailable or limit reached'},429,cors);
          const upload=await beginUpload(env,media,fetch,marker);
          return json({grantId:rows[0].grant_id,expiresAt:rows[0].expires_at,sessionUrl:upload.sessionUrl},201,cors);
        }
        if(typeof input.grantId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.grantId)||typeof input.fileId!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(input.fileId)) return json({error:'Invalid upload confirmation'},400,cors);
        const grants=await sql`SELECT * FROM ugc.read_upload_grant(${env.AUTH_ISSUER},${subject},${input.grantId}::uuid)`;
        if(!grants.length) return json({error:'Upload authorization unavailable'},404,cors);
        const grant=grants[0];
        const media=await verifyUpload(env,input.fileId,{...grant,size:Number(grant.size)});
        const rows=await sql`SELECT * FROM ugc.complete_upload_grant(${env.AUTH_ISSUER},${subject},${input.grantId}::uuid,${media.driveFileId})`;
        if(!rows.length) return json({error:'Upload cannot be confirmed'},409,cors);
        return json({mediaId:rows[0].media_id,filename:media.filename,mimeType:media.mimeType,sizeBytes:media.sizeBytes},200,cors);
      }
      if(request.method==='GET'){
        const rows=await sql`SELECT * FROM ugc.read_workspace(${env.AUTH_ISSUER},${subject})`;
        if(!rows.length) return json({error:'Forbidden'},403,cors);
        return json({payload:rows[0].payload,revision:Number(rows[0].revision),recordPatch:1},200,cors);
      }
      let body;try{body=await boundedJson(request, WORKSPACE_WIRE_LIMIT+5000);}catch{return json({error:'Invalid workspace'},400,cors);}
      const isPatch=body&&Object.hasOwn(body,'patch');
      const value=isPatch?body.patch:body?.payload;
      const validOp=v=>v===null||(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3&&Number.isSafeInteger(v.start)&&v.start>=0&&v.start<=99999999&&Number.isSafeInteger(v.remove)&&v.remove>=0&&v.remove<=99999999&&Array.isArray(v.items));
      if(!body||!value||typeof value!=='object'||Array.isArray(value)||
        !Number.isSafeInteger(body.revision)||body.revision<(isPatch?1:0)||
        new TextEncoder().encode(JSON.stringify(value)).length>WORKSPACE_WIRE_LIMIT||
        (isPatch&&(Object.hasOwn(body,'payload')||!Object.keys(value).length||Object.entries(value).some(([k,v])=>!k||k.length>128||['__proto__','constructor','prototype'].includes(k)||!validOp(v)))))
        return json({error:'Invalid workspace'},400,cors);
      const rows=isPatch
        ?await sql`SELECT * FROM ugc.patch_workspace(${env.AUTH_ISSUER},${subject},${JSON.stringify(value)}::jsonb,${body.revision}::bigint)`
        :await sql`SELECT * FROM ugc.save_workspace(${env.AUTH_ISSUER},${subject},${JSON.stringify(value)}::jsonb,${body.revision}::bigint)`;
      if(!rows.length) return json({error:'Forbidden'},403,cors);
      if(!rows[0].saved) return json({error:'Revision conflict',revision:Number(rows[0].revision)},409,cors);
      return json({revision:Number(rows[0].revision)},200,cors);
    }catch{return json({error:'Service unavailable'},503,cors);}
  };
}
export default {fetch:createHandler()};
