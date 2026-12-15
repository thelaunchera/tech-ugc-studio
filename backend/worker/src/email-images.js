const reference=/^email-image:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
export const imageId=value=>typeof value==='string'?reference.exec(value)?.[1]||null:null;
export function parseEmailImage(value){
 const match=typeof value==='string'&&/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
 if(!match||match[2].length>1400000)throw Error('Invalid image');
 const raw=atob(match[2]);const mime='image/'+match[1];
 if(raw.length>1048576||!(mime==='image/png'?raw.slice(0,8)==='\x89PNG\r\n\x1a\n':mime==='image/jpeg'?raw.charCodeAt(0)===255&&raw.charCodeAt(1)===216&&raw.charCodeAt(2)===255:raw.slice(0,4)==='RIFF'&&raw.slice(8,12)==='WEBP'))throw Error('Invalid image bytes');
 return {mime,payload:match[2]};
}
export async function storeEmailImage(sql,env,subject,value){
 const {mime,payload}=parseEmailImage(value);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(mime+':'+payload))),b=>b.toString(16).padStart(2,'0')).join('');
 const [row]=await sql`SELECT * FROM ugc.store_email_image(${env.AUTH_ISSUER},${subject},${mime},${payload},${digest})`;
 if(!row?.image_id)throw Error('Image capacity exceeded');
 return 'email-image:'+row.image_id;
}
export async function sharePreviewImages(sql,env,subject,t){
 const urls={};
 for(const key of ['logo','photo']){
  if(!t[key]||!t[key==='logo'?'showLogo':'showPhoto'])continue;
  const ref=imageId(t[key])?t[key]:await storeEmailImage(sql,env,subject,t[key]);
  const id=imageId(ref);const [row]=await sql`SELECT * FROM ugc.share_email_image(${env.AUTH_ISSUER},${subject},${id}::uuid)`;
  if(!row?.image_id)throw Error('Image unavailable');
  urls[key]='https://ugc.thelaunchera.com/v1/email/image/'+id;
 }
 return urls;
}
export async function readEmailImage(sql,env,subject,id,publicRead){
 const [row]=await sql`SELECT * FROM ugc.read_email_image(${env.AUTH_ISSUER},${subject},${id}::uuid,${publicRead})`;
 if(!row||!['image/png','image/jpeg','image/webp'].includes(row.mime))return null;
 const raw=atob(row.payload);const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 return new Response(bytes,{headers:{'Content-Type':row.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}
export async function readImageJson(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))throw Error('Invalid request');
 const reader=request.body?.getReader();if(!reader)throw Error('Invalid request');const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1410000){await reader.cancel();throw Error('Image too large')}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}return JSON.parse(new TextDecoder().decode(bytes));}finally{reader.releaseLock()}
}
