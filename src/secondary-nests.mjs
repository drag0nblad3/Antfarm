import {allocateNestId,allNests} from './nest-registry.mjs';
import {canEnterLayer} from './layer-occupancy.mjs';
import {entranceOwner} from './nest-identity.mjs';
import {unloadSolidCargo,removeSoilGranule} from './cargo-logistics.mjs';
// Small secondary chamber projects. A project is a local construction record,
// not a colony-wide move order. The original entrance and queen remain intact.
import {assessNestSite} from './nest-sites.mjs';
import {rememberedStress} from './nest-scouting.mjs';
const age=(c,t)=>(c.tick-t)*c.bioMinutes;
const ground=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const fresh=(c,a,p)=>a.nestObservations?.some(v=>v.p===p&&v.quality>=.32&&age(c,v.tick)<=720);
function trace(a,old){
 const k=a.route.lastIndexOf(a.p);
 if(k>=0)a.route.length=k;else a.route.push(old);
 if(a.route.length>220)a.route.shift();
}
function footprint(c,p,dx,dz){
 const [x,z]=c.xyz(p);
 const coords=[[x,z,1],[x,z,2],[x,z,3],[x+dx,z+dz,3],[x+2*dx,z+2*dz,3]];
 return coords.every(v=>c.valid(...v))?coords.map(v=>c.id(...v)):null;
}
export function foreignProjectAt(c,p){
 return !!c.world&&c.world.colonies.some(o=>o!==c&&o.secondaryNests.some(s=>s.p===p||s.cells.includes(p)));
}
export function registerSecondary(c,p){
 if(!c.landscape||!c.isSurface(p)||c.soil[p]||c.secondaryNests.length>=8||allNests(c).some(s=>c.dist(p,s.p)<5))return null;
 const existing=c.secondaryNests.find(s=>s.p===p);if(existing)return existing;
 if(entranceOwner(c,p))return null;
 // Layout is a short local construction template, not a search of the world.
 // Keep construction distinct from any existing nest or competing project.
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const cells=footprint(c,p,dx,dz);if(!cells||c.soil[cells[0]]!==0||cells.slice(1).some(q=>!c.soil[q]||c.soil[q]===255))continue;
  if(cells.some(q=>c.protectedCell(q)||(c.world?.colonies??[c]).some(o=>allNests(o).some(s=>s.cells.includes(q)))))continue;
  if(cells.slice(1).some(q=>c.neighbors(q).some(n=>!c.isSurface(n)&&!cells.includes(n)&&!c.soil[n])))continue;
  const overlap=(c.world?.colonies??[c]).some(o=>o.secondaryNests.some(s=>s.p===p||s.cells.some(q=>cells.includes(q))));
  if(overlap)continue;
  const s={nestId:allocateNestId(c),p,nursery:cells[4],cells,created:c.tick,lastWork:c.tick,completed:null};c.secondaryNests.push(s);c.stats.secondaryProjects++;return s;
 }
 return null;
}
export const MAX_SECONDARY_CELLS=32;
export const secondaryNurseryCell=s=>s.cells[4];
// Capacity is provisional and based on actual usable extension volume, not
// the number of planned or partially excavated cells.
export function secondaryBroodCapacity(c,s){
 if(!secondaryReady(c,s))return 0;
 const allowed=new Set(s.cells),seen=new Set(),queue=[secondaryNurseryCell(s)];seen.add(queue[0]);
 for(let i=0;i<queue.length;i++)for(const q of c.neighbors(queue[i]))if(allowed.has(q)&&!seen.has(q)&&!c.soil[q]&&c.moisture[q]<.86&&c.pathogen[q]<.35){seen.add(q);queue.push(q)}
 return Math.min(c.cap,4+2*s.cells.slice(5).filter(q=>seen.has(q)).length)
}
export function secondaryReady(c,s){
 return !c.soil[s.p]&&s.cells.slice(0,5).every(q=>!c.soil[q]&&(c.moisture[q]??0)<.86);
}
function safeEntrance(c,s){
 const site=assessNestSite(c,s.p);
 return site&&site.quality>=.25&&site.water<=.35&&site.pressure<=.25&&c.alarm[s.p]<=.5;
}
// Search only the known bounded worksite. The worker already knows its entrance
// and the small contiguous construction layout; no remote path queries.
export function secondaryPath(c,a,s,target){
 if(a.p===target)return [a.p];
 const allowed=new Set([s.p,...s.cells]),queue=[a.p],parent=new Map([[a.p,null]]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(p===target)break;
  for(const q of c.neighbors(p))if(allowed.has(q)&&!c.soil[q]&&!parent.has(q)&&(p!==a.p||canEnterLayer(c,q))){
   parent.set(q,p);queue.push(q);
  }
 }
 if(!parent.has(target))return null;
 const path=[target];while(path.at(-1)!==a.p)path.push(parent.get(path.at(-1)));return path.reverse()
}
export function secondaryLocalStep(c,a,s,target){
 const path=secondaryPath(c,a,s,target);return !!path&&(path.length===1||c.move(a,path[1]))
}
function markCompletion(c,s){
 if(s.completed==null&&secondaryReady(c,s)){s.completed=c.tick;c.stats.secondaryChambers++;c.note('secondary chamber excavated',s.p)}
}
function exitJob(c,a,s){
 if(!ground(c,a)){
  if(!secondaryLocalStep(c,a,s,s.p))c.stats.secondaryBlockedExits++;
  return true;
 }
 if(a.cargo==='soil'){
  if(a.p===s.p){
   const ns=c.neighbors(a.p).filter(q=>c.isSurface(q)&&!c.soil[q]&&!c.protectedCell(q)).sort((p,q)=>c.occ[p]-c.occ[q]||p-q);
   for(const q of ns){const old=a.p;if(c.move(a,q)){trace(a,old);return true}}
   return true;
  }
  unloadSolidCargo(c,a);
 }
 const j=a.secondaryWork;
 if(!j.leaving&&age(c,j.started)<120&&a.energy>.45&&a.water>.3&&a.crop>.08){
  if(a.p!==s.p){const old=a.p;if(c.dist(a.p,s.p)===1&&c.move(a,s.p)){trace(a,old);return true}}
  else return true;
 }
 delete a.secondaryWork;a.returning=true;a.trailStrength=0;
 if(a.scout)delete a.scout.nestVisit;
 return true;
}
export function secondaryConstructionStep(c,a,existingOnly=false){
 let j=a.secondaryWork,s=j&&c.secondaryNests.find(v=>v.p===j.p);
 if(!j){
  if(existingOnly||!c.landscape||a.queen||a.replete||!ground(c,a)||a.returning||!a.scout||a.nestPilot||a.cargo||a.material||a.tandemRole||a.carryingBrood!=null||a.energy<=.45||a.water<=.3||a.crop<=.08||a.injury>=.25||rememberedStress(c,a)<.35||!fresh(c,a,a.p))return false;
  s=c.secondaryNests.find(v=>v.p===a.p);
  if(!s||secondaryReady(c,s)||!safeEntrance(c,s))return false;
  // Only workers that physically encounter the project can join it.
  j=a.secondaryWork={p:s.p,started:c.tick,leaving:false};c.stats.secondaryJoins++;
 }
 if(!s){delete a.secondaryWork;return false}
 if(a.energy<=.45||a.water<=.3||a.crop<=.08||a.injury>=.25||age(c,j.started)>=120||a.danger?.kind==='retreat'&&a.danger.until>c.tick)j.leaving=true;
 // Assess the entrance only when physically at it, never from deep inside.
 if(a.p===s.p&&!safeEntrance(c,s))j.leaving=true;
 if(!ground(c,a)&&(c.moisture[a.p]>.86||c.alarm[a.p]>.5))j.leaving=true;
 if(secondaryReady(c,s)){markCompletion(c,s);j.leaving=true}
 if(j.leaving||a.cargo==='soil')return exitJob(c,a,s);
 if(ground(c,a)&&a.p!==s.p){
  if(c.dist(a.p,s.p)!==1){j.leaving=true;return exitJob(c,a,s)}
  const old=a.p;if(c.move(a,s.p))trace(a,old);return true;
 }
 // Dig from the connected prefix only, so no disconnected cavity can appear.
 const i=s.cells.slice(0,5).findIndex(q=>c.soil[q]!==0);
 if(i<0){j.leaving=true;return exitJob(c,a,s)}
 const q=s.cells[i],front=i===0?s.p:s.cells[i-1];
 if(c.soil[q]===255||c.protectedCell(q)||foreignProjectAt(c,q)||c.moisture[q]>.86){j.leaving=true;return exitJob(c,a,s)}
 if(a.p!==front){secondaryLocalStep(c,a,s,front);return true}
 if(c.dist(a.p,q)!==1)return true;
 if(removeSoilGranule(c,a,q)){c.stats.secondaryDigs++;s.lastWork=c.tick;markCompletion(c,s)}return true;
}
export function secondaryMetrics(c){
 return c.secondaryNests.map(s=>({p:s.p,nestId:s.nestId,abandonedAt:s.abandonedAt??null,claimedAt:s.claimedAt??null,reoccupations:s.reoccupations??0,decayGranules:s.decayGranules??0,previousOwner:s.previousOwner??null,open:s.cells.filter(q=>!c.soil[q]).length,total:s.cells.length,ready:secondaryReady(c,s),everCompleted:s.completed!=null,extensions:Math.max(0,s.cells.length-5),maintenance:c.ants.filter(a=>a.satelliteDuty?.p===s.p&&a.satelliteDuty.phase==='maintenance').length,workers:c.ants.filter(a=>a.secondaryWork?.p===s.p).length,brood:c.brood.filter(b=>s.cells.includes(b.p)).length,transfers:c.ants.filter(a=>a.nestTransfer?.p===s.p).length,residents:c.ants.filter(a=>(a.homeNest===s.p||a.satelliteDuty?.p===s.p&&a.satelliteDuty.phase==='resident')&&s.cells.includes(a.p)).length,affiliated:c.ants.filter(a=>a.homeNest===s.p).length,supply:c.ants.filter(a=>a.satelliteDuty?.p===s.p&&!['resident','localForage'].includes(a.satelliteDuty.phase)).length,foragers:c.ants.filter(a=>a.satelliteDuty?.p===s.p&&a.satelliteDuty.phase==='localForage').length,seeds:c.granaries.filter(g=>s.cells.includes(g.p)).reduce((n,g)=>n+g.amount,0),fungus:c.gardens.filter(g=>s.cells.includes(g.p)).reduce((n,g)=>n+g.biomass,0)}));
}
export function validSecondary(c){
 const list=c.secondaryNests,seen=new Set(),used=new Set();
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=c.tick;
 if(!Array.isArray(list)||list.length>8||!c.landscape&&list.length)return false;
 for(const s of list){
  if(!s||!Number.isInteger(s.p)||!c.isSurface(s.p)||seen.has(s.p)||s.p===c.entrance||!tick(s.created)||!tick(s.lastWork)||s.lastWork<s.created||s.completed!=null&&(!tick(s.completed)||s.completed<s.created)||!Array.isArray(s.cells)||s.cells.length<5||s.cells.length>c.n-c.surfaceCount)return false;
  if(![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>footprint(c,s.p,dx,dz)?.every((q,i)=>q===s.cells[i])))return false;
  const prefix=new Set(s.cells.slice(0,5));if(prefix.size!==5)return false;
 for(const q of s.cells.slice(5)){if(!Number.isSafeInteger(q)||q<c.surfaceCount||q>=c.n||prefix.has(q)||!c.neighbors(q).some(v=>prefix.has(v)))return false;prefix.add(q)}
 seen.add(s.p);for(const q of s.cells){if(used.has(q))return false;used.add(q)}
 }
 for(const a of c.ants){const j=a.secondaryWork;if(j!=null&&(!c.landscape||a.queen||!seen.has(j.p)||!tick(j.started)||typeof j.leaving!=='boolean'||a.cargo!=null&&a.cargo!=='soil'||!ground(c,a)&&!list.find(s=>s.p===j.p).cells.includes(a.p)))return false}
 return true;
}
