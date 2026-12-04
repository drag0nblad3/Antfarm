import {allNests} from './nest-registry.mjs';
// Observer bookkeeping, not a colony decision or a source of agent knowledge.
export function updateNestSuccession(c){
 if(!c.landscape||c.tick%24!==0)return;
 for(const s of allNests(c)){
  if(s.completed==null)continue;
  const cells=new Set(s.cells);
  const occupied=c.ants.some(a=>(a.homeId??0)===s.nestId||cells.has(a.p)||a.nestJourney?.from===s.nestId)||c.brood.some(b=>cells.has(b.p));
  if(occupied){
   if(s.abandonedAt!=null){c.note('nest reoccupied',s.p);s.reoccupations=(s.reoccupations??0)+1}
   delete s.vacantSince;delete s.abandonedAt;continue
  }
  s.vacantSince??=c.tick;
  if(s.abandonedAt==null&&(c.tick-s.vacantSince)*c.bioMinutes>=3*1440){s.abandonedAt=c.tick;c.note('nest abandoned',s.p)}
  if(s.abandonedAt==null||c.tick%96!==0)continue;
  // A foreign visitor or dependent brood is physical occupancy too. Do not
  // accelerate collapse around inhabitants merely because they lack ownership.
  if((c.world?.colonies??[c]).some(o=>o!==c&&(o.ants.some(a=>cells.has(a.p))||o.brood.some(b=>cells.has(b.p)))))continue;
  // Rain can return real mound soil to a vacant shaft, preserving mass.
  if(c.mound?.[s.p]>0&&c.moisture[s.p]>.8){const [x,z]=c.xyz(s.p),q=c.id(x,z,1);if(s.cells.includes(q)&&!c.soil[q]&&!c.occ[q]&&!c.protectedCell(q)){c.mound[s.p]--;c.soil[q]++;c.clearSignals(q);c.stats.settled++;s.decayGranules=(s.decayGranules??0)+1;continue}}
  // Only transfer existing overhead soil into a real empty cavity.
  // Ordinary settling checks occupancy, protected resources and support.
  const start=Math.floor(c.tick/96)%s.cells.length;
  for(let i=0;i<s.cells.length;i++){
   const q=s.cells[(start+i)%s.cells.length];
   if(c.soil[q]||c.occ[q]||!(c.moisture[q]>=.72))continue;
   const [x,z,y]=c.xyz(q);if(y<2)continue;
   const above=c.id(x,z,y-1);
   if(above!=null&&c.settleGranule(above)){s.decayGranules=(s.decayGranules??0)+1;break}
  }
 }
}
export function validSuccession(c,s){
 const tick=t=>Number.isSafeInteger(t)&&t>=s.completed&&t<=c.tick;
 return (s.vacantSince==null||s.completed!=null&&tick(s.vacantSince))&&(s.abandonedAt==null||s.vacantSince!=null&&tick(s.abandonedAt)&&s.abandonedAt>=s.vacantSince)&&(s.claimedAt==null||s.completed!=null&&tick(s.claimedAt))&&(s.previousOwner==null||Number.isSafeInteger(s.previousOwner)&&s.previousOwner>=0&&Number.isSafeInteger(s.previousNestId)&&s.previousNestId>0)&&(s.reoccupations==null||Number.isSafeInteger(s.reoccupations)&&s.reoccupations>=0)&&(s.decayGranules==null||Number.isSafeInteger(s.decayGranules)&&s.decayGranules>=0)
}
