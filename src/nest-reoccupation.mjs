import {allNests,allocateNestId} from './nest-registry.mjs';
import {inspectExistingShaft} from './nest-sites.mjs';
import {validSurfacePath} from './nest-routes.mjs';
// Ownership bookkeeping authorizes an encountered claim; it is not a map
// of abandoned nests supplied to the scouts.
export function vacantEntrance(c,p){
 for(const owner of c.world?.colonies??[c])for(const s of allNests(owner)){
  if(s.p!==p||s.abandonedAt==null||s.completed==null)continue;
  if(s.claimedAt!=null&&(c.tick-s.claimedAt)*c.bioMinutes<1440)continue;
  return {owner,s}
 }
 return null
}
function invalidateOldReferences(owner,s){
 for(const v of owner.ants){
  if(v.homeRoutes)v.homeRoutes=v.homeRoutes.filter(r=>r.from!==s.nestId&&r.to!==s.nestId);
  if(v.homeRouteTrace?.from===s.nestId)delete v.homeRouteTrace;
  if(v.nestLink?.p===s.p)delete v.nestLink;
  if(v.nestLinkTrace?.path?.[0]===s.p)delete v.nestLinkTrace;
  if(v.nurseryObservation?.p===s.p)delete v.nurseryObservation;
  if(v.nurseryReport?.p===s.p)delete v.nurseryReport;
 }
}
function rememberClaimRoute(c,a,s){
 const trace=a.homeRouteTrace;
 if(!trace)return;
 const from=allNests(c).find(v=>v.nestId===trace.from);
 if(!from||from===s||!validSurfacePath(c,trace.path,{from:from.p,to:s.p}))return;
 const old=(a.homeRoutes??[]).filter(r=>!((r.from===from.nestId&&r.to===s.nestId)||(r.to===from.nestId&&r.from===s.nestId)));
 a.homeRoutes=[...old,{from:from.nestId,to:s.nestId,path:[...trace.path],source:a.id,tick:c.tick}].slice(-6);
 delete a.homeRouteTrace
}
// This operation is called only after the local scout quorum has succeeded.
// A claim does not populate a nest or conjure a route or food.
export function reclaimNest(c,a,p){
 if(a.p!==p||!c.isSurface(p)||a.climbHeight>0||c.soil[p])return false;
 const found=vacantEntrance(c,p);if(!found)return false;
 const {owner,s}=found;
 if(owner!==c&&(s.nestId===0||c.secondaryNests.length>=8))return false;
 const cells=new Set(s.cells),shaft=inspectExistingShaft(c,p);
 if(!shaft||shaft.wet>=.86||shaft.pathogen>.35||shaft.occupied)return false;
 if(owner.ants.some(v=>(v.homeId??0)===s.nestId||cells.has(v.p)||v.nestJourney?.from===s.nestId||v.nestJourney?.to===s.nestId||v.secondaryWork?.p===p||v.satelliteDuty?.p===p||v.nestTransfer?.p===p||v.nestPilot?.p===p||v.material?.type==='fungus'&&cells.has(v.material.target))||owner.brood.some(b=>cells.has(b.p)))return false;
 if(s.cells.some(q=>c.occ[q])||c.soil[s.nursery]||c.moisture[s.nursery]>=.86)return false;
 // The nursery must be connected to the shaft. Deteriorated extensions
 // remain as actual reservations; they need not all be dry or excavated.
 const seen=new Set([p]),queue=[p];
 for(let i=0;i<queue.length&&!seen.has(s.nursery);i++)for(const q of c.neighbors(queue[i]))if(cells.has(q)&&!seen.has(q)&&!c.soil[q]&&c.moisture[q]<.86&&c.pathogen[q]<=.5){seen.add(q);queue.push(q)}
 if(!seen.has(s.nursery))return false;
 if(owner!==c){
  // Transfer actual stores in place, never duplicate or replenish them.
  // Incompatible species cannot use stores for which they lack the trait.
  const seeds=owner.granaries.filter(g=>cells.has(g.p)),fungus=owner.gardens.filter(g=>cells.has(g.p));
  if(seeds.some(g=>c.granaries.some(h=>h.p===g.p))||fungus.some(g=>c.gardens.some(h=>h.p===g.p)))return false;
  invalidateOldReferences(owner,s);
  owner.granaries=owner.granaries.filter(g=>!cells.has(g.p));c.granaries.push(...seeds);
  owner.gardens=owner.gardens.filter(g=>!cells.has(g.p));c.gardens.push(...fungus);
  owner.secondaryNests=owner.secondaryNests.filter(v=>v!==s);
  s.previousOwner=owner.idBase;s.previousNestId=s.nestId;s.nestId=allocateNestId(c);
  c.secondaryNests.push(s);
 }
 s.claimedAt=c.tick;s.lastWork=c.tick;
 rememberClaimRoute(c,a,s);
 c.note('vacant nest claimed',p);return true
}
