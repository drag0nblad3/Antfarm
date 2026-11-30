// Individual surface route memory and limited brood evacuation.
// No global site choice, automatic transfers or change to the queen's home.
import {secondaryReady,secondaryLocalStep} from './secondary-nests.mjs';
import {assessNestSite} from './nest-sites.mjs';
import {rememberedStress} from './nest-scouting.mjs';
const age=(c,t)=>(c.tick-t)*c.bioMinutes;
const surface=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const siteAt=(c,p)=>c.secondaryNests.find(s=>s.p===p);
const clear=(c,s)=>{const v=assessNestSite(c,s.p);return v&&v.water<=.35&&v.pressure<=.25&&c.alarm[s.p]<=.5&&secondaryReady(c,s)};
const pathOk=(c,path)=>Array.isArray(path)&&path.length>=2&&path.length<=220&&new Set(path).size===path.length&&path.every((p,i)=>Number.isInteger(p)&&c.isSurface(p)&&(!i||c.dist(p,path[i-1])===1));
function remember(c,a,p,path,source=a.id){
 a.nestLink={p,path:[...path],tick:c.tick,source};
 c.stats.secondaryRouteLearns++;
}
// Record only actual adjacent surface movement; construction and carrying
// workers never fabricate a shortcut through terrain.
export function recordNestLink(c,a,from,to){
 if(!c.landscape||a.queen||!c.secondaryNests.length||a.climbHeight>0)return;
 if(!c.isSurface(from)||!c.isSurface(to)||c.dist(from,to)!==1){delete a.nestLinkTrace;return}
 let t=a.nestLinkTrace;
 if(!t||t.path.at(-1)!==from){
  const s=siteAt(c,from);
  if(from!==c.entrance&&!(s&&clear(c,s))){delete a.nestLinkTrace;return}
  t=a.nestLinkTrace={path:[from]};
 }
 const k=t.path.indexOf(to);
 if(k>=0)t.path.length=k+1;else t.path.push(to);
 if(t.path.length>220){delete a.nestLinkTrace;return}
 const start=t.path[0],s=siteAt(c,to);
 if(start===c.entrance&&s&&clear(c,s)){
  remember(c,a,s.p,t.path);delete a.nestLinkTrace;
 }else if(start!==c.entrance&&to===c.entrance){
  remember(c,a,start,[...t.path].reverse());delete a.nestLinkTrace;
 }
}
export function shareNestLink(c,a,near){
 if(!c.landscape||!c.secondaryNests.length||a.queen||c.isSurface(a.p)||rememberedStress(c,a)<.25||(c.tick+a.id)%24!==0)return false;
 if(a.nestLink&&age(c,a.nestLink.tick)<1440)return false;
 const b=near.find(b=>!b.queen&&b.injury<1&&c.dist(a.p,b.p)<=1&&b.nestLink?.source===b.id&&age(c,b.nestLink.tick)<1440);
 if(!b)return false;
 const l=b.nestLink;
 a.nestLink={p:l.p,path:[...l.path],tick:l.tick,source:b.id};c.stats.secondaryRouteReports++;return true;
}
function suitableBrood(c,a,broodNear){
 // Move pupae first. Other stages require actual nurses at the destination.
 // Never remove the entire nursery in a single operation.
 if(c.profile.settings.fungus||c.brood.length<3)return null;
 if(c.moisture[a.p]<.78&&c.pathogen[a.p]<.35&&c.alarm[a.p]<.65)return null;
 const local=broodNear.filter(b=>c.dist(a.p,b.p)<=1&&!c.ants.some(v=>v.carryingBrood===b.id)&&!c.secondaryNests.some(s=>s.cells.includes(b.p)));
 return local.find(b=>b.stage==='pupa')??local.find(b=>b.stage==='egg'||b.stage==='larva'&&b.nutrition>=.55);
}
function release(c,a,b,delivered){
 if(b){c.moveBrood(b,a.p);c.observeInteraction?.('dropBrood',a,b)}
 if(delivered&&a.nestTransfer){const j=a.nestTransfer;remember(c,a,j.p,j.path)}
 a.carryingBrood=null;delete a.nestTransfer;
 a.returning=c.isSurface(a.p);a.trailStrength=0;a.task=a.returning?'forage':'nurse';a.decision=c.tick+8;
 c.stats[delivered?'secondaryBroodDelivered':'secondaryBroodAborted']++;
 if(delivered&&b?.stage==='egg')c.stats.secondaryEggsDelivered++;
 if(delivered&&b?.stage==='larva')c.stats.secondaryLarvaeDelivered++;
}
function advance(c,a,b,target){
 const old=a.p;
 if(c.dist(old,target)===1&&!c.soil[target])c.move(a,target);
 else c.walk(a,target,false);
 if(a.p!==old){c.moveBrood(b,a.p);c.stats.secondaryBroodSteps++}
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
 if(a.p!==old){c.moveBrood(b,a.p);c.stats.secondaryBroodSteps++;j.blocked=0}else j.blocked++;
 return true;
}
export function secondaryTransportStep(c,a,broodNear=[],existingOnly=false){
 let j=a.nestTransfer,b=j&&c.brood.find(v=>v.id===a.carryingBrood);
 if(!j){
  if(existingOnly||!c.landscape||a.queen||a.replete||c.isSurface(a.p)||a.returning||a.cargo||a.material||a.tandemRole||a.secondaryWork||a.carryingBrood!=null||a.energy<.6||a.water<.5||a.crop<.15||a.injury>=.2||rememberedStress(c,a)<.5)return false;
  const l=a.nestLink;if(!l||age(c,l.tick)>1440||!pathOk(c,l.path))return false;
  b=suitableBrood(c,a,broodNear);if(!b)return false;
  j=a.nestTransfer={p:l.p,path:[...l.path],started:c.tick,back:false,blocked:0};
  a.carryingBrood=b.id;a.broodCarrySteps=0;a.task='nurse';a.trailStrength=0;
  c.moveBrood(b,a.p);c.stats.secondaryBroodPicked++;c.observeInteraction?.('carryBrood',a,b);
  return true;
 }
 if(!b){release(c,a,null,false);return true}
 const s=siteAt(c,j.p);
 if(a.energy<.3||a.water<.2||a.injury>.35||age(c,j.started)>720||a.danger?.kind==='retreat'&&a.danger.until>c.tick||j.blocked>=12)j.back=true;
 if(!surface(c,a)){
  if(s?.cells.includes(a.p)){
   if(!j.back&&!secondaryReady(c,s))j.back=true;
   if(!j.back&&a.p===s.cells.at(-1)){
    const nurse=c.ants.some(v=>v!==a&&v.satelliteDuty?.p===s.p&&v.satelliteDuty.phase==='resident'&&c.dist(v.p,a.p)<=1&&v.energy>.45&&v.injury<.35&&(b.stage!=='larva'||v.protein>.12));
    if(c.moisture[a.p]>.86||c.pathogen[a.p]>.35||c.localBroodCount(a.p)>4||b.stage!=='pupa'&&!nurse)j.back=true;
    else {release(c,a,b,true);return true}
   }
   const old=a.p;
   if(!secondaryLocalStep(c,a,s,j.back?s.p:s.cells.at(-1)))j.blocked++;
   if(a.p!==old){c.moveBrood(b,a.p);c.stats.secondaryBroodSteps++;j.blocked=0}
   return true;
  }
  if(j.back){release(c,a,b,false);return true}
  return advance(c,a,b,c.entrance);
 }
 if(a.p===j.p&&!j.back){
  if(!s||!clear(c,s)||c.brood.filter(v=>s.cells.includes(v.p)).length>=4)j.back=true;
  else {const old=a.p;if(secondaryLocalStep(c,a,s,s.cells[0])&&a.p!==old){c.moveBrood(b,a.p);c.stats.secondaryBroodSteps++}else j.blocked++;return true}
 }
 if(j.back&&a.p===c.entrance){
  const [x,z]=c.xyz(a.p);const q=c.id(x,z,1);
  if(c.move(a,q)){c.moveBrood(b,a.p);c.stats.secondaryBroodSteps++;release(c,a,b,false)}
  return true;
 }
 return followSurface(c,a,b,j);
}
// Newly hatched workers and other workers without an active assignment must
// leave isolated chambers through their real entrance, not the primary shaft.
export function secondaryExitStep(c,a){
 if(!c.landscape||a.queen||c.isSurface(a.p)||a.secondaryWork||a.nestTransfer||!c.secondaryNests.length)return false;
 const s=c.secondaryNests.find(s=>s.cells.includes(a.p));if(!s)return false;
 if(a.carryingBrood!=null)return false;
 if(secondaryLocalStep(c,a,s,s.p)&&a.p===s.p){a.returning=true;a.task='forage';a.trailStrength=0;a.route=[]}
 return true;
}
export function validNestTransport(c,a){
 const l=a.nestLink,t=a.nestLinkTrace,j=a.nestTransfer;
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=c.tick;
 const validLink=(p,path)=>siteAt(c,p)&&pathOk(c,path)&&path[0]===c.entrance&&path.at(-1)===p;
 if(l!=null&&(!c.landscape||a.queen||!validLink(l.p,l.path)||!tick(l.tick)||!Number.isSafeInteger(l.source)||l.source<c.idBase||l.source>=c.idBase+1000000))return false;
 if(t!=null&&(!Array.isArray(t.path)||t.path.length>220||!t.path.length||t.path.length>1&&!pathOk(c,t.path)||!c.isSurface(t.path[0])||t.path[0]!==c.entrance&&!siteAt(c,t.path[0])))return false;
 if(j!=null&&(!c.landscape||a.queen||!validLink(j.p,j.path)||!tick(j.started)||typeof j.back!=='boolean'||!Number.isSafeInteger(j.blocked)||j.blocked<0||a.carryingBrood==null||a.cargo||a.material))return false;
 return true;
}
