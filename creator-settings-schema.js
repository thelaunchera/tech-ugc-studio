// Shared public allowlist. No arbitrary CSS, markup, URLs or private workspace fields.
export const textFields={heroLine1:'Real stories.',heroLine2:'Creative visuals.',heroLine3:'Content that connects.',intro:'I’m Dailin, a bilingual UGC creator turning technology, beauty and everyday moments into thoughtful visual stories.',about:'I’m an independent creator interested in the intersection of technology, creativity and everyday life. I love making ideas feel approachable, products feel personal, and visuals feel intentional.',kitTitle:"Let's collaborate.",kitFormats:'',kitTerms:'Deliverables, usage rights and rates are discussed per brief.',kitRates:'',kitStats:''};
export const colors={paper:'#f5f2e9',ink:'#20251e',sage:'#b9c4a9',forest:'#344531'};
export const fonts={heading:['original','Georgia','Palatino','Arial'],body:['original','Arial','Georgia','Verdana']};
export const sections=['films','photos','lab','work','content-style','formats','services','process','why','about','kit'];
export const ranges={heroX:[0,100],heroY:[0,100],aboutX:[0,100],aboutY:[0,100],heroRadius:[0,40],aboutRadius:[0,40],headingScale:[80,120]};
export function validateCreatorSettings(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid settings');
 const out={};for(const [k,v] of Object.entries(input)){
 if(Object.hasOwn(textFields,k)){if(typeof v!=='string'||v.length>1500)throw Error('Invalid text');out[k]=v}
 else if(Object.hasOwn(colors,k)){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Invalid color');out[k]=v}
 else if(k==='headingFont'||k==='bodyFont'){if(!fonts[k==='headingFont'?'heading':'body'].includes(v))throw Error('Invalid font');out[k]=v}
 else if(Object.hasOwn(ranges,k)){const [min,max]=ranges[k];if(!Number.isInteger(v)||v<min||v>max)throw Error('Invalid range');out[k]=v}
 else if(k==='hiddenSections'){if(!Array.isArray(v)||v.some(x=>!sections.includes(x)))throw Error('Invalid section');out[k]=[...new Set(v)]}
 else if(k==='showRates'||k==='showStats'){if(typeof v!=='boolean')throw Error('Invalid visibility');out[k]=v}
 else throw Error('Unknown setting');
 }return out;
}
