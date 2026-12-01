// Mechanical cargo accounting shared by ordinary and satellite tasks. Policy
// (where to travel and when to dump) remains with the individual worker.
export function unloadSolidCargo(c,a){
 if(!c.isSurface(a.p)||!a.cargo)return false;
 if(a.cargo==='soil'){c.mound[a.p]++;c.stats.dumpedSoil++}
 else{
  c.waste[a.p]+=a.wasteLoad??1;
  if(a.cargo==='infectedWaste')c.pathogen[a.p]=c.clamp(c.pathogen[a.p]+.1);
  c.stats.wasteRemoved++
 }
 delete a.wasteLoad;c.observeInteraction?.('dump',a);a.cargo=null;return true
}
export function pickupBrood(c,a,b){
 if(!b||a.carryingBrood!=null||a.cargo||a.material||c.dist(a.p,b.p)>1||c.ants.some(v=>v.carryingBrood===b.id))return false;
 a.carryingBrood=b.id;a.broodCarrySteps=0;c.moveBrood(b,a.p);c.observeInteraction?.('carryBrood',a,b);return true
}
export function followCarriedBrood(c,a,b,previous){
 if(a.p===previous)return false;
 if(b.p!==a.p)c.moveBrood(b,a.p);return true
}
// Movement can be preempted by defense, drinking or parasite behavior.
// Keep the load attached even when a different worker policy moves it.
export function syncBroodCargo(c,a){
 if(a.carryingBrood==null)return;
 const b=c.brood.find(b=>b.id===a.carryingBrood);
 if(b&&b.p!==a.p)c.moveBrood(b,a.p)
}
export function dropCarriedBrood(c,a,b){
 if(b){c.moveBrood(b,a.p);c.observeInteraction?.('dropBrood',a,b)}
 a.carryingBrood=null
}
// A larva can die during the brood phase after its carrier has acted.
// Clear the dangling assignment at that phase boundary, not one tick later.
// Historical checkpoints may contain this exact transient state.
export function clearLostBrood(c){
 const carriers=c.ants.filter(a=>a.carryingBrood!=null);
 if(!carriers.length)return;
 const live=new Set(c.brood.map(b=>b.id));
 for(const a of carriers)if(!live.has(a.carryingBrood)){
  a.carryingBrood=null;
  if(a.nestJourney?.brood!=null){delete a.nestJourney.brood;delete a.nestJourney.target;a.nestJourney.phase='return';c.stats.secondaryBroodAborted++}
  if(a.nestTransfer){delete a.nestTransfer;c.stats.secondaryBroodAborted++;a.returning=c.isSurface(a.p);a.trailStrength=0;a.task=a.returning?'forage':'nurse';a.decision=c.tick+8}
 }
}
export function validBroodCargo(c){
 const carriers=c.ants.filter(a=>a.carryingBrood!=null);
 if(!carriers.length)return true;
 const brood=new Map(c.brood.map(b=>[b.id,b])),seen=new Set();
 for(const a of carriers){
  const b=brood.get(a.carryingBrood);
  if(!b||b.p!==a.p||seen.has(b.id)||a.queen||a.cargo||a.material||a.satelliteDuty||a.secondaryWork)return false;
  seen.add(b.id)
 }
 return true
}

// Same physical excavation operation for an ordinary home, a pilot shaft,
// or a temporary construction assignment. Callers choose the site.
export function removeSoilGranule(c,a,q){
 if(!Number.isSafeInteger(q)||q<0||q>=c.n||c.isSurface(q)||c.dist(a.p,q)!==1||!c.soil[q]||c.soil[q]===255||a.cargo||a.material||a.carryingBrood!=null||c.protectedCell(q))return false;
 c.soil[q]--;c.stats.dug++;a.cargo='soil';c.digScent[q]+=1;for(const p of c.neighbors(q))c.digScent[p]+=.25;
 c.observeInteraction?.('dig',a,{p:q});return true
}
