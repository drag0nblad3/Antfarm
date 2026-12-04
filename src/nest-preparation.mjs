import {vacantEntrance,reclaimNest} from './nest-reoccupation.mjs';
import {allNests} from './nest-registry.mjs';
import {homeEntrance} from './nest-affiliation.mjs';
import {unloadSolidCargo,removeSoilGranule} from './cargo-logistics.mjs';
import {requestExterior} from './underground-fields.mjs';
// A quorum is a physical local encounter, not a global vote. Only recent,
// personally assessed candidates count, and each worker counts once.
import {assessNestSite} from './nest-sites.mjs';
import {rememberedStress} from './nest-scouting.mjs';
import {nestDistanceM} from './landscape.mjs';
import {registerSecondary,foreignProjectAt} from './secondary-nests.mjs';
const elapsed=(c,t)=>(c.tick-t)*c.bioMinutes;
const ground=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const direct=(c,a,p)=>a.nestObservations?.find(v=>v.p===p&&v.quality>=.32&&elapsed(c,v.tick)<=120);
const eligible=(c,a)=>c.landscape&&!a.queen&&!a.replete&&ground(c,a)&&!a.returning&&!!a.scout&&!a.cargo&&!a.material&&!a.tandemRole&&a.carryingBrood==null&&a.energy>.45&&a.water>.3&&a.injury<.25&&rememberedStress(c,a)>=.35&&!(a.danger?.kind==='retreat'&&a.danger.until>c.tick);
export function nestQuorumThreshold(c){
 const t=c.profile.settings;
 return t.tandem?2:t.fungus?4:3;
}
export function activeNestCommitment(c,a,p){
 const r=a.nestCommitment;
 return !!r&&r.p===p&&elapsed(c,r.tick)<45&&eligible(c,a)&&c.dist(a.p,p)<=1&&!!direct(c,a,p);
}
export function localNestQuorum(c,a,near,p=a.p){
 const ids=new Set();
 for(const b of [a,...near]){
  if(b.idBase!=null&&b.idBase!==c.idBase)continue;
  if(c.world&&c.world.ownerOf(b)!==c)continue;
  if(activeNestCommitment(c,b,p))ids.add(b.id);
 }
 return ids.size;
}
function updateTrace(a,old){
 const i=a.route.lastIndexOf(a.p);
 if(i>=0)a.route.length=i;else a.route.push(old);
 if(a.route.length>220)a.route.shift();
}
function finishPilot(c,a){
 const job=a.nestPilot;
 if(a.cargo!=='soil'||!ground(c,a)){delete a.nestPilot;return false}
 // The granule must leave the entrance. Never deposit it into the new shaft.
 if(a.p===job.p){
  const ns=c.neighbors(a.p).filter(q=>c.isSurface(q)&&!c.soil[q]&&!c.protectedCell(q));
  ns.sort((p,q)=>(c.alarm[p]??0)-(c.alarm[q]??0)||c.occ[p]-c.occ[q]||p-q);
  for(const q of ns){const old=a.p;if(c.move(a,q)){updateTrace(a,old);return true}}
  return true;
 }
 unloadSolidCargo(c,a);
 delete a.nestPilot;return true;
}
export function nestPreparationStep(c,a,near=[]){
 if(a.nestPilot)return finishPilot(c,a);
 if(!eligible(c,a)||c.dist(a.p,homeEntrance(c,a))<5)return false;
 const p=a.p,v=direct(c,a,p);
 // Existing entrances and their reserved shafts are handled by their own
 // construction/repair workflow, not by a new-nest pilot quorum.
 const vacant=vacantEntrance(c,p);
 if(!vacant&&(c.world?.colonies??[c]).some(o=>allNests(o).some(s=>s.p===p)))return false;
 if(!v)return false;
 const prev=a.nestCommitment;
 // A worker waits only once per personal assessment. A copied report or
 // repeatedly reading its own memory cannot renew that waiting interval.
 if((!prev||prev.p!==p||prev.observed!==v.tick)&&elapsed(c,v.tick)<=15){
  a.nestCommitment={p,tick:c.tick,observed:v.tick};c.stats.nestCommitments++;
 }
 if(!activeNestCommitment(c,a,p))return false;
 const site=assessNestSite(c,p);
 if(!site||site.quality<.32||site.water>.35||site.pressure>.25||c.alarm[p]>.5)return false;
 if(vacant){if(localNestQuorum(c,a,near,p)<nestQuorumThreshold(c))return true;return reclaimNest(c,a,p)}
 const [x,z]=c.xyz(p);
 if(site.provisional){if(localNestQuorum(c,a,near,p)<nestQuorumThreshold(c))return true;return requestExterior(c,p)}
 const below=c.id(x,z,1);
 if(c.soil[below]===255||!c.soil[below]||c.protectedCell(below)||foreignProjectAt(c,p)||foreignProjectAt(c,below)||(c.world?.colonies??[c]).some(o=>allNests(o).some(s=>s.cells.includes(below))))return false;
 if(localNestQuorum(c,a,near,p)<nestQuorumThreshold(c))return true;
 // First excavation phase: only the first cell below the candidate entrance.
 // Each successful action removes one real soil granule. The ordinary death
 // ledger still accounts for any worker lost while carrying that granule.
 if(!removeSoilGranule(c,a,below))return false;c.stats.nestQuorumDigs++;a.nestPilot={p};
 a.scout.goal=p;a.scout.nestVisit=true;
 if(!c.soil[below]){c.stats.nestPilotOpenings++;registerSecondary(c,p)}
return true;
}
// Deliberate inspections use the existing ground movement and route trace.
// They do not override drinking, defense, parasite avoidance or cargo work.
export function nestInspectionStep(c,a){
 const s=a.scout;
 if(!s?.nestVisit||!ground(c,a)||a.returning)return false;
 if(!eligible(c,a)||a.crop<.08||c.alarm[a.p]>.5||nestDistanceM(c,a.p,a)>c.rangeM||elapsed(c,s.started)>480||a.trip>220){
  delete s.nestVisit;return false;
 }
 if(a.p===s.goal){
  // The movement hook has already recorded the firsthand observation.
  // A completed visit returns to the original nest to share its report.
  delete s.nestVisit;a.returning=true;a.trailStrength=0;c.stats.nestInspectionReturns++;return true;
 }
 a.trip++;
 const old=a.p;c.walk(a,s.goal,false);
 if(a.p!==old){updateTrace(a,old);c.stats.nestInspectionSteps++}
 return true;
}
export function validNestPreparation(c,a){
 const r=a.nestCommitment,j=a.nestPilot;
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=c.tick;
 if(r!=null&&(!c.landscape||a.queen||!Number.isInteger(r.p)||!c.isSurface(r.p)||!tick(r.tick)||!tick(r.observed)||r.observed>r.tick))return false;
 return j==null||c.landscape&&!a.queen&&Number.isInteger(j.p)&&c.isSurface(j.p)&&ground(c,a)&&a.cargo==='soil';
}
