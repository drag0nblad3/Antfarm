// Translate old saved jobs at the first worker action. The saved route and
// actual position are the evidence; never move an ant or alter its cargo.
import {allNests} from './nest-registry.mjs';
import {validSurfacePath} from './nest-routes.mjs';
export function migrateLegacyNestJob(c,a){
 const old=a.nestTransfer??a.satelliteDuty;if(!old)return false;
 const from=c.primaryNest,to=allNests(c).find(s=>s.p===old.p&&s.nestId!==0);
 if(!from||!to||!validSurfacePath(c,old.path,{from:from.p,to:to.p}))return false;
 const phase=old.phase,inside=to.cells.includes(a.p);
 const resident=!a.nestTransfer&&(inside&&!['home','outbound','deliver'].includes(phase)||['resident','refuse','maintenance','localForage'].includes(phase)||old.localReturn||old.cleaning);
 const transfer=!!a.nestTransfer;
 delete a.nestTransfer;delete a.satelliteDuty;delete a.navPlan;delete a.delivery;delete a.scout;delete a.nestLinkTrace;delete a.returnRetry;delete a.nestRetry;
 a.route=[];a.memory=[];a.memoryIndex=0;a.tunnelTrace=[];a.tunnelMemory=[];a.trip=0;a.trailStrength=0;
 if(resident&&to.completed!=null){
  a.homeId=to.nestId;a.homeNest=to.p;
  a.returning=c.isSurface(a.p)||!!a.material;a.task=a.cargo?'clean':a.returning?'forage':'nurse';
  const path=old.forage?.path??[...old.path].reverse(),i=path.indexOf(a.p);
  if(c.isSurface(a.p)&&i>=0)a.route=path.slice(0,i);
 }else{
  a.homeId=0;delete a.homeNest;
  const back=to.completed==null||(transfer?(old.back||a.carryingBrood==null):phase==='home'||phase==='resupply'&&old.retire);
  if(!transfer&&phase==='resupply'&&!c.isSurface(a.p)){a.returning=!!a.material;a.task=a.returning?'forage':'nurse';return true}
  // An old solid load can be disposed of through ordinary home-relative
  // waste/soil handling. A nursery load follows the physical learned path.
  if(a.cargo){a.returning=c.isSurface(a.p);a.task='clean';return true}
  a.nestJourney={from:from.nestId,to:to.nestId,path:[...old.path],phase:back?'return':'outbound',since:Math.min(c.tick,old.started??old.since??c.tick),blocked:0};
  if(transfer&&a.carryingBrood!=null)a.nestJourney.brood=a.carryingBrood;
  a.returning=false;a.task='forage';
 }
 a.decision=c.tick;return true
}
