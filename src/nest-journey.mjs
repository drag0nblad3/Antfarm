import {routesFromHome} from './nest-route-memory.mjs';
import {drinkPool} from './surface-ecology.mjs';
// Inter-nest movement is a temporary job, not an alternate worker engine.
// Physical learned surface routes, normal walking, real cargo, and local adoption.
import {nestById,allNests} from './nest-registry.mjs';
import {adoptHome,homeEntrance,homeNursery} from './nest-affiliation.mjs';
import {validSurfacePath} from './nest-routes.mjs';
import {rememberedStress} from './nest-scouting.mjs';
import {collectFungalFragment,depositFungalFragment,discardGardenMaterial} from './resource-storage.mjs';
const age=(c,t)=>(c.tick-t)*c.bioMinutes;
export function knownNestRoutes(c,a){
 const routes=routesFromHome(c,a);if(routes.length)return routes;
 const l=a.nestLink;if(!l||age(c,l.tick)>720)return [];
 const origin=nestById(c,0),dest=allNests(c).find(s=>s.p===l.p);
 if(!origin||!dest||!validSurfacePath(c,l.path,{from:origin.p,to:dest.p}))return [];
 const id=a.homeId??0;
 return id===origin.nestId?[{from:0,to:dest.nestId,path:l.path}]:id===dest.nestId?[{from:dest.nestId,to:0,path:[...l.path].reverse()}]:[]
}
export function beginNestJourney(c,a,route){
 const from=nestById(c,route.from),to=nestById(c,route.to);
 if(!from||!to||from===to||from.nestId!==(a.homeId??0)||to.completed==null||!from.cells.includes(a.p)||a.replete||a.intrusion||a.cargo||a.carryingBrood!=null||a.secondaryWork||a.nestTransfer||a.satelliteDuty||a.tandemRole||a.nestJourney||a.material&&a.material.type!=='fungus'||!validSurfacePath(c,route.path,{from:from.p,to:to.p}))return false;
 a.nestJourney={from:from.nestId,to:to.nestId,path:[...route.path],phase:'outbound',since:c.tick,blocked:0};a.returning=false;a.task=a.queen?'queen':'forage';a.trailStrength=0;delete a.navPlan;return true
}
export function considerNestJourney(c,a,near){
 if(!c.landscape||a.queen||a.replete||a.intrusion||a.cargo||a.material||a.carryingBrood!=null||a.tandemRole||a.satelliteDuty||a.nestTransfer||a.secondaryWork||c.isSurface(a.p)||a.task!=='nurse'||a.energy<.65||a.water<.55||a.crop<.45||a.injury>.2||rememberedStress(c,a)<.5||(c.tick+a.id)%48!==0)return false;
 if(near.filter(b=>b!==a&&!b.queen&&b.energy>.45&&!b.nestJourney&&!b.satelliteDuty&&!b.nestTransfer&&homeEntrance(c,b)===homeEntrance(c,a)&&c.dist(a.p,b.p)<=1).length<2)return false;
 const route=knownNestRoutes(c,a)[0];if(!route)return false;
 const target=nestById(c,route.to);
 // Carry actual donor fungus when suitable, but settlement does not require
 // creating a new garden or food inventory.
 const donor=c.profile.settings.fungus&&c.gardens.find(g=>c.dist(a.p,g.p)<=1&&g.biomass>=12&&g.health>=.4);
 if(donor)collectFungalFragment(c,a,donor,target.nursery,c.tick+Math.ceil(720/c.bioMinutes));
 if(!beginNestJourney(c,a,route)){if(a.material?.type==='fungus')discardGardenMaterial(c,a);return false}
 c.stats.satelliteSettlementTrips++;return true
}
function clear(c,a,aborted){
 if(a.material?.type==='fungus')discardGardenMaterial(c,a);
 delete a.nestJourney;delete a.navPlan;a.trailStrength=0;a.returning=c.isSurface(a.p);a.task=a.queen?'queen':a.returning?'forage':'nurse';a.decision=c.tick;
 if(aborted)c.stats.satelliteDepartures++
}
function nextSurface(c,a,j,forward){
 const i=j.path.indexOf(a.p),q=i<0?c.neighbors(a.p).find(q=>j.path.includes(q)&&c.isSurface(q)&&!c.soil[q]):j.path[i+(forward?1:-1)];
 if(q==null||c.soil[q]||c.alarm[q]>.8||!c.move(a,q)){j.blocked++;return false}
 j.blocked=0;c.stats.satelliteRouteSteps++;return true
}
// A journey may traverse a known destination's underground cells before
// adoption; use the same bounded local step rule at either home.
function insideStep(c,a,s,target){
 if(a.p===target)return true;
 const allowed=new Set([s.p,...s.cells]),parents=new Map([[a.p,null]]),queue=[a.p];
 for(let i=0;i<queue.length&&i<160;i++){
  const p=queue[i];if(p===target){let q=p;while(parents.get(q)!==a.p)q=parents.get(q);return c.move(a,q)}
  for(const q of c.neighbors(p))if(allowed.has(q)&&!c.soil[q]&&!parents.has(q)&&(p!==a.p||c.occ[q]<3)){parents.set(q,p);queue.push(q)}
 }
 return false
}
export function nestJourneyStep(c,a){
 const j=a.nestJourney;if(!j)return false;
 const from=nestById(c,j.from),to=nestById(c,j.to);if(!from||!to){clear(c,a,true);return true}
 if(a.material?.type==='fungus'&&c.tick>=a.material.until)discardGardenMaterial(c,a);
 if(j.phase==='outbound'&&(a.energy<.35||a.water<.25||a.injury>.35||age(c,j.since)>720||j.blocked>=12)){j.phase='return';j.blocked=0}
 if(j.phase==='return'){
  if(to.cells.includes(a.p)){if(!insideStep(c,a,to,to.p))j.blocked++;return true}
  if(!c.isSurface(a.p)){clear(c,a,true);return true}
  if(a.p===from.p){const [x,z]=c.xyz(from.p);if(c.move(a,c.id(x,z,1)))clear(c,a,true);return true}
  if(!nextSurface(c,a,j,false)&&j.blocked>=12){const i=j.path.indexOf(a.p);a.route=i>=0?j.path.slice(0,i):[];if(a.queen){a.returning=true;c.returnStep(a)}else clear(c,a,true)}
  return true
 }
 if(to.cells.includes(a.p)){
  if(c.soil[a.p]||c.moisture[a.p]>=.86||c.pathogen[a.p]>.5||c.alarm[a.p]>.65){j.phase='return';return true}
  if(a.p!==to.nursery){if(insideStep(c,a,to,to.nursery))j.blocked=0;else j.blocked++;return true}
  if(a.material?.type==='fungus'){const r=depositFungalFragment(c,a);if(!r)discardGardenMaterial(c,a);else{c.stats.satelliteFungusDelivered+=r.amount;if(r.created)c.stats.satelliteGardensFounded++}}
  delete a.nestJourney;
  if(adoptHome(c,a,to.p)){c.stats.satelliteSettled++;c.stats.satelliteResidents++;return true}
  a.nestJourney=j;j.phase='return';return true
 }
 if(!c.isSurface(a.p)){const old=a.p;c.walk(a,from.p);if(a.p===old)j.blocked++;else j.blocked=0;return true}
 if(a.p===to.p){const [x,z]=c.xyz(to.p),q=c.id(x,z,1);if(q==null||c.soil[q]||c.moisture[q]>.86||c.alarm[q]>.5){j.phase='return';return true}if(c.move(a,q))j.blocked=0;else j.blocked++;return true}
 nextSurface(c,a,j,true);return true
}
export function validNestJourney(c,a){
 const j=a.nestJourney;if(j==null)return true;
 const from=nestById(c,j.from),to=nestById(c,j.to);
 return !!from&&!!to&&from!==to&&from.nestId===(a.homeId??0)&&to.completed!=null&&!a.satelliteDuty&&!a.nestTransfer&&!a.secondaryWork&&!a.cargo&&a.carryingBrood==null&&(!a.material||a.material.type==='fungus')&&['outbound','return'].includes(j.phase)&&Number.isSafeInteger(j.since)&&j.since>=0&&j.since<=c.tick&&Number.isSafeInteger(j.blocked)&&j.blocked>=0&&validSurfacePath(c,j.path,{from:from.p,to:to.p})
}

