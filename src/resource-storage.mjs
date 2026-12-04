// Shared physical resource storage primitives. Site choice, suitability
// thresholds for seed storage, and task assignment remain caller policies.
const underground=(c,p)=>Number.isSafeInteger(p)&&p>=0&&p<c.n&&!c.isSurface(p)&&!c.soil[p];
const reachable=(c,a,p)=>underground(c,p)&&!c.isSurface(a.p)&&c.dist(a.p,p)<=1;
const positive=n=>Number.isFinite(n)&&n>0;
export function depositSeeds(c,a,p){
 if(a.material?.type!=='seeds'||!positive(a.material.amount)||!reachable(c,a,p))return false;
 let g=c.granaries.find(g=>g.p===p);
 if(!g){g={p,amount:0};c.granaries.push(g)}
 const amount=a.material.amount;g.amount+=amount;c.stats.seedStored+=amount;
 a.material=null;c.observeInteraction?.('dump',a);return amount
}
export const suitableGardenCell=(c,p)=>underground(c,p)&&c.moisture[p]>.28&&c.moisture[p]<.85&&c.pathogen[p]<.35&&c.waste[p]<1;
export function collectFungalFragment(c,a,g,target,until){
 if(a.material||a.cargo||a.carryingBrood!=null||!c.gardens.includes(g)||!reachable(c,a,g.p)||!positive(g.biomass)||!Number.isFinite(g.health)||g.health<0||g.health>1||!Number.isSafeInteger(target)||target<0||target>=c.n||c.isSurface(target)||!Number.isSafeInteger(until)||until<=c.tick)return false;
 const amount=Math.min(.8,g.biomass*.05);g.biomass-=amount;
 a.material={type:'fungus',amount,health:g.health,target,until};return amount
}
export function depositFungalFragment(c,a){
 const m=a.material;
 if(m?.type!=='fungus'||!positive(m.amount)||!reachable(c,a,m.target)||!suitableGardenCell(c,m.target)||m.until!=null&&c.tick>=m.until)return false;
 let g=c.gardens.find(g=>g.p===m.target);const created=!g;
 if(!g){g={p:m.target,biomass:0,substrate:0,health:m.health};c.gardens.push(g);c.stats.gardenSplits++}
 const amount=Math.max(0,Math.min(m.amount,100-g.biomass)),lost=m.amount-amount;
 g.biomass+=amount;c.stats.fungusMoved+=amount;
 if(lost>0){c.waste[g.p]+=lost;c.stats.fungusLostInTransit+=lost}
 c.observeInteraction?.('garden',a,g,amount);a.material=null;
 return {g,created,amount,lost}
}
export function depositLeaves(c,a,g){
 if(a.material?.type!=='leaves'||!positive(a.material.amount)||!g||!c.gardens.includes(g)||g.biomass<=.01||!reachable(c,a,g.p))return false;
 const amount=a.material.amount;g.substrate+=amount;c.observeInteraction?.('garden',a,g,amount);a.material=null;return amount
}
export function discardGardenMaterial(c,a){
 const m=a.material;if(!m||!['fungus','leaves'].includes(m.type))return false;
 c.waste[a.p]+=m.amount;if(m.type==='fungus')c.stats.fungusLostInTransit+=m.amount;
 a.material=null;return true
}
