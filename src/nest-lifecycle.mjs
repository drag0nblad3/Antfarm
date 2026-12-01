// Passive lifecycle accounting; never assigns work or relocates inhabitants.
import {allNests} from './nest-registry.mjs';
export const ABANDONMENT_MINUTES=2880;
const elapsed=(c,t)=>(c.tick-t)*c.bioMinutes;
export function nestStatus(s){return s.completed==null?'building':s.abandonedSince!=null?'abandoned':s.vacantSince!=null?'vacant':'occupied'}
export function updateNestLifecycle(c){
 if(!c.landscape)return;
 // Hourly sampling (including coarse simulation time steps).
 const cadence=Math.max(1,Math.round(60/c.bioMinutes));
 if(c.tick%cadence!==0)return;
 for(const s of allNests(c)){
  if(s.completed==null)continue;
  const cells=new Set(s.cells);
  const affiliated=c.ants.some(a=>(a.homeId??0)===s.nestId||a.satelliteDuty?.p===s.p||a.secondaryWork?.p===s.p);
  const present=c.ants.some(a=>cells.has(a.p)&&!a.nestJourney)||c.brood.some(b=>cells.has(b.p)&&!c.ants.some(a=>a.carryingBrood===b.id));
  if(affiliated||present){
   if(s.abandonedSince!=null){c.stats.nestReoccupations++;c.note('abandoned nest reoccupied',s.p)}
   delete s.vacantSince;delete s.abandonedSince;continue
  }
  if(s.vacantSince==null){s.vacantSince=c.tick;c.stats.nestVacancies++}
  if(s.abandonedSince==null&&elapsed(c,s.vacantSince)>=ABANDONMENT_MINUTES){
   s.abandonedSince=c.tick;c.stats.nestAbandonments++;c.note('nest abandoned',s.p)
  }
 }
}
// Only actual soil above an empty cavity can settle. A deterministic
// time/position sample avoids changing the agents' random decision stream.
export function deteriorateVacantNests(c){
 if(!c.landscape)return;
 const cadence=Math.max(1,Math.round(360/c.bioMinutes));
 if(c.tick%cadence!==0)return;
 for(const s of allNests(c)){
  if(s.abandonedSince==null||!s.cells.length)continue;
  const i=(Math.imul(s.nestId+1,2654435761)^Math.imul(Math.floor(c.tick/cadence),1597334677)^c.terrainSeed)>>>0;
  for(let k=0;k<Math.min(8,s.cells.length);k++){
   const q=s.cells[(i+k)%s.cells.length];if(c.soil[q]||c.occ[q]||c.protectedCell(q))continue;
   const [x,z,y]=c.xyz(q);
   // Spoil can wash back into an unmaintained entrance. Move one existing
   // surface mound granule into the empty shaft; never create soil.
   if(y===1&&c.dist(q,s.p)===1&&c.mound[s.p]>0&&c.moisture[s.p]>.8){
    c.mound[s.p]--;c.soil[q]++;c.clearSignals(q);c.stats.settled++;c.stats.nestDecaySettles++;break
   }
   if(y<=1)continue;
   const p=c.id(x,z,y-1);
   if(p==null||!c.soil[p]||c.soil[p]===255||c.moisture[p]<.65)continue;
   // A wetter ceiling has a greater chance of failure. No forced settling
   // through occupied cells, stores, rock, or empty air.
   const chance=Math.min(.85,(c.moisture[p]-.65)*2.5);
   const roll=((Math.imul(i+k+1,2246822519)>>>0)%1000)/1000;
   if(roll<chance&&c.settleGranule(p,true)){c.stats.nestDecaySettles++;break}
  }
 }
}
export function nestLifecycleMetrics(c){
 return allNests(c).map(s=>{const cells=new Set(s.cells);return {id:s.nestId,p:s.p,state:nestStatus(s),vacantSince:s.vacantSince??null,abandonedSince:s.abandonedSince??null,open:s.cells.filter(p=>!c.soil[p]).length,total:s.cells.length,affiliated:c.ants.filter(a=>(a.homeId??0)===s.nestId).length,adults:c.ants.filter(a=>cells.has(a.p)).length,queen:c.ants.some(a=>a.queen&&cells.has(a.p)),brood:c.brood.filter(b=>cells.has(b.p)).length}})
}
export function validNestLifecycle(c,s){
 const tick=t=>Number.isSafeInteger(t)&&t>=s.created&&t<=c.tick;
 return (s.vacantSince==null||s.completed!=null&&tick(s.vacantSince))&&(s.abandonedSince==null||s.vacantSince!=null&&tick(s.abandonedSince)&&s.abandonedSince>=s.vacantSince&&(s.abandonedSince-s.vacantSince)*c.bioMinutes>=ABANDONMENT_MINUTES)
}
