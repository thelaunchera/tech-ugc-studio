import {validateTemplate,safeUrl} from '../../../email-studio.js';
const recipient='dailincreatesugc1@gmail.com';
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines=v=>escape(v).replace(/\r?\n/g,'<br>');
export function buildPreviewEmail(t){
 if(!t||!validateTemplate(t))throw Error('Invalid template');
 const attachments=[];
 function image(value,id,alt,style){
  if(!value)return '';
  const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if(!match)throw Error('Invalid image');
  const ext=match[1]==='jpeg'?'jpg':match[1];
  const bytes=atob(match[2]);const valid=ext==='png'?bytes.slice(0,8)==='\x89PNG\r\n\x1a\n':ext==='jpg'?bytes.charCodeAt(0)===255&&bytes.charCodeAt(1)===216&&bytes.charCodeAt(2)===255:bytes.slice(0,4)==='RIFF'&&bytes.slice(8,12)==='WEBP';
  if(!valid)throw Error('Invalid image bytes');
  attachments.push({filename:id+'.'+ext,content:match[2],content_type:'image/'+match[1],content_id:id});
  return '<img src="cid:'+id+'" alt="'+alt+'" style="'+style+'">';
 }
 const logo=t.showLogo?(t.logo?image(t.logo,'ugc-logo','Dailin Creates','display:block;width:150px;max-width:100%;height:auto;margin:0 auto 16px'):'<img src="https://ugc.thelaunchera.com/assets/brand/dailin-email-v1.png" alt="Dailin Creates" width="150" style="display:block;width:150px;max-width:100%;height:auto;margin:0 auto 16px">'):'';
 const photo=t.showPhoto?image(t.photo,'ugc-photo','Promotional image','display:block;width:100%;max-width:520px;height:auto;border-radius:6px;margin:0 auto 16px'):'';
 const cta=t.showCta?'<p><a href="'+escape(safeUrl(t.ctaUrl))+'" style="display:inline-block;padding:12px 18px;background:'+t.accent+';color:#fff;border-radius:5px;text-decoration:none">'+escape(t.ctaLabel)+'</a></p>':'';
 const footer=t.showFooter?'<p style="border-top:1px solid #b7a999;padding-top:12px;font-size:12px">'+lines(t.footer)+'</p>':'';
 return {from:'Dailin Creates UGC <hello@thelaunchera.com>',to:[recipient],reply_to:recipient,subject:'[TEST] '+t.subject,text:[t.heading,t.body,t.showCta?t.ctaLabel+': '+safeUrl(t.ctaUrl):'',t.showFooter?t.footer:''].filter(Boolean).join('\n\n'),html:'<div style="background:'+t.background+';padding:20px;color:#2b2b29;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto">'+logo+photo+'<h2 style="font:normal 26px Georgia,serif">'+escape(t.heading)+'</h2><p style="line-height:1.6">'+lines(t.body)+'</p>'+cta+footer+'</div></div>',attachments};
}
export async function sendPreviewEmail({template,id,env,request=fetch}){
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw Error('Invalid request');
 if(!env.UGC_RESEND_API_KEY)return {state:'unavailable'};
 const body=buildPreviewEmail(template);
 const response=await request('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.UGC_RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'ugc-preview/'+id},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)return {state:response.status===429?'limited':'failed'};
 const result=await response.json();return typeof result.id==='string'&&result.id?{state:'accepted',id:result.id}:{state:'failed'};
}
