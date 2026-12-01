import {homeEntrance} from './nest-affiliation.mjs';
// Bounded, local searches. Goals are the ant's existing route, its own nest,
// or a sensed neighbor; no query discovers unseen food.
import {canEnterLayer} from './layer-occupancy.mjs';
import {floodAt} from './surface-hydrology.mjs';
export function localPath(c,start,goal,{radius=8,limit=128,surface=c.isSurface(start),allowEntrance=false,entrance=c.entrance,avoid=new Set()}={}){
 const queue=[start],parents=new Map([[start,null]]),depth=new Map([[start,0]]);
 for(let i=0;i<queue.length&&i<limit;i++){
  const p=queue[i];if(p!==start&&goal(p)){const path=[];for(let q=p;q!==null;q=parents.get(q))path.unshift(q);return path}
  if(depth.get(p)>=radius)continue;
  const ns=c.neighbors(p).filter(q=>!parents.has(q)&&!avoid.has(q)&&!c.soil[q]&&(c.isSurface(q)===surface||allowEntrance&&q===entrance)&&canEnterLayer(c,q)&&(!surface||floodAt(c,q)<1.8));
  for(const q of ns){parents.set(q,p);depth.set(q,depth.get(p)+1);queue.push(q)}
 }
 return null;
}
// Plans live on the individual, and are checkpointed. Consume one step at a
// time, rechecking local obstacles; failed searches have a short cooldown.
function usable(c,a,plan,kind,target){
 if(!plan||plan.kind!==kind||plan.target!==target||plan.expires<c.tick||!plan.path.length)return false;
 const q=plan.path[0];return c.dist(a.p,q)===1&&!c.soil[q]&&canEnterLayer(c,q)&&(!c.isSurface(q)||floodAt(c,q)<1.8)
}
export function consumeNavigation(c,a,kind,target){
 const plan=a.navPlan;if(!usable(c,a,plan,kind,target)){if(plan?.kind===kind)delete a.navPlan;return null}
 const step=plan.path[0];
 if(!c.move(a,step)){delete a.navPlan;return null}
 plan.path.shift();
 if(!plan.path.length){
  if(kind==='return'){const idx=a.route.lastIndexOf(a.p);if(idx>=0)a.route.length=idx;else if(a.p===homeEntrance(c,a))a.route=[];c.stats.routeRecoveries++}
  else c.stats.nestDetours++;
  delete a.navPlan;
 }
 return step;
}
export function knownReturnDetour(c,a){
 const indices=new Map(),distance=c.dist(a.p,homeEntrance(c,a));
 // Favor forward progress, not the immediately abandoned breadcrumb.
 for(let i=Math.max(0,a.route.length-32);i<a.route.length;i++){const p=a.route[i];if(p!==a.p&&c.isSurface(p)&&c.dist(p,homeEntrance(c,a))<distance)indices.set(p,i)}
 if(!indices.size&&distance>7)return null;
 const path=localPath(c,a.p,p=>indices.has(p)||p===homeEntrance(c,a),{radius:7,limit:96,surface:true});
 if(!path||path.length<2)return null;
 return {step:path[1],path:path.slice(1),destination:path.at(-1),index:indices.get(path.at(-1))??-1};
}
export function returnDetourStep(c,a){
 const target=homeEntrance(c,a);
 if(consumeNavigation(c,a,'return',target)!=null)return true;
 if((a.returnRetry??0)>c.tick)return false;
 a.returnRetry=c.tick+5; c.stats.returnSearches++;
 const d=knownReturnDetour(c,a);if(!d)return false;
 a.navPlan={kind:'return',target,path:d.path,expires:c.tick+12};return consumeNavigation(c,a,'return',target)!=null
}
export function nestApproach(c,a,target){
 if(c.isSurface(a.p)||c.isSurface(target)&&target!==homeEntrance(c,a))return null;
 const d=c.dist(a.p,target);if(d<2)return null;
 const path=localPath(c,a.p,p=>c.dist(p,target)<=1,{radius:Math.min(12,d+3),limit:160,surface:false,allowEntrance:target===homeEntrance(c,a),entrance:homeEntrance(c,a)});
 return path?.slice(1)??null;
}
export function nestDetourStep(c,a,target){
 if(c.dist(a.p,target)<=1){if(a.navPlan?.kind==='nest')delete a.navPlan;return false}
 if(consumeNavigation(c,a,'nest',target)!=null)return true;
 if(a.stall<3||(a.nestRetry??0)>c.tick)return false;
 a.nestRetry=c.tick+8;c.stats.nestSearches++;
 const path=nestApproach(c,a,target);if(!path?.length)return false;
 a.navPlan={kind:'nest',target,path,expires:c.tick+20};return consumeNavigation(c,a,'nest',target)!=null
}
export function validNavigation(c,a){
 for(const k of ['returnRetry','nestRetry'])if(a[k]!=null&&(!Number.isSafeInteger(a[k])||a[k]<0||a[k]>c.tick+20))return false;
 const v=a.navPlan;if(v==null)return true;
 return ['return','nest'].includes(v.kind)&&Number.isInteger(v.target)&&v.target>=0&&v.target<c.n&&Number.isSafeInteger(v.expires)&&v.expires>=0&&v.expires<=c.tick+20&&Array.isArray(v.path)&&v.path.length>0&&v.path.length<=12&&v.path.every((p,i)=>Number.isInteger(p)&&p>=0&&p<c.n&&(i===0||c.dist(v.path[i-1],p)===1))
}
export function recipientNeed(c,a,b){
 const shortage=Math.max(0,.72-b.crop/c.cropMax(b)),energy=Math.max(0,.65-b.energy);
 return (.04+shortage+energy*1.6)*(b.queen?2.8:1)*(b.task==='nurse'?1.15:1);
}
export function unloadingDemand(c,a,near){
 if(!c.landscape||c.isSurface(a.p))return false;
 return near.some(b=>b.crop/c.cropMax(b)<.38||b.energy<.45);
}

