// Shared only by the local Studio, its recovery page and the control center.
const recordsKey='ugc-studio-v1';
function database(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('ugc-device:workspace-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('state');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
async function transact(update){
 const db=await database();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('state',update?'readwrite':'readonly');
  const store=tx.objectStore('state');
  const request=store.get('current');
  let result,error;
  request.onsuccess=()=>{
   try{
    result=request.result||{revision:0,values:{}};
    if(update){result=update(result);store.put(result,'current')}
   }catch(e){error=e;tx.abort()}
  };
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(error||tx.error||Error('No se guardaron los cambios.'));
 })}finally{db.close()}
}
export function createStore(original,initial,commit,notify){
 let revision=initial.revision, values=new Map(Object.entries(initial.values)), pending=Promise.resolve(),failed=false,restoring=false;
 const keys=()=>{const names=new Set(values.keys());for(let i=0;i<original.length;i++)names.add(original.key(i));return [...names]};
 const getItem=k=>values.has(k)?values.get(k):original.getItem(k);
 const check=state=>{if(state.revision!==revision)throw Error('Otra pestaña guardó cambios. Recarga antes de continuar.')};
 function change(k,v){
  if(failed||restoring)throw Error('Guardado bloqueado. Conserva tu copia y recarga.');
  if(!revision||(!values.has(k)&&!k.startsWith('ugc-before-sync-')&&!['ugc-sync-dirty-v1','ugc-portfolio-draft-v1','ugc-last-backup-export-v1'].includes(k))){
   return v===null?original.removeItem(k):original.setItem(k,v);
  }
  if(getItem(k)===v)return;
  values.set(k,v);
  notify('Guardando en este dispositivo…');
  pending=pending.then(async()=>{
   if(failed)return;
   const result=await commit(state=>{
    check(state);state.values[k]=v;state.revision++;return state;
   });
   revision=result.revision;
   if(!failed&&values.get(k)===v)notify('');
  }).catch(e=>{failed=true;notify('No se guardaron los cambios. Exporta una copia antes de cerrar. '+e.message)});
 }
 return {
  getItem,key:i=>keys()[i]??null,get length(){return keys().length},
  setItem:(k,v)=>change(k,String(v)),removeItem:k=>change(k,null),
  async restoreLocal(next,expected){
   if(restoring)throw Error('Ya hay una restauración en curso.');
   restoring=true;
   try{
    await pending;
    if(failed)throw Error('Hay cambios sin guardar.');
    const result=await commit(state=>{
     check(state);
     for(const [k,v] of expected)if(getItem(k)!==v)throw Error('Los registros cambiaron. Reintenta la importación.');
     const old=getItem(recordsKey);
     if(old!==null&&next.has(recordsKey)&&old!==next.get(recordsKey))state.values['ugc-before-sync-'+crypto.randomUUID()]=old;
     for(const [k,v] of next)state.values[k]=v;
     state.revision++;return state;
    });
    revision=result.revision;values=new Map(Object.entries(result.values));
   }finally{restoring=false}
  }
 };
}
export async function prepareRecords(){
 const original=window.localStorage;
 const notify=message=>{
  let notice=document.getElementById('device-write-status');
  if(!notice){notice=document.createElement('p');notice.id='device-write-status';notice.setAttribute('role','alert');document.body.prepend(notice)}
  notice.hidden=!message;notice.textContent=message;
 };
 try{
  const store=createStore(original,await transact(),transact,notify);
  Object.defineProperty(window,'localStorage',{configurable:true,value:store});
 }catch(error){notify('No se pudo abrir el almacenamiento local. Conserva el JSON y abre esta página en Safari.');throw error}
}
