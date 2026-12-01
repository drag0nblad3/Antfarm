// Resident-driven, bounded additions to the original chamber. The five
// founding cells stay the stable nursery/shaft anchors. Soil moves physically.
import {MAX_SECONDARY_CELLS,secondaryPath,secondaryLocalStep,secondaryNurseryCell} from './secondary-nests.mjs';
import {unloadSolidCargo} from './cargo-logistics.mjs';
const elapsed=(c,t)=>(c.tick-t)*c.bioMinutes;
const safe=(c,p)=>c.moisture[p]<.78&&c.pathogen[p]<.35&&c.alarm[p]<.5;
const belongs=(c,s,q)=>(c.world?.colonies??[c]).some(o=>o.secondaryNests.some(v=>v!==s&&(v.p===q||v.cells.includes(q))));
function available(c,s,q){
 if(c.isSurface(q)||c.soil[q]<1||c.soil[q]===255||!safe(c,q)||c.protectedCell(q)||belongs(c,s,q)||c.dist(q,s.p)>8)return false;
 return !c.neighbors(q).some(p=>!c.isSurface(p)&&!s.cells.includes(p)&&!c.soil[p]||belongs(c,s,p))
}
function candidate(c,a,s,near,brood){
 const adjacent=c.neighbors(a.p);
 // Repair a previously reserved cell first. Never mine rock or another nest.
 const repair=adjacent.find(q=>s.cells.includes(q)&&c.soil[q]>0&&c.soil[q]<255&&safe(c,q)&&!c.protectedCell(q));
 if(repair!=null)return {target:repair,repair:true};
 if(s.cells.length>=MAX_SECONDARY_CELLS)return null;
 const localWorkers=near.filter(b=>b!==a&&b.satelliteDuty?.p===s.p&&b.satelliteDuty.phase==='resident'&&c.dist(a.p,b.p)<=1);
 const localOpen=adjacent.filter(q=>s.cells.includes(q)&&!c.soil[q]).length+1;
 const localBrood=brood.filter(b=>s.cells.includes(b.p)&&c.dist(a.p,b.p)<=1);
 const garden=c.gardens.some(g=>s.cells.includes(g.p)&&c.dist(a.p,g.p)<=1&&g.biomass>=2&&g.health>.4);
 // Need must be encountered in the actual chamber, not inferred from colony size.
 if(localBrood.length+localWorkers.length<localOpen*2&&!garden)return null;
 const [,,y]=c.xyz(a.p);if(y<3)return null;
 const choices=adjacent.filter(q=>!s.cells.includes(q)&&c.xyz(q)[2]>=3&&available(c,s,q));
 choices.sort((p,q)=>Math.abs(c.moisture[p]-.55)-Math.abs(c.moisture[q]-.55)||c.soil[p]-c.soil[q]||p-q);
 return choices.length?{target:choices[0],repair:false}:null
}
export function startSatelliteMaintenance(c,a,s,j,near,brood){
 if(j.phase!=='resident'||a.cargo||a.material||a.carryingBrood!=null||a.energy<.7||a.water<.55||a.crop<.35||a.injury>.2||!s.cells.includes(a.p)||!safe(c,a.p))return false;
 if((c.tick+a.id)%24!==0)return false;
 const others=near.filter(b=>b!==a&&b.satelliteDuty?.p===s.p&&b.satelliteDuty.phase==='resident'&&c.dist(a.p,b.p)<=1&&b.energy>.4&&b.water>.3&&b.injury<.4);
 if(brood.some(b=>b.stage!=='pupa'&&c.dist(a.p,b.p)<=1)&&!others.length)return false;
 // A worker cannot start hauling from a chamber whose exit is already blocked.
 if(!secondaryPath(c,a,s,s.p))return false;
 const v=candidate(c,a,s,near,brood);if(!v)return false;
 const q=v.target;
 if(!v.repair){s.cells.push(q);c.stats.satelliteExtensions++}
 c.soil[q]--;a.cargo='soil';c.stats.dug++;c.stats.secondaryDigs++;c.stats[v.repair?'satelliteRepairDigs':'satelliteExpansionDigs']++;
 c.digScent[q]+=1;s.lastWork=c.tick;c.observeInteraction?.('dig',a,{p:q});
 if(!c.soil[q])c.stats.satelliteCellsOpened++;
 j.maintenance={target:q,origin:a.p,started:c.tick,stage:'haul',repair:v.repair};j.phase='maintenance';j.since=c.tick;j.blocked=0;a.task='dig';return true
}
export function satelliteMaintenanceStep(c,a,s,j){
 const m=j.maintenance;if(!m)return false;
 const finish=()=>{delete j.maintenance;j.localReturn=true;j.phase='deliver';j.since=c.tick;j.blocked=0;a.task='nurse';a.returning=false};
 if(m.stage==='haul'){
  if(!a.cargo){m.stage='return';return true}
  if(s.cells.includes(a.p)){if(!secondaryLocalStep(c,a,s,s.p))j.blocked++;return true}
  if(!c.isSurface(a.p))return true;
  if(a.p===s.p){
   for(const q of c.neighbors(a.p).filter(q=>c.isSurface(q)&&!c.soil[q]&&!c.protectedCell(q)&&!belongs(c,s,q)))if(c.move(a,q))return true;
   j.blocked++;return true
  }
  if(unloadSolidCargo(c,a)){c.stats.satelliteMaintenanceDumps++;m.stage='return';j.blocked=0}
  return true
 }
 if(a.energy<.4||a.water<.25||a.injury>.35||elapsed(c,m.started)>240){
  delete j.maintenance;j.phase='home';j.retire=true;j.since=c.tick;j.blocked=0;a.returning=true;a.task='forage';return true
 }
 if(c.isSurface(a.p)){
  const q=a.p===s.p?s.cells[0]:s.p;
  if(c.dist(a.p,q)===1&&!c.soil[q]&&c.move(a,q))j.blocked=0;else j.blocked++;
  if(j.blocked>=12){delete j.maintenance;j.phase='home';j.retire=true;j.since=c.tick;j.blocked=0}
  return true
 }
 if(!s.cells.includes(a.p))return true;
 const q=secondaryNurseryCell(s);
 if(a.p===q){finish();return true}
 if(!secondaryPath(c,a,s,q)){delete j.maintenance;j.phase='home';j.retire=true;j.since=c.tick;j.blocked=0;return true}
 secondaryLocalStep(c,a,s,q);return true
}
export function validSatelliteMaintenance(c,s,j,a){
 const m=j.maintenance;if(j.phase!=='maintenance')return m==null;
 return !!m&&s.cells.includes(m.target)&&s.cells.includes(m.origin)&&c.dist(m.origin,m.target)===1&&Number.isSafeInteger(m.started)&&m.started>=0&&m.started<=c.tick&&typeof m.repair==='boolean'&&['haul','return'].includes(m.stage)&&(m.stage==='haul'?a.cargo==='soil':!a.cargo)
}
