import {validateTemplate} from '../../../email-studio.js';
import {imageId,storeEmailImage,sharePreviewImages} from './email-images.js';
import {buildPreviewEmail} from './email-preview.js';
const fields=['id','template','lang','subject','heading','body','footer','ctaLabel','ctaUrl','showLogo','showPhoto','showCta','showFooter','logo','photo','accent','background'];
export async function publishInquiryTemplate(sql,env,subject,draft){
 if(!draft||draft.template!=='inquiry'||!validateTemplate(draft))throw Error('Invalid inquiry template');
 const t=Object.fromEntries(fields.map(k=>[k,draft[k]]));
 for(const key of ['logo','photo']){
  if(!t[key])continue;
  if(!t[key==='logo'?'showLogo':'showPhoto']){t[key]='';continue;}
  if(!imageId(t[key]))t[key]=await storeEmailImage(sql,env,subject,t[key]);
  const [row]=await sql`SELECT * FROM ugc.read_email_image(${env.AUTH_ISSUER},${subject},${imageId(t[key])}::uuid,false)`;
  if(!row)throw Error('Image unavailable');
 }
 if(!t.showCta)t.ctaUrl='';
 if(!validateTemplate(t))throw Error('Invalid normalized template');
 const [version]=await sql`SELECT * FROM ugc.activate_inquiry_template(${env.AUTH_ISSUER},${subject},${t.lang},${JSON.stringify(t)}::jsonb)`;
 if(!version?.version_id)throw Error('Activation failed');
 return version;
}
export async function buildPublishedInquiryEmail(sql,env,claim){
 if(!claim.template||!Object.keys(claim.template).length)return null;
 const t=claim.template;
 if(t.template!=='inquiry'||t.lang!==claim.language||!validateTemplate(t))throw Error('Invalid published template');
 const urls=await sharePreviewImages(sql,env,env.OWNER_SUBJECT,t);
 const message=buildPreviewEmail(t,urls);
 return {...message,subject:t.subject,to:[claim.recipient]};
}
