// The authenticated settings write is not proof of public image delivery.
const SLOTS=['beauty','tech','lifestyle'];
const same=(a,b)=>a==null?b==null:b!=null&&a.id===b.id&&a.x===b.x&&a.y===b.y;
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
export const settingsEqual=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function publicSettingsSnapshot(settings){const safe={...settings};if(safe.showRates!==true){delete safe.kitRates;delete safe.kitRatesEs}if(safe.showStats!==true){delete safe.kitStats;delete safe.kitStatsEs}return safe}
export async function verifyPublishedShowcase(expected,fetcher=fetch,slots=SLOTS,fullSettings){
 const options={credentials:'omit',cache:'no-store'};
 const request=url=>fetcher(url,{...options,signal:AbortSignal.timeout(15000)});
 const response=await request('/v1/public-portfolio/settings');
 if(!response.ok)throw Error('Public settings unavailable');
 const data=await response.json();
 if(fullSettings&&!settingsEqual(publicSettingsSnapshot(fullSettings),data?.settings))throw Error('Public settings differ');
 const actual=data?.settings?.showcaseCovers||{};
 for(const slot of slots){if(!SLOTS.includes(slot)||!same(expected?.[slot],actual[slot]))throw Error('Public cover selection differs: '+slot)}
 await Promise.all(slots.filter(slot=>expected?.[slot]).map(async slot=>{
  const image=await request('/v1/public-portfolio/showcase/'+slot+'/'+encodeURIComponent(expected[slot].id));
  if(!image.ok||!/^image\/(jpeg|png|webp)(?:;|$)/i.test(image.headers.get('Content-Type')||''))throw Error('Public cover unavailable: '+slot);
  const blob=await image.blob();if(!blob.size)throw Error('Empty public cover: '+slot);
 }));
 return true;
}
