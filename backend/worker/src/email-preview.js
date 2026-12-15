import {validateTemplate,safeUrl} from '../../../email-studio.js';
const recipient='dailincreatesugc1@gmail.com';
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines=v=>escape(v).replace(/\r?\n/g,'<br>');
export function buildPreviewEmail(t,urls={}){
 if(!t||!validateTemplate(t))throw Error('Invalid template');
 const image=(value,url,alt,style)=>{if(!value)return '';if(typeof url!=='string'||!/^https:\/\/ugc\.thelaunchera\.com\/v1\/email\/image\/[0-9a-f-]{36}$/i.test(url))throw Error('Invalid image link');return '<img src="'+escape(url)+'" alt="'+alt+'" style="'+style+'">';};
 const logo=t.showLogo?(t.logo?image(t.logo,urls.logo,'Dailin Creates','display:block;width:150px;max-width:100%;height:auto;margin:0 auto 16px'):'<img src="https://ugc.thelaunchera.com/assets/brand/dailin-email-v1.png" alt="Dailin Creates" width="150" style="display:block;width:150px;max-width:100%;height:auto;margin:0 auto 16px">'):'';
 const photo=t.showPhoto?image(t.photo,urls.photo,'Promotional image','display:block;width:220px;max-width:80%;height:auto;max-height:280px;object-fit:contain;border-radius:6px;margin:0 auto 16px'):'';
 const cta=t.showCta?'<p><a href="'+escape(safeUrl(t.ctaUrl))+'" style="display:inline-block;padding:12px 18px;background:'+t.accent+';color:#fff;border-radius:5px;text-decoration:none">'+escape(t.ctaLabel)+'</a></p>':'';
 const footer=t.showFooter?'<p style="border-top:1px solid #b7a999;padding-top:12px;font-size:12px">'+lines(t.footer)+'</p>':'';
 return {from:'Dailin Creates UGC <hello@thelaunchera.com>',to:[recipient],reply_to:recipient,subject:'[TEST] '+t.subject,text:[t.heading,t.body,t.showCta?t.ctaLabel+': '+safeUrl(t.ctaUrl):'',t.showFooter?t.footer:''].filter(Boolean).join('\n\n'),html:'<div style="background:'+t.background+';padding:20px;color:#2b2b29;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto">'+logo+photo+'<h2 style="font:normal 26px Georgia,serif">'+escape(t.heading)+'</h2><p style="line-height:1.6">'+lines(t.body)+'</p>'+cta+footer+'</div></div>'};
}
export async function sendPreviewEmail({template,id,env,urls={},request=fetch}){
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw Error('Invalid request');
 if(!env.UGC_RESEND_API_KEY)return {state:'unavailable'};
 const body=buildPreviewEmail(template,urls);
 const response=await request('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.UGC_RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'ugc-preview/'+id},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)return {state:response.status===429?'limited':'failed'};
 const result=await response.json();return typeof result.id==='string'&&result.id?{state:'accepted',id:result.id}:{state:'failed'};
}
