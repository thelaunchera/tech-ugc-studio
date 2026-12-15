import {buildPublishedInquiryEmail} from './live-email-templates.js';
// Public inquiry validation and narrowly scoped transactional email.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const email=/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
export function validateInquiry(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.requestId!=='string'||!uuid.test(x.requestId)||!['en','es'].includes(x.lang)||x.website!==''||typeof x.brand!=='string'||typeof x.email!=='string'||typeof x.details!=='string')return null;
 const brand=x.brand.trim(),recipient=x.email.trim().toLowerCase(),details=x.details.trim();
 if(!brand||brand.length>120||!recipient||recipient.length>180||!email.test(recipient)||!details||details.length>2500||/[\x00-\x1f\x7f]/.test(brand)||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(details))return null;
 return {id:x.requestId,brand,email:recipient,details,lang:x.lang};
}
export async function inquiryDigest(secret,value){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)));
 return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
}
export function acknowledgment(recipient,lang){
 const es=lang==='es',subject=es?'¡Gracias por contactarme!':'Thanks for reaching out!';
 const message=es?'Gracias por considerar a Dailin Creates para tu colaboración. He recibido tu solicitud y revisaré los detalles.':'Thank you for considering Dailin Creates for your collaboration. I have received your inquiry and will review the details.';
 return {from:'Dailin Creates UGC <hello@thelaunchera.com>',to:[recipient],reply_to:'dailincreatesugc1@gmail.com',subject,text:message+'\n\nDailin Creates UGC',html:'<div style="background:#f7f3ea;padding:24px;color:#344531;font-family:Arial,sans-serif"><h1 style="font:normal 30px Georgia,serif">Dailin Creates.</h1><h2 style="font:normal 24px Georgia,serif">'+subject+'</h2><p>'+message+'</p><p>Human stories. Creative vision.</p></div>'};
}
export async function sendInquiryAcknowledgment({sql,env,id,request=fetch}){
 if(typeof env.UGC_RESEND_API_KEY!=='string'||!env.UGC_RESEND_API_KEY)return 'pending';
 const [claim]=await sql`SELECT * FROM ugc.claim_inquiry_ack_v2(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${id}::uuid)`;
 if(!claim)return 'unchanged';
 let accepted=false,resendId=null;
 try{
  const response=await request('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.UGC_RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'ugc-inquiry/'+id},body:JSON.stringify(await buildPublishedInquiryEmail(sql,env,claim)||acknowledgment(claim.recipient,claim.language)),redirect:'error',signal:AbortSignal.timeout(10000)});
  if(response.ok){const data=await response.json();if(typeof data.id==='string'&&data.id.length<=100&&data.id){accepted=true;resendId=data.id}}
 }catch{}
 await sql`SELECT ugc.finish_inquiry_ack(${env.AUTH_ISSUER},${env.OWNER_SUBJECT},${id}::uuid,${accepted},${resendId})`;
 return accepted?'accepted':'failed';
}
