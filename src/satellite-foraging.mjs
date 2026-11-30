// Local surface excursions anchored to a secondary entrance. These workers
// do not use the primary nest's food trail, or query remote food locations.
import {secondaryLocalStep} from './secondary-nests.mjs';
import {localContest} from './rival-learning.mjs';
import {waterFromFood} from './physiology.mjs';
import {assessNestSite} from './nest-sites.mjs';
const elapsed=(c,t)=>(c.tick-t)*c.bioMinutes;
const surface=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const suitable=(c,p)=>c.isSurface(p)&&!c.soil[p]&&(c.alarm[p]??0)<.65;
export function startSatelliteForage(c,a,s,j,near,brood,requestedGoal=null){
 if(!c.landscape||a.energy<.48||a.water<.45||a.crop<.12||a.injury>.2||a.cargo||a.material||a.carryingBrood!=null)return false;
 // Leave a nurse with dependent brood; pupae alone can tolerate a short trip.
 const dependent=brood.some(b=>b.stage==='larva'||b.stage==='egg');
 const other=near.some(b=>b.satelliteDuty?.p===s.p&&b.satelliteDuty.phase==='resident'&&b.injury<.5&&b.energy>.35);
 if(dependent&&!other)return false;
 const protein=brood.some(b=>b.stage==='larva'&&b.nutrition<.8)&&a.protein<.2;
 if(c.profile.settings.fungus&&protein&&requestedGoal!=='leaves')return false;
 j.forage={path:[],started:c.tick,back:false,blocked:0,goal:requestedGoal??(protein?'protein':'sugar')};
 j.phase='localForage';j.since=c.tick;j.blocked=0;
 a.task='forage';a.returning=false;a.trailStrength=0;c.stats.satelliteForageTrips++;return true;
}
function trace(f,p){
 const i=f.path.lastIndexOf(p);
 if(i>=0)f.path.length=i+1;else f.path.push(p);
}
function returnToNursery(c,a,j,failed=false){
 delete j.forage;j.phase='deliver';j.since=c.tick;j.blocked=0;j.localReturn=true;
 a.task='nurse';a.returning=false;
 if(failed)c.stats.satelliteForageFailures++;
}
function allowed(c,a,f,goal){
 if(f.elevated||f.amount<=.04||!suitable(c,f.p))return false;
 if(f.type==='seeds')return c.profile.settings.seed&&!a.material;
 if(f.type==='leaves')return c.profile.settings.fungus&&goal==='leaves'&&!a.material;
 if(goal==='leaves')return false;
 if(f.type==='aphids'&&!c.profile.settings.aphids)return false;
 return goal==='protein'?['protein','insects'].includes(f.type)&&a.protein<.8:['sugar','aphids'].includes(f.type)&&a.crop<c.cropMax(a)-.04;
}
export function satelliteHarvest(c,a,f,goal){
 if(!allowed(c,a,f,goal)||c.dist(a.p,f.p)>1||!surface(c,a)||!c.food.includes(f))return false;
 const seed=f.type==='seeds',leaf=f.type==='leaves',protein=['protein','insects'].includes(f.type);
 const q=Math.min(f.amount,.8*a.size,seed||leaf?1:protein?1-a.protein:c.cropMax(a)-a.crop);
 if(q<=.04||c.rand()>=.8*localContest(c,a,f.p))return false;
 f.amount-=q;
 if(seed){a.material={type:'seeds',amount:q};c.stats.seedHarvest+=q}
 else if(leaf){a.material={type:'leaves',amount:q*.85};a.crop=Math.min(c.cropMax(a),a.crop+q*.15);c.stats.leafHarvest+=q}
 else if(protein){a.protein+=q;c.stats.harvestProtein+=q;if(f.carrion)c.stats.antScavenged+=q}
 else{a.crop+=q;waterFromFood(c,a,q*.20,'food');c.stats.harvestSugar+=q;if(f.type==='aphids')c.stats.aphidVisits++}
 if(c.world?.foreignNearby(c,f.p))c.stats.contestedHarvests++;
 c.stats.satelliteFoodHarvested+=q;c.observeInteraction?.('harvest',a,{p:f.p,type:f.type},q);
 return true;
}
export function satelliteForageStep(c,a,s,j){
 const f=j.forage;if(!f)return false;
 if(s.cells.includes(a.p)){
  if(f.back){returnToNursery(c,a,j);return true}
  if(!secondaryLocalStep(c,a,s,s.p))f.blocked++;
  return true
 }
 if(!surface(c,a)){returnToNursery(c,a,j,true);return true}
 if(!f.path.length){if(a.p!==s.p){j.retire=true;delete j.forage;j.phase='home';j.since=c.tick;c.stats.satelliteForageFailures++;return true}f.path.push(s.p)}
 if(a.energy<.32||a.water<.25||a.injury>.3||elapsed(c,f.started)>180||c.dist(a.p,s.p)>=12||f.path.length>=40||c.alarm[a.p]>.6)f.back=true;
 if(f.back){
  if(a.p===s.p){
   const v=assessNestSite(c,s.p);
   if(!v||v.water>.4||v.pressure>.3||c.alarm[s.p]>.7){j.retire=true;delete j.forage;j.phase='home';j.since=c.tick;return true}
   if(c.move(a,s.cells[0])){returnToNursery(c,a,j);c.stats.satelliteForageReturns++}
   return true
  }
  const i=f.path.indexOf(a.p);
  const q=i>0?f.path[i-1]:c.neighbors(a.p).find(q=>f.path.includes(q)&&suitable(c,q));
  if(q!=null&&suitable(c,q)&&c.move(a,q)){trace(f,a.p);f.blocked=0;c.stats.satelliteForageSteps++}
  else if(++f.blocked>=12){ // do not delete the physical load on a failed route
   j.retire=true;delete j.forage;j.phase='home';j.since=c.tick;j.blocked=0;c.stats.satelliteForageFailures++;
  }
  return true
 }
 const food=c.nearbyFood(a.p,3).filter(v=>allowed(c,a,v,f.goal)).sort((v,w)=>c.foodPreference(a,w)-c.foodPreference(a,v)||c.dist(a.p,v.p)-c.dist(a.p,w.p))[0];
 if(food&&c.dist(a.p,food.p)<=1&&satelliteHarvest(c,a,food,f.goal)){f.back=true;return true}
 const ns=c.neighbors(a.p).filter(q=>suitable(c,q)&&c.dist(q,s.p)<=12);
 if(!ns.length){f.back=true;return true}
 const weights=ns.map(q=>(f.path.includes(q)?.12:1)*(food?Math.exp(Math.max(-2,Math.min(2,c.dist(a.p,food.p)-c.dist(q,food.p)))):1)/(1+c.occ[q]));
 const q=c.weighted(ns,weights);
 if(c.move(a,q)){trace(f,a.p);f.blocked=0;c.stats.satelliteForageSteps++}else if(++f.blocked>=6)f.back=true;
 return true
}
export function storeSatelliteSeeds(c,a,s){
 if(a.material?.type!=='seeds'||!s.cells.includes(a.p))return false;
 // Store only in the actual open dry cells the worker can touch.
 const choices=[a.p,...c.neighbors(a.p)].filter(p=>s.cells.includes(p)&&!c.soil[p]&&c.moisture[p]<.65&&c.pathogen[p]<.35);
 if(!choices.length)return false;
 choices.sort((p,q)=>Math.abs(c.moisture[p]-.32)-Math.abs(c.moisture[q]-.32)||p-q);
 const p=choices[0];let g=c.granaries.find(g=>g.p===p);
 if(!g){g={p,amount:0};c.granaries.push(g)}
 g.amount+=a.material.amount;c.stats.seedStored+=a.material.amount;c.stats.satelliteSeedsStored+=a.material.amount;
 a.material=null;c.observeInteraction?.('dump',a);return true
}
export function validSatelliteForage(c,s,f){
 return !!s&&!!f&&Array.isArray(f.path)&&f.path.length<=40&&(!f.path.length||f.path[0]===s.p)&&new Set(f.path).size===f.path.length&&f.path.every((p,i)=>Number.isInteger(p)&&c.isSurface(p)&&c.dist(p,s.p)<=12&&(!i||c.dist(p,f.path[i-1])===1))&&Number.isSafeInteger(f.started)&&f.started>=0&&f.started<=c.tick&&typeof f.back==='boolean'&&Number.isSafeInteger(f.blocked)&&f.blocked>=0&&['sugar','protein','leaves'].includes(f.goal)
}
