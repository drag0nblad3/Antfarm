// A satellite garden begins with real donor biomass; no automatic inoculation.
import {rememberedStress} from './nest-scouting.mjs';
export const localGarden=(c,s,a)=>c.gardens.find(g=>s.cells.includes(g.p)&&g.biomass>.01&&c.dist(a.p,g.p)<=1);
export function suitableGardenCell(c,p){return !c.isSurface(p)&&!c.soil[p]&&c.moisture[p]>.28&&c.moisture[p]<.85&&c.pathogen[p]<.35&&c.waste[p]<1}
export function collectSatelliteInoculum(c,a,s){
 if(!c.profile.settings.fungus||a.material||a.cargo||a.queen||a.replete||a.energy<.65||a.crop<.25||a.water<.5||a.injury>.2||rememberedStress(c,a)<.45)return false;
 // Demand is based on the donor the worker can touch, not colony-wide stock.
 const g=c.gardens.find(g=>!s.cells.includes(g.p)&&c.dist(a.p,g.p)<=1&&g.biomass>=4&&g.health>=.4);
 if(!g||(g.health>.65&&g.biomass<12))return false;
 const amount=Math.min(.8,g.biomass*.05);g.biomass-=amount;
 a.material={type:'fungus',amount,health:g.health,target:s.cells.at(-1),until:c.tick+Math.ceil(720/c.bioMinutes)};
 c.stats.satelliteFungusPicked+=amount;return true
}
export function depositSatelliteGarden(c,a,s){
 const m=a.material;
 if(!m||!s.cells.includes(a.p))return false;
 if(m.type==='fungus'){
  if(!s.cells.includes(m.target)||c.dist(a.p,m.target)>1||!suitableGardenCell(c,m.target)||c.tick>=m.until)return false;
  let g=c.gardens.find(g=>g.p===m.target);
  if(!g){g={p:m.target,biomass:0,substrate:0,health:m.health};c.gardens.push(g);c.stats.gardenSplits++;c.stats.satelliteGardensFounded++;c.note('satellite fungal garden established',g.p)}
  const q=Math.min(m.amount,100-g.biomass),lost=m.amount-q;
  g.biomass+=q;c.stats.fungusMoved+=q;c.stats.satelliteFungusDelivered+=q;
  if(lost>0){c.waste[a.p]+=lost;c.stats.fungusLostInTransit+=lost}
  a.material=null;c.observeInteraction?.('garden',a,g,q);return true
 }
 if(m.type==='leaves'){
  const g=localGarden(c,s,a);if(!g)return false;
  g.substrate+=m.amount;c.stats.satelliteLeafDelivered+=m.amount;a.material=null;c.observeInteraction?.('garden',a,g,m.amount);return true
 }
 return false
}
export function discardSatelliteMaterial(c,a){
 const m=a.material;if(!m||!['fungus','leaves'].includes(m.type))return;
 c.waste[a.p]+=m.amount;
 if(m.type==='fungus')c.stats.fungusLostInTransit+=m.amount;
 a.material=null
}
