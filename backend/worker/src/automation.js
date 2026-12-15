// Server-side aggregate only: never return private records or contact details to an automation provider.
const rows=(data,key)=>Array.isArray(data?.[key])?data[key].filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
const closed=v=>/^(completad[oa]|cerrad[oa]|cancelad[oa]|publicad[oa]|entregad[oa]|rechazad[oa]|archivad[oa]|aprobado|listo|completed|closed|cancelled|delivered|published|rejected|archived)$/i.test(String(v||'').trim());
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function studioDate(now=new Date()){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')}
export function summarizeWorkspace(payload,revision,now=new Date()){
 const records=payload?.records;const today=studioDate(now);
 if(!Number.isSafeInteger(revision)||revision<1||!records||typeof records!=='object'||Array.isArray(records))return {state:'sync_required',date:today};
 const due=(key,field)=>rows(records,key).filter(r=>!closed(r.Estado)&&validDate(r[field])&&r[field]<=today).length;
 const upcoming=(key,field)=>rows(records,key).filter(r=>!closed(r.Estado)&&validDate(r[field])&&r[field]===today).length;
 const pending=key=>rows(records,key).filter(r=>!closed(r.Estado)).length;
 const paymentRows=rows(records,'Ingresos').filter(r=>{const total=(Number(r['Importe USD'])||0)+(Number(r['Extras USD'])||0);const received=String(r['Cobrado USD']??'').trim()!==''?Number(r['Cobrado USD']):r.Estado==='Cobrado'?total:0;return ['Pendiente','Parcial','Cobrado'].includes(r.Estado)&&total>received&&validDate(r['Fecha de vencimiento'])});
 const payments=paymentRows.filter(r=>r['Fecha de vencimiento']<=today).length;
 const horizon=new Date(Date.parse(today)+3*86400000).toISOString().slice(0,10);
 const buckets=(list,field)=>{const result={overdue:0,today:0,next3Days:0};for(const r of list){const date=r[field];if(!validDate(date)||closed(r.Estado))continue;if(date<today)result.overdue++;else if(date===today)result.today++;else if(date<=horizon)result.next3Days++;}return result;};
 const reminders={inquiryFollowups:buckets(rows(records,'Inquiries'),'Fecha de seguimiento'),crmFollowups:buckets(rows(records,'CRM'),'Seguimiento'),campaignFollowups:buckets(rows(records,'Campañas'),'Fecha de seguimiento'),deliverables:buckets(rows(records,'Entregas'),'Fecha de entrega'),payments:buckets(paymentRows,'Fecha de vencimiento'),content:buckets(rows(records,'Calendario'),'Fecha'),tasks:buckets(rows(records,'Tareas'),'Fecha')};
 return {state:'ready',date:today,revision,counts:{inquiries:pending('Inquiries'),inquiryFollowups:due('Inquiries','Fecha de seguimiento'),crmFollowups:due('CRM','Seguimiento'),campaignFollowups:due('Campañas','Fecha de seguimiento'),deliverables:due('Entregas','Fecha de entrega'),contentToday:upcoming('Calendario','Fecha'),tasks:due('Tareas','Fecha'),payments,contracts:pending('Contracts'),campaigns:pending('Campañas')},reminders};
}
export async function automationTokenMatches(request,env){
 const secret=env.UGC_AUTOMATION_TOKEN,header=request.headers.get('Authorization')||'';
 if(typeof secret!=='string'||secret.length<32||secret.length>256||!header.startsWith('Bearer ')||header.length>263)return false;
 const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const [a,b]=await Promise.all([hash(secret),hash(header.slice(7))]);let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
