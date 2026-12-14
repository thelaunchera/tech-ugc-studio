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
