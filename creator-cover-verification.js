// The authenticated settings write is not proof of public image delivery.
const SLOTS=['beauty','tech','lifestyle'];
const same=(a,b)=>a==null?b==null:b!=null&&a.id===b.id&&a.x===b.x&&a.y===b.y;
export async function verifyPublishedShowcase(expected,fetcher=fetch,slots=SLOTS){
 const options={credentials:'omit',cache:'no-store'};
 const request=url=>fetcher(url,{...options,signal:AbortSignal.timeout(15000)});
 const response=await request('/v1/public-portfolio/settings');
 if(!response.ok)throw Error('Public settings unavailable');
 const data=await response.json();
 const actual=data?.settings?.showcaseCovers||{};
 for(const slot of slots){if(!SLOTS.includes(slot)||!same(expected?.[slot],actual[slot]))throw Error('Public cover selection differs: '+slot)}
 await Promise.all(slots.filter(slot=>expected?.[slot]).map(async slot=>{
  const image=await request('/v1/public-portfolio/showcase/'+slot+'/'+encodeURIComponent(expected[slot].id));
  if(!image.ok||!/^image\/(jpeg|png|webp)(?:;|$)/i.test(image.headers.get('Content-Type')||''))throw Error('Public cover unavailable: '+slot);
  const blob=await image.blob();if(!blob.size)throw Error('Empty public cover: '+slot);
 }));
 return true;
}
