import {nestHomes} from './nest-affiliation.mjs';
import {foodOdor,surfaceWind} from './local-odor.mjs';
// Observational metrics only. These measurements are never supplied to workers.
export function forageDiagnostics(c){
 const inventory={},reachable={},sensed={},airborne={};const wind=surfaceWind(c);
 const homes=nestHomes(c).map(h=>c.xyz(h.entrance));
 const surfaceWorkers=c.ants.filter(a=>!a.queen&&c.isSurface(a.p));
 const returning=c.ants.filter(a=>!a.queen&&a.returning);
 let farthest=0;
 for(const f of c.food){
  inventory[f.type]=(inventory[f.type]??0)+f.amount;
  const [x,z]=c.xyz(f.p),dist=Math.min(...homes.map(([ex,ez])=>Math.hypot(x-ex,z-ez)))*(c.surfaceScaleM??1);
  farthest=Math.max(farthest,dist);
  if(dist<=c.rangeM)reachable[f.type]=(reachable[f.type]??0)+f.amount;
  if(surfaceWorkers.some(a=>c.dist(a.p,f.p)<=4))sensed[f.type]=(sensed[f.type]??0)+f.amount;
  if(surfaceWorkers.some(a=>foodOdor(c,a.p,f,wind)>=.018))airborne[f.type]=(airborne[f.type]??0)+f.amount;
 }
 const sum=(items,key)=>items.reduce((n,a)=>n+(a[key]??0),0);
 const q=c.ants.find(a=>a.queen);
 return {inventory,withinNominalRange:reachable,currentSensoryReach:sensed,airborneCueReach:airborne,wind,farthestResourceM:farthest,
  outdoorWorkers:surfaceWorkers.length,returningWorkers:returning.length,deliveringWorkers:returning.filter(a=>a.delivery).length,
  outdoorCrop:sum(surfaceWorkers,'crop'),returningCrop:sum(returning,'crop'),nestCrop:sum(c.ants.filter(a=>!c.isSurface(a.p)),'crop'),
  queenNearbyWorkers:q?c.ants.filter(a=>!a.queen&&c.dist(a.p,q.p)<=1).length:0,
  queenNearbyCrop:q?sum(c.ants.filter(a=>!a.queen&&c.dist(a.p,q.p)<=1),'crop'):0,
  seedReserve:c.granaries.reduce((s,g)=>s+g.amount,0),fungalBiomass:c.gardens.reduce((s,g)=>s+g.biomass,0),
  meanDeliveryTicks:c.stats.deliveryTicks/Math.max(1,c.stats.deliveryRuns)};
}
