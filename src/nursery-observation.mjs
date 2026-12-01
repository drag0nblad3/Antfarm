import {allNests} from './nest-registry.mjs';
import {homeEntrance,homeNursery} from './nest-affiliation.mjs';
// Personal, bounded chamber observations. The record is evidence of a visit,
// not a global estimate of the colony's readiness to relocate.
const age=(c,t)=>(c.tick-t)*c.bioMinutes;
const unit=n=>Number.isFinite(n)&&n>=0&&n<=1;
export function observeNursery(c,a,s,near=[],broodNear=[]){
 if(!s.cells.includes(a.p)||c.soil[a.p]||c.isSurface(a.p))return false;
 const old=a.nurseryObservation;
 if(old?.p===s.p&&age(c,old.tick)<30)return false;
 const cells=[a.p,...c.neighbors(a.p)].filter(p=>s.cells.includes(p)&&!c.soil[p]);
 const resident=near.filter(b=>b!==a&&(homeEntrance(c,b)===s.p||b.satelliteDuty?.p===s.p&&b.satelliteDuty.phase==='resident')&&s.cells.includes(b.p)&&c.dist(a.p,b.p)<=1&&b.energy>.35&&b.injury<.5);
 const brood=broodNear.filter(b=>cells.includes(b.p));
 const fungus=c.gardens.filter(g=>cells.includes(g.p)&&g.health>.4).reduce((n,g)=>n+g.biomass,0);
 a.nurseryObservation={p:s.p,tick:c.tick,cell:a.p,open:cells.length,moisture:c.moisture[a.p],pathogen:c.pathogen[a.p],residents:Math.min(6,resident.length+1),brood:Math.min(999,brood.length),fungus};
 c.stats.nurseryObservations++;return true
}
export function exchangeNurseryObservation(c,a,near){
 if(!c.landscape||a.queen||c.isSurface(a.p)||c.dist(a.p,homeNursery(c,a))>4||(c.tick+a.id)%24!==0)return false;
 const old=a.nurseryReport;
 const b=near.filter(b=>b!==a&&!b.queen&&c.dist(a.p,b.p)<=1&&b.nurseryObservation&&age(c,b.nurseryObservation.tick)<720).sort((b,d)=>d.nurseryObservation.tick-b.nurseryObservation.tick||b.id-d.id)[0];
 if(!b||old&&old.tick>=b.nurseryObservation.tick)return false;
 a.nurseryReport={...b.nurseryObservation,source:b.id};c.stats.nurseryReports++;return true
}
export function validNurseryObservation(c,a){
 const valid=r=>r&&allNests(c).some(s=>s.p===r.p&&s.cells.includes(r.cell))&&Number.isSafeInteger(r.tick)&&r.tick>=0&&r.tick<=c.tick&&Number.isInteger(r.open)&&r.open>=1&&r.open<=7&&unit(r.moisture)&&unit(r.pathogen)&&Number.isInteger(r.residents)&&r.residents>=1&&r.residents<=6&&Number.isInteger(r.brood)&&r.brood>=0&&r.brood<=999&&Number.isFinite(r.fungus)&&r.fungus>=0&&r.fungus<=700;
 return (a.nurseryObservation==null||valid(a.nurseryObservation))&&(a.nurseryReport==null||valid(a.nurseryReport)&&Number.isSafeInteger(a.nurseryReport.source)&&a.nurseryReport.source>=c.idBase&&a.nurseryReport.source<c.idBase+1000000&&a.nurseryReport.source!==a.id)
}
