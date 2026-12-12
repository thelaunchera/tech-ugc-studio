// No credentials persisted. The authenticated host must supply an owner-scoped transport.
export function createPortfolioMediaClient(transport){
 if(!transport||typeof transport.mutation!=='function'||typeof transport.query!=='function')throw new Error('Authenticated transport required');
 return Object.freeze({
  async upload(file){
   if(!(file instanceof Blob)||file.size<=0||file.size>100*1024*1024)throw new Error('Invalid media size');
   const {grant,uploadUrl}=await transport.mutation('portfolioMedia:beginUpload',{});
   const url=new URL(uploadUrl);
   if(url.protocol!=='https:')throw new Error('Secure upload required');
   const response=await fetch(url,{method:'POST',headers:{'Content-Type':file.type},body:file,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw new Error('Upload failed');
   const {storageId}=await response.json();
   if(typeof storageId!=='string'||!storageId)throw new Error('Invalid upload receipt');
   const id=await transport.mutation('portfolioMedia:register',{grant,storageId,name:String(file.name||'media').slice(0,180)});
   if(typeof id!=='string'||!id)throw new Error('Registration failed');
   return id;
  },
  async list(){return transport.query('portfolioMedia:list',{})}
 });
}
