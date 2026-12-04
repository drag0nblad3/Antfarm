import {allNests} from './nest-registry.mjs';
import {startSatelliteMaintenance,satelliteMaintenanceStep,validSatelliteMaintenance} from './satellite-maintenance.mjs';
import {secondaryNurseryCell} from './secondary-nests.mjs';
import {observeNursery} from './nursery-observation.mjs';
import {rememberedStress} from './nest-scouting.mjs';
import {unloadSolidCargo} from './cargo-logistics.mjs';
// Secondary nursery duty is an individual, revocable assignment. Food stays
// in real workers' crops/protein stores; no satellite inventory is created.
import {secondaryReady,secondaryLocalStep} from './secondary-nests.mjs';
import {assessNestSite} from './nest-sites.mjs';
import {localSanitation} from './social-immunity.mjs';
import {validSurfacePath} from './nest-routes.mjs';
import {collectSatelliteInoculum,depositSatelliteGarden,discardSatelliteMaterial,localGarden} from './satellite-garden.mjs';
import {startSatelliteForage,satelliteForageStep,storeSatelliteSeeds,validSatelliteForage} from './satellite-foraging.mjs';
const age=(c,t)=>(c.tick-t)*c.bioMinutes;
const ground=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const siteAt=(c,p)=>c.secondaryNests.find(s=>s.p===p);
const pathValid=(c,p,path)=>validSurfacePath(c,path,{from:c.entrance,to:p});
const atSite=(s,a)=>s.cells.includes(a.p);
const safeCell=(c,p)=>!c.soil[p]&&c.moisture[p]<.86&&c.pathogen[p]<.5&&c.alarm[p]<.65;
function entranceSafe(c,s){
 const v=assessNestSite(c,s.p);return !!v&&v.water<=.35&&v.pressure<=.25&&c.alarm[s.p]<=.5&&secondaryReady(c,s);
}
function routeMove(c,a,j,forward){
 const i=j.path.indexOf(a.p);
 const q=i<0?c.neighbors(a.p).find(q=>j.path.includes(q)&&!c.soil[q]&&c.isSurface(q)):j.path[i+(forward?1:-1)];
 if(q==null||c.soil[q]||c.alarm[q]>.8){j.blocked++;return false}
 if(!c.move(a,q)){j.blocked++;return false}
 j.blocked=0;c.stats.satelliteRouteSteps++;return true;
}
function transition(c,j,phase){j.phase=phase;j.since=c.tick;j.blocked=0}
function finish(c,a,aborted=false){
 if(a.material?.type==='fungus'||a.material?.type==='leaves')discardSatelliteMaterial(c,a);
 delete a.satelliteDuty;
 a.trailStrength=0;a.returning=c.isSurface(a.p);a.task=a.returning?'forage':'idle';a.decision=c.tick;
 if(aborted)c.stats.satelliteDepartures++;
}
function arrived(c,a,j){
 transition(c,j,'resident');a.task='nurse';a.returning=false;
 if(j.cleaning){delete j.cleaning;c.stats.satelliteCleanReturns++}else if(j.localReturn){delete j.localReturn}else if(j.inoculum){delete j.inoculum;c.stats.satelliteResidents++}else if(j.settler){delete j.settler;c.stats.satelliteResidents++;c.stats.satelliteSettled++}else c.stats.satelliteSupplyArrivals++;
}
function abandonSurface(c,a){
 // Resume ordinary learned/home return if the duty path is unusable.
 a.route=[];finish(c,a,true);
}
function beginReturn(c,a,j,retire=false){
 if(retire)j.retire=true;
 transition(c,j,'home');a.returning=true;a.trailStrength=0;a.task='forage';
}
export function satelliteDutyStep(c,a,near=[],broodNear=[],existingOnly=false){
 let j=a.satelliteDuty,s=j&&siteAt(c,j.p);
 if(!j){
  if(existingOnly||!c.landscape||a.queen||a.replete||c.isSurface(a.p)||a.cargo||a.material||a.nestTransfer||a.secondaryWork||a.tandemRole||a.carryingBrood!=null||a.energy<.45||a.water<.35||a.injury>.2)return false;
  s=c.secondaryNests.find(v=>atSite(v,a));
  const l=a.nestLink;
  if(!s&&l&&c.profile.settings.fungus&&a.task==='nurse'&&age(c,l.tick)<1440&&(c.tick+a.id)%24===0){
   const dest=siteAt(c,l.p);
   if(dest&&pathValid(c,dest.p,l.path)&&collectSatelliteInoculum(c,a,dest)){
    a.satelliteDuty={p:dest.p,path:[...l.path],phase:'outbound',since:c.tick,blocked:0,retire:false,inoculum:true};a.task='forage';a.returning=false;a.trailStrength=0;return true
   }
  }
  // A stressed worker with a recently learned link can volunteer for a
  // prospective nursery shift before dependent brood is moved. No colony
  // population quota or remote count of residents drives this decision.
  if(!s&&l&&a.task==='nurse'&&age(c,l.tick)<720&&rememberedStress(c,a)>=.5&&a.energy>.65&&a.water>.55&&a.crop>.45&&(c.tick+a.id)%48===0&&near.filter(b=>b!==a&&!b.queen&&b.energy>.45&&!b.satelliteDuty&&!b.nestTransfer&&c.dist(a.p,b.p)<=1).length>=2){
   const dest=siteAt(c,l.p);
   if(dest&&pathValid(c,dest.p,l.path)){a.satelliteDuty={p:dest.p,path:[...l.path],phase:'outbound',since:c.tick,blocked:0,retire:false,settler:true};a.task='forage';a.returning=false;a.trailStrength=0;c.stats.satelliteSettlementTrips++;return true}
  }
  if(!s||!l||l.p!==s.p||!pathValid(c,s.p,l.path)||!safeCell(c,a.p)||!broodNear.some(b=>s.cells.includes(b.p))&&!localGarden(c,s,a))return false;
  // A local nurse can stay; seeing another two nurses is enough to leave.
  if(near.filter(b=>b.satelliteDuty?.p===s.p&&b.satelliteDuty.phase==='resident'&&b.injury<1).length>=2)return false;
  j=a.satelliteDuty={p:s.p,path:[...l.path],phase:'resident',since:c.tick,blocked:0,retire:false};
  a.task='nurse';a.returning=false;a.trailStrength=0;c.stats.satelliteResidents++;
 }
 if(!s){finish(c,a,true);return false}
 if(a.material?.type==='fungus'&&c.tick>=a.material.until){discardSatelliteMaterial(c,a);beginReturn(c,a,j,true);return true}
 if(j.phase==='maintenance')return satelliteMaintenanceStep(c,a,s,j);
 if(j.phase==='localForage')return satelliteForageStep(c,a,s,j);
 if(j.phase==='resident'){
  if(!atSite(s,a)){beginReturn(c,a,j,true);return true}
  const brood=broodNear.filter(b=>s.cells.includes(b.p)),garden=localGarden(c,s,a);
  if(!safeCell(c,a.p)||a.injury>.35||a.energy<.3||a.water<.22){beginReturn(c,a,j,true);return true}
  observeNursery(c,a,s,near,broodNear);
  if(garden){
   garden.health=Math.min(1,garden.health+.001);c.stats.gardenTends++;
   if(garden.substrate<Math.max(.5,garden.biomass*.4)&&(c.tick+a.id)%12===0&&startSatelliteForage(c,a,s,j,near,brood,'leaves'))return true
  }
  if((a.crop<.36||brood.some(b=>b.stage==='larva'&&b.nutrition<.8)&&a.protein<.2)&&(c.tick+a.id)%12===0&&startSatelliteForage(c,a,s,j,near,brood))return true;
  if(a.crop<.18||a.energy<.5||a.water<.4||brood.some(b=>b.stage==='larva'&&b.nutrition<.7)&&a.protein<.12){
   if(startSatelliteForage(c,a,s,j,near,brood))return true;
   j.needProtein=brood.some(b=>b.stage==='larva'&&b.nutrition<.7)&&a.protein<.12;
   // Do not strand dependent brood for routine replenishment. Critical
   // dehydration/energy thresholds above still permit self-preserving retreat.
   if(brood.some(b=>b.stage==='egg'||b.stage==='larva')&&!near.some(b=>b.satelliteDuty?.p===s.p&&b.satelliteDuty.phase==='resident'&&b.energy>.35&&b.water>.25&&b.injury<.5)){a.task='nurse';a.returning=false;c.stats.satelliteCareDelays++;return true}
   beginReturn(c,a,j);c.stats.satelliteSupplyTrips++;return true
  }
  a.task='nurse';a.returning=false;
  if(!brood.length&&!garden){
   const q=secondaryNurseryCell(s);
   if(a.p!==q&&safeCell(c,q)){secondaryLocalStep(c,a,s,q);return true}
   if(age(c,j.since)>180){beginReturn(c,a,j,true);return true}
  }else j.since=c.tick;
  // Ordinary feed() already performs local food exchange and larval feeding.
  // A resident stays with the nursery rather than being forced to exit.
  if(localSanitation(c,a,near)){
   if(a.cargo==='infectedWaste'){j.cleaning=true;transition(c,j,'refuse');c.stats.satelliteWasteTrips++}
   return true
  }
  if(startSatelliteMaintenance(c,a,s,j,near,brood))return true;
  c.stats.satelliteNurseTicks++;return true
 }
 if(j.phase==='refuse'){
  // Keep the real load until a surface dump is reached. A collapsed shaft
  // can strand the carrier; neither waste nor the worker is teleported.
  if(atSite(s,a)){if(!secondaryLocalStep(c,a,s,s.p))j.blocked++;return true}
  if(!ground(c,a)){finish(c,a,true);return false}
  if(c.dist(a.p,s.p)>=3&&c.dist(a.p,c.entrance)>2&&!c.protectedCell(a.p)){
   const q=a.wasteLoad??1;if(!unloadSolidCargo(c,a))return true;
   c.stats.satelliteWasteDumped+=q;
   if(a.energy<.4||a.water<.25){delete j.cleaning;beginReturn(c,a,j,true)}else transition(c,j,'outbound');
   return true
  }
  if(!routeMove(c,a,j,false)&&j.blocked>=12)abandonSurface(c,a);
  return true
 }
 if(j.phase==='home'){
  if(atSite(s,a)){
   if(!secondaryLocalStep(c,a,s,s.p))j.blocked++;
   return true
  }
  if(ground(c,a)){
   if(a.p===c.entrance){
    const [x,z]=c.xyz(a.p);if(c.move(a,c.id(x,z,1))){transition(c,j,'resupply');a.returning=false;a.task='idle'}return true
   }
   if(!routeMove(c,a,j,false)&&j.blocked>=12)abandonSurface(c,a);
   return true
  }
  // Reached original nest through an adjacent move, never a teleport.
  transition(c,j,'resupply');a.returning=false;a.task='idle';return true
 }
 if(j.phase==='resupply'){
  if(a.material){finish(c,a,true);return true}
  if(j.retire){finish(c,a,true);return true}
  if(ground(c,a)){beginReturn(c,a,j);return true}
  if(a.energy>.65&&a.water>.45&&a.crop>.48&&(!j.needProtein||a.protein>=.12)){
   transition(c,j,'outbound');a.returning=false;a.task='forage';return true
  }
  if(age(c,j.since)>360||a.energy<.22||a.water<.15){finish(c,a,true);return true}
  // Contact feeding at the original nest uses the ordinary food economy.
  const donor=near.find(b=>b.energy>.55&&(b.crop>a.crop+.15||j.needProtein&&b.protein>a.protein+.15));
  if(!donor&&c.dist(a.p,c.queenCell)>2)c.walk(a,c.queenCell);
  return true
 }
 if(j.phase==='outbound'){
  if(a.energy<.4||a.water<.25||a.injury>.35||age(c,j.since)>480){
   beginReturn(c,a,j,true);return true
  }
  if(atSite(s,a)){transition(c,j,'deliver');a.task='nurse';return true}
  if(!ground(c,a)){const origin=allNests(c).find(s=>s.p===c.entrance);if(!origin||!secondaryLocalStep(c,a,origin,c.entrance))c.walk(a,c.entrance);return true}
  if(a.p===s.p){
   if(!entranceSafe(c,s)){beginReturn(c,a,j,true);return true}
   if(c.move(a,s.cells[0])){transition(c,j,'deliver');a.task='nurse'}
   return true
  }
  if(!routeMove(c,a,j,true)&&j.blocked>=12)beginReturn(c,a,j,true);
  return true
 }
 if(j.phase==='deliver'){
  if(!atSite(s,a)||!safeCell(c,a.p)||a.energy<.3||a.water<.2||age(c,j.since)>120){beginReturn(c,a,j,true);return true}
  if(a.material?.type==='seeds'&&storeSatelliteSeeds(c,a,s))return true;
  if((a.material?.type==='fungus'||a.material?.type==='leaves')&&depositSatelliteGarden(c,a,s))return true;
  const q=secondaryNurseryCell(s);
  if(a.p!==q){secondaryLocalStep(c,a,s,q);return true}
  if(a.material){beginReturn(c,a,j,true);return true}
  arrived(c,a,j);return true
 }
 return false
}
// Called only from actual ordinary trophallaxis / protein transfer; this
// measures movement of food, never adds or consumes a second inventory.
export function trackSatelliteFood(c,a,b,q,protein=false){
 if(!c.landscape||!c.secondaryNests.length||!(q>0))return;
 const j=a.satelliteDuty,p=a.homeNest??(j&&['resident','deliver'].includes(j.phase)?j.p:null);if(p==null)return;
 const s=siteAt(c,p);
 if(!s||!atSite(s,a)||!atSite(s,b))return;
 c.stats[protein?'satelliteProteinShared':'satelliteCropShared']+=q;
}
export function validSatellite(c,a){
 const j=a.satelliteDuty;
 if(j==null)return true;
 return c.landscape&&!a.queen&&!!siteAt(c,j.p)&&pathValid(c,j.p,j.path)&&['resident','home','resupply','outbound','deliver','refuse','localForage','maintenance'].includes(j.phase)&&Number.isSafeInteger(j.since)&&j.since>=0&&j.since<=c.tick&&Number.isSafeInteger(j.blocked)&&j.blocked>=0&&typeof j.retire==='boolean'&&!a.nestTransfer&&!a.secondaryWork&&(j.phase==='maintenance'?validSatelliteMaintenance(c,siteAt(c,j.p),j,a):j.phase==='refuse'?a.cargo==='infectedWaste'&&j.cleaning===true:!a.cargo)&&(!a.material||['seeds','leaves','fungus'].includes(a.material.type)&&['localForage','outbound','deliver','home','resupply'].includes(j.phase))&&a.carryingBrood==null&&(j.phase==='localForage'?validSatelliteForage(c,siteAt(c,j.p),j.forage):j.forage==null)&&(j.localReturn==null||j.localReturn===true)&&(j.cleaning==null||j.cleaning===true)&&(j.needProtein==null||typeof j.needProtein==='boolean')&&(j.settler==null||j.settler===true)&&(j.inoculum==null||j.inoculum===true)&&validSatelliteMaintenance(c,siteAt(c,j.p),j,a);
}
