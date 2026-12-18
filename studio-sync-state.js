// JSONB can reorder object keys; arrays preserve record order.
const ordered=value=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered(value[key])])):value;
export function sameRecords(a,b){return JSON.stringify(ordered(a))===JSON.stringify(ordered(b))}
export function canResumeWorkspace({enabled,localRevision,localRecords,remote}){
 return enabled===true&&Number.isSafeInteger(remote?.revision)&&remote.revision>0&&localRevision===String(remote.revision)&&remote.payload!==null&&typeof remote.payload==='object'&&Object.keys(remote.payload).length===1&&remote.payload.records!==null&&typeof remote.payload.records==='object'&&!Array.isArray(remote.payload.records)&&Object.values(remote.payload.records).every(Array.isArray)&&sameRecords(localRecords,remote.payload.records);
}

export function recoveryPlan({enabled,localRevision,localRecords,remote,dirty}){
 if(!enabled)return 'disabled';
 const revision=remote?.revision,rows=remote?.payload?.records;
 if(!Number.isSafeInteger(revision)||revision<1||!remote.payload||Object.keys(remote.payload).length!==1||!rows||typeof rows!=='object'||Array.isArray(rows)||!Object.values(rows).every(Array.isArray))return 'review';
 if(sameRecords(localRecords,rows))return 'acknowledge';
 if(dirty===true&&localRevision===String(revision))return 'retry';
 if(dirty===false&&typeof localRevision==='string'&&/^\d+$/.test(localRevision)&&Number.isSafeInteger(Number(localRevision))&&Number(localRevision)<revision)return 'download';
 return 'review';
}

export function workspaceRetryDelay(attempt){return Number.isInteger(attempt)&&attempt>=0&&attempt<4?Math.min(30000,2000*2**attempt):null}
export function mayRefreshWorkspace(module,{unsaved=false,saving=false,focused=false}={}){
 return !unsaved&&!saving&&!focused&&['Dashboard','Notificaciones','Integraciones','Ajustes'].includes(module);
}

// Recover only an unambiguous, explicitly archived local contact. Never infer
// archives from missing records, or overwrite remote notes/briefs/other sections.
const archiveKey=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
export function recoverArchivedContacts(local,remote){
 const before=Array.isArray(local?.CRM)?local.CRM:[],cloud=Array.isArray(remote?.CRM)?remote.CRM:[];
 const names=new Set(),changes=[];
 for(const row of before){
  if(!/^archivad[oa]$/i.test(String(row.Estado||'').trim())||!row['Estado anterior al archivo'])continue;
  const name=archiveKey(row.Marca),email=archiveKey(row.Correo),prior=archiveKey(row['Estado anterior al archivo']);
  if(!name||names.has(name)||before.filter(x=>archiveKey(x.Marca)===name).length!==1)continue;
  const matches=cloud.map((r,i)=>({r,i})).filter(({r})=>archiveKey(r.Marca)===name);
  if(matches.length!==1)continue;
  const {r,i}=matches[0];if(archiveKey(r.Correo)!==email||archiveKey(r.Estado)!==prior)continue;
  if(!email&&(!row['Fecha de contacto']||row['Fecha de contacto']!==r['Fecha de contacto']||archiveKey(row.Idea)!==archiveKey(r.Idea)))continue;
  names.add(name);changes.push({i,brand:r.Marca,prior:r.Estado});
 }
 const byIndex=new Map(changes.map(c=>[c.i,c]));
 return {brands:changes.map(c=>c.brand),records:{...remote,CRM:cloud.map((row,i)=>byIndex.has(i)?{...row,Estado:'Archivada','Estado anterior al archivo':byIndex.get(i).prior}:row)}};
}
