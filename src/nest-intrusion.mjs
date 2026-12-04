import {rememberedStress} from './nest-scouting.mjs';
// Opportunistic nest probing, not organized army-ant raids. The ant must
// encounter an entrance and walk every underground step itself.
import {allNests} from './nest-registry.mjs';
import {canEnterLayer} from './layer-occupancy.mjs';
function enterable(c,p){return !c.soil[p]&&canEnterLayer(c,p)}
export function intrusionStep(c,a){
 if(!c.landscape||!c.world||a.queen||a.climbHeight>0||a.cargo||a.material&&!(a.intrusion?.inspection&&a.intrusion.leaving&&a.material.type==='seeds')||a.carryingBrood!=null||a.tandemRole)return false;
 let r=a.intrusion;
 if(!r){
  if(!c.isSurface(a.p)||a.task!=='forage'||a.returning||a.energy<.55||a.injury>.15)return false;
  const rival=c.world.colonies.filter(other=>other!==c).map(other=>({other,home:allNests(other).find(s=>c.dist(a.p,s.p)<=1)})).find(v=>v.home);
  if(!rival)return false;
  // A scout responds to a quiet, accessible shaft and its own need for a
  // home. Abandonment metadata is not an agent sensory input.
  const [x,z]=c.xyz(rival.home.p),below=c.id(x,z,1);
  const inspect=!!a.scout&&rememberedStress(c,a)>=.35&&a.water>.4&&a.crop>.15&&below!=null&&!c.soil[below]&&c.alarm[rival.home.p]<.35&&!c.world.rivals(c,rival.home.p).length&&!c.world.rivals(c,below).length;
  if(!inspect&&(a.foodGoal!=='protein'||a.protein>.45||c.profile.settings.aggression<=1))return false;
  if(c.rand()>(inspect?.12:.045))return false;
  const entrance=rival.home.p;
  if(a.p!==entrance){const from=a.p;if(!c.move(a,entrance))return false;a.route.push(from);if(a.route.length>220)a.route.shift()}
  r=a.intrusion={entrance,other:rival.other.idBase,trace:[a.p],started:c.tick,leaving:false,...(inspect?{inspection:true,seen:0,wet:0,pathogen:0,contacts:0}: {})};
  if(inspect)c.stats.foreignNestInspections++;
  c.stats.nestProbes++;c.observeInteraction?.('intrusion',a);return true;
 }
 const other=c.world.colonies.find(v=>v.idBase===r.other);
 if(!other){delete a.intrusion;return false}
 if(a.danger?.kind==='retreat'&&a.danger.until>c.tick||a.injury>.2||a.energy<.40||c.tick-r.started>36||r.trace.length>=14||c.world.rivals(c,a.p).length>=2)r.leaving=true;
 if(!r.leaving&&!c.isSurface(a.p)&&r.inspection){
  r.seen++;r.wet=Math.max(r.wet,c.moisture[a.p]);r.pathogen=Math.max(r.pathogen,c.pathogen[a.p]);r.contacts+=c.world.rivals(c,a.p).length;
  if(r.contacts||r.wet>.86||r.pathogen>.5||a.water<.3||r.seen>=8)r.leaving=true;
  // Physically recover a small load from an encountered unattended store.
  // Absence of defenders here does not imply that the whole nest is empty.
  if(!r.leaving&&c.profile.settings.seed&&!a.material&&r.pathogen<.3){
   const g=other.granaries.find(g=>g.p===a.p&&g.amount>.01);
   if(g){const amount=Math.min(.4,g.amount);g.amount-=amount;a.material={type:'seeds',amount};c.stats.foreignSeedsRecovered+=amount;other.stats.foreignSeedsLost+=amount;r.leaving=true;c.observeInteraction?.('harvest',a,{p:a.p,type:'seeds'},amount)}
  }
 }
 if(!r.leaving&&!r.inspection&&!c.isSurface(a.p)){
  const victim=other.localBrood(a.p).find(b=>!other.ants.some(v=>v.carryingBrood===b.id));
  if(victim&&c.rand()<.30){
   const q=Math.min(1-a.protein,.18+.17*Math.max(0,Math.min(1,victim.nutrition)));
   if(q>.04){
    other.brood.splice(other.brood.indexOf(victim),1);other.broodBuckets?.get(victim.p)?.delete(victim);
    a.protein+=q;c.stats.harvestProtein+=q;c.stats.broodRaids++;c.world.recordRival(c,other,'raids');other.stats.broodRaided++;other.stats.broodLosses++;
    other.alarm[victim.p]=Math.min(10,other.alarm[victim.p]+1.1);
    c.observeInteraction?.('broodRaid',a,{p:victim.p},q);r.leaving=true;
   }
  }
 }
 if(r.leaving){
  if(a.p===r.entrance){if(r.inspection&&r.seen>0){a.foreignNestObservation={p:r.entrance,other:r.other,tick:c.tick,visited:r.seen,wet:r.wet,pathogen:r.pathogen,contacts:r.contacts};c.stats.foreignNestReports++}delete a.intrusion;a.returning=true;a.trailStrength=0;c.stats.nestProbeReturns++;return true}
  const i=r.trace.lastIndexOf(a.p),p=r.trace[i-1];
  if(p!=null&&enterable(c,p)&&c.dist(a.p,p)===1){if(c.move(a,p))r.trace.length=i;return true}
  // If a tunnel has collapsed, locally seek the already known exit without
  // inventing a route through soil. Never jump over a blocked cell.
  const next=c.neighbors(a.p).filter(p=>enterable(c,p)&&(!c.isSurface(p)||p===r.entrance)).sort((p,q)=>c.dist(p,r.entrance)-c.dist(q,r.entrance));
  if(next.length&&c.move(a,next[0])){const k=r.trace.lastIndexOf(a.p);if(k>=0)r.trace.length=k+1;else {r.trace.push(a.p);if(r.trace.length>64)r.trace.shift()}}
  return true;
 }
 const candidates=c.neighbors(a.p).filter(p=>!c.isSurface(p)&&enterable(c,p)&&!r.trace.includes(p));
 if(!candidates.length){r.leaving=true;return true}
 const p=c.weighted(candidates,candidates.map(p=>1/(1+c.occ[p]+c.alarm[p])));
 if(c.move(a,p))r.trace.push(p);
 return true;
}
export function validIntrusion(c,a){
 const r=a.intrusion;
 return r==null||c.landscape&&!a.queen&&Number.isInteger(r.entrance)&&c.isSurface(r.entrance)&&Number.isSafeInteger(r.other)&&r.other!==c.idBase&&Number.isSafeInteger(r.started)&&r.started>=0&&r.started<=c.tick&&typeof r.leaving==='boolean'&&Array.isArray(r.trace)&&r.trace.length>=1&&r.trace.length<=64&&r.trace.every((p,i)=>Number.isInteger(p)&&p>=0&&p<c.n&&(i===0||c.dist(p,r.trace[i-1])===1))&&r.trace.at(-1)===a.p&&(r.inspection==null||r.inspection===true&&Number.isSafeInteger(r.seen)&&r.seen>=0&&r.seen<=8&&[r.wet,r.pathogen].every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&Number.isSafeInteger(r.contacts)&&r.contacts>=0)
}

export function validForeignNestObservation(c,a){
 const v=a.foreignNestObservation;return v==null||c.landscape&&c.isSurface(v.p)&&Number.isSafeInteger(v.other)&&v.other!==c.idBase&&Number.isSafeInteger(v.tick)&&v.tick>=0&&v.tick<=c.tick&&Number.isSafeInteger(v.visited)&&v.visited>=1&&v.visited<=8&&[v.wet,v.pathogen].every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&Number.isSafeInteger(v.contacts)&&v.contacts>=0
}
