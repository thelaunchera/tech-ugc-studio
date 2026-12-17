// Pure, bounded public metadata and gesture helpers. No access to private media.
export function collectionLabel(value){return typeof value==='string'?value.trim().slice(0,100):''}
export function uniqueMedia(rows){
 const seen=new Map();
 for(const row of rows){const key=row.src;const old=seen.get(key);seen.set(key,old?{...old,...row,collection:row.collection||old.collection||'',collectionEs:row.collectionEs||old.collectionEs||'',poster:row.poster||old.poster||null}:row)}
 return [...seen.values()];
}
export function boundedZoom(scale,x,y,width,height){
 const s=Math.max(1,Math.min(3,Number.isFinite(scale)?scale:1));
 const clamp=(n,b)=>Math.max(-b,Math.min(b,Number.isFinite(n)?n:0));
 return {scale:s,x:clamp(x,Math.max(0,width)*(s-1)/2),y:clamp(y,Math.max(0,height)*(s-1)/2)};
}

// Keep campaign previews bounded instead of downloading every original at once.
export function thumbnailWindow(count,selected,size=5){
 const total=Math.max(0,Math.floor(count));if(!total)return [];
 const limit=Math.min(total,Math.max(1,Math.min(9,Math.floor(size))));
 const current=Math.max(0,Math.min(total-1,Math.floor(selected)));
 const start=Math.max(0,Math.min(total-limit,current-Math.floor(limit/2)));
 return Array.from({length:limit},(_,i)=>start+i);
}
