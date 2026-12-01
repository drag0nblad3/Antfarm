import {allNests,allocateNestId} from './nest-registry.mjs';
// Only an encountered entrance is considered. Ownership bookkeeping is
// authoritative, not information available to distant agents.
export function vacantEntrance(c,p){
 for(const owner of c.world?.colonies??[c])for(const s of allNests(owner)){
  if(s.p!==p||s.abandonedAt==null||s.completed==null)continue;
  return {owner,s}
 }
 return null
}
export function reclaimNest(c,a,p){
 if(a.p!==p||!c.isSurface(p)||a.climbHeight>0||c.soil[p])return false;
 const found=vacantEntrance(c,p);if(!found)return false;
 const {owner,s}=found;
 // The founding record is still a compatibility anchor. Never transfer it.
 if(owner!==c&&(s.nestId===0||c.secondaryNests.length>=8))return false;
 const cells=new Set(s.cells);
 if(owner.ants.some(v=>(v.homeId??0)===s.nestId||cells.has(v.p)||v.nestJourney?.from===s.nestId||v.nestJourney?.to===s.nestId||v.secondaryWork?.p===p||v.satelliteDuty?.p===p||v.nestTransfer?.p===p)||owner.brood.some(b=>cells.has(b.p)))return false;
 if(s.cells.some(q=>c.occ[q]||c.moisture[q]>=.86)||s.cells.slice(0,5).some(q=>c.soil[q]))return false;
 if(owner!==c){
  // Food stores belong to their original biological systems. Leave them
  // untouched until resource ownership is generalized.
  if(owner.gardens.some(g=>cells.has(g.p))||owner.granaries.some(g=>cells.has(g.p)))return false;
  // Retain old IDs as historical provenance, allocate a fresh local ID.
  // Existing route memories to the old ID must be removed before validation.
  if(owner.ants.some(v=>v.nestRoutes?.some(r=>r.from===s.nestId||r.to===s.nestId)))return false;
  owner.secondaryNests=owner.secondaryNests.filter(v=>v!==s);
  s.previousOwner=owner.idBase;s.previousNestId=s.nestId;s.nestId=allocateNestId(c);
  c.secondaryNests.push(s)
 }
 delete s.abandonedAt;delete s.vacantSince;s.reoccupations=(s.reoccupations??0)+1;s.lastWork=c.tick;
 c.note('vacant nest reclaimed',p);return true
}