// A queen only starts from her own local stress and independent, recent
// reports from actual nearby visitors. No automatic change of primary nest.
export function queenJourneyStep(c,a,near){
 if(!a.queen||!c.landscape)return false;
 if(a.nestJourney){if(a.water<.65&&drinkPool(c,a))return true;return nestJourneyStep(c,a)}
 if(c.isSurface(a.p)||a.energy<.65||a.water<.55||a.crop<.4||a.injury>.15||(c.tick+a.id)%48!==0||Math.max(c.moisture[a.p]-.65,c.pathogen[a.p]*.5,c.alarm[a.p]*.2)<.2)return false;
 const from=nestById(c,a.homeId??0);if(!from?.cells.includes(a.p))return false;
 const reports=near.filter(b=>!b.queen&&c.dist(a.p,b.p)<=1&&b.nurseryObservation&&age(c,b.nurseryObservation.tick)<=360&&b.nurseryObservation.moisture<.78&&b.nurseryObservation.pathogen<.3&&b.nurseryObservation.residents>=2&&(!c.profile.settings.fungus||b.nurseryObservation.fungus>=1));
 for(const b of reports){
  const target=allNests(c).find(s=>s.p===b.nurseryObservation.p&&s!==from&&s.completed!=null);
  if(!target||!reports.some(d=>d!==b&&d.nurseryObservation.p===target.p))continue;
  const route=knownNestRoutes(c,b).find(r=>r.from===from.nestId&&r.to===target.nestId);
  if(route&&beginNestJourney(c,a,route)){c.note('queen began nest journey',a.p);return true}
 }
 return false
}
