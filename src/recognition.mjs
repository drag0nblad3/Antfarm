// Abstract four-dimensional odor labels, not measured chemical compounds.
export function founderOdor(seed,idBase,species){let x=(seed^idBase^0x84a3d31f)>>>0;for(const ch of species)x=Math.imul(x^ch.charCodeAt(0),16777619)>>>0;return Array.from({length:4},()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return .08+.84*x/4294967296})}
export function initOdor(c,a){const base=c.founderOdor??founderOdor(c.seed,c.idBase,c.profile.id);a.odor=base.map((v,i)=>Math.max(0,Math.min(1,v+(((Math.imul(a.id+1,2654435761+i*16381)>>>24)/255)-.5)*.06)));a.template=[...base]}
export function odorDistance(template,label){let sum=0;for(let i=0;i<4;i++){const d=template[i]-label[i];sum+=d*d}return Math.sqrt(sum/4)}
export function threat(a,b){return Math.max(0,Math.min(1,(odorDistance(a.template,b.odor)-.10)/.28))}
export function exchangeOdor(a,b){for(let i=0;i<4;i++){const v=(b.odor[i]-a.odor[i])*.025;a.odor[i]+=v;b.odor[i]-=v;a.template[i]+=(b.odor[i]-a.template[i])*.012;b.template[i]+=(a.odor[i]-b.template[i])*.012}}
export function validOdor(a){return [a.odor,a.template].every(v=>Array.isArray(v)&&v.length===4&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=1))}