// Returning workers retain a short-lived local indication of the food goal
// that failed. No shared map or colony-wide resource estimate is required.
export function adaptFoodGoal(c,a,near){
 if(!c.landscape||a.foodGoal!=='protein'||a.returning||a.cargo||a.material||c.profile.settings.fungus)return false;
 const depleted=a.crop<.18||a.energy<.42;
 const hungry=near.length&&near.filter(b=>b.crop/c.cropMax(b)<.22).length>=Math.ceil(near.length*.6);
 if(!depleted&&!hungry)return false;
 a.foodGoal='sugar';a.memoryIndex=0;a.lastReason='local carbohydrate shortage';c.stats.foodGoalSwitches++;return true
}
export function rejoinMemory(c,a){
 if(!c.profile.settings.memory||a.memoryFood!==a.foodGoal||!a.memory.length)return null;
 const endpoint=a.memory.at(-1);
 // Only invalidate a remembered destination when it is within sensory reach.
 // Empty sites are not remotely revealed to the worker.
 if(c.dist(endpoint,a.p)<=2&&!c.nearbyFood(endpoint,2).some(f=>f.amount>.04&&c.foodMatches(a,f))){a.memory=[];a.memoryIndex=0;c.stats.depletedMemories++;return null}
 if((a.exploreUntil??0)>c.tick)return null;
 const start=Math.max(0,a.memoryIndex-2),end=Math.min(a.memory.length,start+12);
 let best=-1,bestDist=Infinity;
 for(let i=start;i<end;i++){const p=a.memory[i];if(!c.isSurface(p)||c.soil[p])continue;const d=c.dist(p,a.p);if(d<=3&&(d<bestDist||d===bestDist&&i>best)){best=i;bestDist=d}}
 if(best<0)return null;a.memoryIndex=bestDist===0?best+1:best;
 return a.memory[a.memoryIndex]??null;
}

// Unrewarded trips promote temporary exploration, not permanent random wandering.
export function recordForageOutcome(c,a,success){
 if(!c.landscape)return;
 a.emptyTrips=success?0:Math.min(5,(a.emptyTrips??0)+1);
 if(success){a.exploreUntil=0;return}
 if(a.emptyTrips>=2){a.exploreUntil=c.tick+Math.min(120,24*a.emptyTrips);c.stats.explorationTrips++}
}
export function trailConfidence(c,a){return c.landscape&&(a.exploreUntil??0)>c.tick?.20:1}
export function validExploration(c,a){return (a.emptyTrips==null||Number.isInteger(a.emptyTrips)&&a.emptyTrips>=0&&a.emptyTrips<=5)&&(a.exploreUntil==null||Number.isSafeInteger(a.exploreUntil)&&a.exploreUntil>=0&&a.exploreUntil<=c.tick+120)}
