import {secondaryNurseryCell} from './secondary-nests.mjs';
import {collectFungalFragment,depositFungalFragment,depositLeaves,discardGardenMaterial,suitableGardenCell} from './resource-storage.mjs';
// A satellite garden begins with real donor biomass; no automatic inoculation.
import {rememberedStress} from './nest-scouting.mjs';
export const localGarden=(c,s,a)=>c.gardens.find(g=>s.cells.includes(g.p)&&g.biomass>.01&&c.dist(a.p,g.p)<=1);
export {suitableGardenCell};
export function collectSatelliteInoculum(c,a,s){
 if(!c.profile.settings.fungus||a.material||a.cargo||a.queen||a.replete||a.energy<.65||a.crop<.25||a.water<.5||a.injury>.2||rememberedStress(c,a)<.45)return false;
 // Demand is based on the donor the worker can touch, not colony-wide stock.
 const g=c.gardens.find(g=>!s.cells.includes(g.p)&&c.dist(a.p,g.p)<=1&&g.biomass>=4&&g.health>=.4);
 if(!g||(g.health>.65&&g.biomass<12))return false;
 const amount=collectFungalFragment(c,a,g,secondaryNurseryCell(s),c.tick+Math.ceil(720/c.bioMinutes));
 if(!amount)return false;c.stats.satelliteFungusPicked+=amount;return true
}
export function depositSatelliteGarden(c,a,s){
 const m=a.material;
 if(!m||!s.cells.includes(a.p))return false;
 if(m.type==='fungus'){
  if(!s.cells.includes(m.target)||c.dist(a.p,m.target)>1||!suitableGardenCell(c,m.target)||c.tick>=m.until)return false;
  const result=depositFungalFragment(c,a);if(!result)return false;
  if(result.created){c.stats.satelliteGardensFounded++;c.note('satellite fungal garden established',result.g.p)}
  c.stats.satelliteFungusDelivered+=result.amount;return true
 }
 if(m.type==='leaves'){
  const g=localGarden(c,s,a);if(!g)return false;
  const amount=depositLeaves(c,a,g);if(!amount)return false;c.stats.satelliteLeafDelivered+=amount;return true
 }
 return false
}
export function discardSatelliteMaterial(c,a){
 return discardGardenMaterial(c,a)
}
