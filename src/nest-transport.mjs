import {secondaryNurseryCell,secondaryBroodCapacity} from './secondary-nests.mjs';
import {pickupBrood,followCarriedBrood,dropCarriedBrood} from './cargo-logistics.mjs';
// Individual surface route memory and limited brood evacuation.
// No global site choice, automatic transfers or change to the queen's home.
import {secondaryReady,secondaryLocalStep} from './secondary-nests.mjs';
import {assessNestSite} from './nest-sites.mjs';
import {rememberedStress} from './nest-scouting.mjs';
import {validSurfacePath,validSurfaceCell,appendRouteCell} from './nest-routes.mjs';
const age=(c,t)=>(c.tick-t)*c.bioMinutes;
const surface=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const siteAt=(c,p)=>c.secondaryNests.find(s=>s.p===p);
const clear=(c,s)=>{const v=assessNestSite(c,s.p);return v&&v.water<=.35&&v.pressure<=.25&&c.alarm[s.p]<=.5&&secondaryReady(c,s)};
const pathOk=(c,path)=>validSurfacePath(c,path);
function remember(c,a,p,path,source=a.id){
 a.nestLink={p,path:[...path],tick:c.tick,source};
 c.stats.secondaryRouteLearns++;
}
// Record only actual adjacent surface movement; construction and carrying
// workers never fabricate a shortcut through terrain.
export function recordNestLink(c,a,from,to){
 if(!c.landscape||a.queen||a.homeNest!=null||!c.secondaryNests.length||a.climbHeight>0)return;
 if(!c.isSurface(from)||!c.isSurface(to)||c.dist(from,to)!==1){delete a.nestLinkTrace;return}
 let t=a.nestLinkTrace;
 if(!t||t.path.at(-1)!==from){
  const s=siteAt(c,from);
  if(from!==c.entrance&&!(s&&clear(c,s))){delete a.nestLinkTrace;return}
  t=a.nestLinkTrace={path:[from]};
 }
 appendRouteCell(t.path,to);
 if(t.path.length>220){delete a.nestLinkTrace;return}
 const start=t.path[0],s=siteAt(c,to);
 if(start===c.entrance&&s&&clear(c,s)){
  remember(c,a,s.p,t.path);delete a.nestLinkTrace;
 }else if(start!==c.entrance&&to===c.entrance){
  remember(c,a,start,[...t.path].reverse());delete a.nestLinkTrace;
 }
}
export function shareNestLink(c,a,near){
 if(!c.landscape||!c.secondaryNests.length||a.queen||c.isSurface(a.p))return false;
 const local=c.secondaryNests.find(s=>s.cells.includes(a.p));
 if(!local&&(rememberedStress(c,a)<.25||(c.tick+a.id)%24!==0))return false;
 if(a.nestLink&&age(c,a.nestLink.tick)<1440&&(!local||a.nestLink.p===local.p))return false;
 // At an occupied satellite, a new worker may learn the way home from a
 // resident physically beside it. A copied route retains its original source.
 const b=near.find(b=>!b.queen&&b.injury<1&&c.dist(a.p,b.p)<=1&&b.nestLink&&age(c,b.nestLink.tick)<1440&&pathOk(c,b.nestLink.path)&&b.nestLink.path[0]===c.entrance&&b.nestLink.path.at(-1)===b.nestLink.p&&(local?b.nestLink.p===local.p&&local.cells.includes(b.p):b.nestLink.source===b.id));
 if(!b)return false;
 const l=b.nestLink;
 a.nestLink={p:l.p,path:[...l.path],tick:l.tick,source:l.source};c.stats.secondaryRouteReports++;if(local)c.stats.satelliteLocalRouteReports++;return true;
}
function suitableBrood(c,a,broodNear){
 // Move pupae first. Other stages require actual nurses at the destination.
 // Never remove the entire nursery in a single operation.
 if(c.brood.length<3)return null;
 if(c.moisture[a.p]<.78&&c.pathogen[a.p]<.35&&c.alarm[a.p]<.65)return null;
 const local=broodNear.filter(b=>c.dist(a.p,b.p)<=1&&!c.ants.some(v=>v.carryingBrood===b.id)&&!c.secondaryNests.some(s=>s.cells.includes(b.p)));
 return local.find(b=>b.stage==='pupa')??local.find(b=>b.stage==='egg'||b.stage==='larva'&&b.nutrition>=.55);
}
function release(c,a,b,delivered){
 dropCarriedBrood(c,a,b);
 if(delivered&&a.nestTransfer){const j=a.nestTransfer;remember(c,a,j.p,j.path)}
 delete a.nestTransfer;
 a.returning=c.isSurface(a.p);a.trailStrength=0;a.task=a.returning?'forage':'nurse';a.decision=c.tick+8;
 c.stats[delivered?'secondaryBroodDelivered':'secondaryBroodAborted']++;
 if(delivered&&b?.stage==='egg')c.stats.secondaryEggsDelivered++;
 if(delivered&&b?.stage==='larva')c.stats.secondaryLarvaeDelivered++;
}
function advance(c,a,b,target){
 const old=a.p;
 if(c.dist(old,target)===1&&!c.soil[target])c.move(a,target);
 else c.walk(a,target,false);
 if(followCarriedBrood(c,a,b,old)){c.stats.secondaryBroodSteps++}
 return true;
}
function followSurface(c,a,b,j){
 const path=j.path,i=path.indexOf(a.p);
 if(i<0){
  // A diversion does not create a new route. Rejoin a locally visible cell.
  const p=c.neighbors(a.p).find(q=>path.includes(q)&&!c.soil[q]);
  if(p!=null)return advance(c,a,b,p);
  j.blocked++;return true;
 }
 const target=path[i+(j.back?-1:1)];
 if(target==null)return false;
 if(c.soil[target]||c.alarm[target]>.8){j.back=true;j.blocked++;return true}
 const old=a.p;c.move(a,target);
 if(followCarriedBrood(c,a,b,old)){c.stats.secondaryBroodSteps++;j.blocked=0}else j.blocked++;
 return true;
}
export function secondaryTransportStep(c,a,broodNear=[],existingOnly=false){
 let j=a.nestTransfer,b=j&&c.brood.find(v=>v.id===a.carryingBrood);
 if(!j){
  if(existingOnly||!c.landscape||a.queen||a.replete||c.isSurface(a.p)||a.returning||a.cargo||a.material||a.tandemRole||a.secondaryWork||a.carryingBrood!=null||a.energy<.6||a.water<.5||a.crop<.15||a.injury>=.2||rememberedStress(c,a)<.5)return false;
  const l=a.nestLink;if(!l||age(c,l.tick)>1440||!pathOk(c,l.path))return false;
  b=suitableBrood(c,a,broodNear);if(!b)return false;
  j=a.nestTransfer={p:l.p,path:[...l.path],started:c.tick,back:false,blocked:0};
  if(!pickupBrood(c,a,b)){delete a.nestTransfer;return false}
  a.task='nurse';a.trailStrength=0;c.stats.secondaryBroodPicked++;
  return true;
 }
 if(!b){release(c,a,null,false);return true}
 const s=siteAt(c,j.p);
 if(a.energy<.3||a.water<.2||a.injury>.35||age(c,j.started)>720||a.danger?.kind==='retreat'&&a.danger.until>c.tick||j.blocked>=12)j.back=true;
 if(!surface(c,a)){
  if(s?.cells.includes(a.p)){
   if(!j.back&&!secondaryReady(c,s))j.back=true;
   if(!j.back&&a.p===(j.target??secondaryNurseryCell(s))){
    const nurse=c.ants.some(v=>v!==a&&(v.homeNest===s.p||(v.homeNest===s.p||v.satelliteDuty?.p===s.p&&v.satelliteDuty.phase==='resident'))&&c.dist(v.p,a.p)<=1&&v.energy>.45&&v.injury<.35&&(b.stage!=='larva'||c.profile.settings.fungus||v.protein>.12));
    const viableFungus=!c.profile.settings.fungus||c.gardens.some(g=>s.cells.includes(g.p)&&c.dist(a.p,g.p)<=1&&g.health>.4&&g.biomass>=.5);
    if(c.moisture[a.p]>.86||c.pathogen[a.p]>.35||(j.target==null?c.localBroodCount(a.p)>4:c.brood.filter(v=>v!==b&&v.p===a.p).length>=2)||!viableFungus||b.stage!=='pupa'&&!nurse){
     // One local alternative, discovered at the actual nursery, can use
     // an excavated extension. A blocked or unstaffed room is not capacity.
     const q=j.target==null?c.neighbors(a.p).find(q=>s.cells.indexOf(q)>=5&&!c.soil[q]&&c.moisture[q]<.86&&c.pathogen[q]<.35&&c.brood.filter(v=>v!==b&&v.p===q).length<2&&(!c.profile.settings.fungus||c.gardens.some(g=>s.cells.includes(g.p)&&c.dist(q,g.p)<=1&&g.health>.4&&g.biomass>=.5))&&(b.stage==='pupa'||c.ants.some(v=>v!==a&&(v.homeNest===s.p||v.satelliteDuty?.p===s.p&&v.satelliteDuty.phase==='resident')&&c.dist(v.p,q)<=1&&v.energy>.45&&v.injury<.35&&(b.stage!=='larva'||c.profile.settings.fungus||v.protein>.12)))):null;
     if(q!=null){j.target=q;return true}j.back=true
    }
    else {release(c,a,b,true);return true}
   }
   const old=a.p;
   if(!secondaryLocalStep(c,a,s,j.back?s.p:(j.target??secondaryNurseryCell(s))))j.blocked++;
   if(followCarriedBrood(c,a,b,old)){c.stats.secondaryBroodSteps++;j.blocked=0}
   return true;
  }
  if(j.back){release(c,a,b,false);return true}
  return advance(c,a,b,c.entrance);
 }
 if(a.p===j.p&&!j.back){
  if(!s||!clear(c,s)||c.brood.filter(v=>s.cells.includes(v.p)&&v!==b).length>=secondaryBroodCapacity(c,s))j.back=true;
  else {const old=a.p;if(secondaryLocalStep(c,a,s,s.cells[0])&&followCarriedBrood(c,a,b,old)){c.stats.secondaryBroodSteps++}else j.blocked++;return true}
 }
 if(j.back&&a.p===c.entrance){
  const [x,z]=c.xyz(a.p);const q=c.id(x,z,1);
  if(c.move(a,q)){c.stats.secondaryBroodSteps++;release(c,a,b,false)}
  return true;
 }
 return followSurface(c,a,b,j);
}
// Newly hatched workers and other workers without an active assignment must
// leave isolated chambers through their real entrance, not the primary shaft.
export function secondaryExitStep(c,a){
 if(!c.landscape||a.queen||a.homeNest!=null||c.isSurface(a.p)||a.secondaryWork||a.nestTransfer||!c.secondaryNests.length)return false;
 const s=c.secondaryNests.find(s=>s.cells.includes(a.p));if(!s)return false;
 if(a.carryingBrood!=null)return false;
 if(secondaryLocalStep(c,a,s,s.p)&&a.p===s.p){a.returning=true;a.task='forage';a.trailStrength=0;const l=a.nestLink;a.route=l?.p===s.p&&pathOk(c,l.path)&&l.path[0]===c.entrance&&l.path.at(-1)===s.p?[...l.path.slice(0,-1)]:[]}
 return true;
}
export function validNestTransport(c,a){
 const l=a.nestLink,t=a.nestLinkTrace,j=a.nestTransfer;
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=c.tick;
 const validLink=(p,path)=>siteAt(c,p)&&pathOk(c,path)&&path[0]===c.entrance&&path.at(-1)===p;
 if(l!=null&&(!c.landscape||a.queen||!validLink(l.p,l.path)||!tick(l.tick)||!Number.isSafeInteger(l.source)||l.source<c.idBase||l.source>=c.idBase+1000000))return false;
 if(t!=null&&(!Array.isArray(t.path)||t.path.length>220||!t.path.length||t.path.length>1&&!pathOk(c,t.path)||!validSurfaceCell(c,t.path[0])||t.path[0]!==c.entrance&&!siteAt(c,t.path[0])))return false;
 if(j!=null&&(!c.landscape||a.queen||!validLink(j.p,j.path)||!tick(j.started)||typeof j.back!=='boolean'||!Number.isSafeInteger(j.blocked)||j.blocked<0||a.carryingBrood==null||a.cargo||a.material||j.target!=null&&!siteAt(c,j.p)?.cells.slice(5).includes(j.target)))return false;
 return true;
}
