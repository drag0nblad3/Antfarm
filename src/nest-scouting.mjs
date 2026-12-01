import {homeEntrance,homeNursery} from './nest-affiliation.mjs';
// Local nest assessment and communication. A report is not a visit.
// No colony-level choice, remote hazard queries or teleportation.
import {assessNestSite,sitePressure} from './nest-sites.mjs';
import {floodAt} from './surface-hydrology.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const minutes=(c,t)=>(c.tick-t)*c.bioMinutes;
const recent=(c,t)=>minutes(c,t)<=7*1440;
const surface=(c,a)=>c.isSurface(a.p)&&!(a.climbHeight>0);
const home=(c,a)=>surface(c,a)?c.dist(a.p,homeEntrance(c,a))<=3:!c.isSurface(a.p)&&c.dist(a.p,homeNursery(c,a))<=6;
export function rememberedStress(c,a){
 const h=a.nestStress;
 return h?clamp(h.level*Math.exp(-minutes(c,h.tick)/2880)):0;
}
export function observeHomeStress(c,a){
 if(!c.landscape||a.queen||!home(c,a))return false;
 const old=a.nestStress;
 if(old&&minutes(c,old.tick)<30)return false;
 const p=a.p,above=surface(c,a),wet=clamp(Math.max(0,(c.moisture[p]??0)-.65)*3),pathogen=clamp(c.pathogen[p]??0);
 const pressure=above?sitePressure(c,p):0;
 const alarm=clamp((c.alarm[p]??0)/2);
 const water=above?Math.max(wet,clamp(floodAt(c,p))):wet;
 const local=Math.max(water,pathogen*.8,pressure,alarm*.65);
 // A single alarm cannot create sustained stress. Continued adverse samples
 // increase the remembered level; absence and elapsed time reduce it.
 const elapsed=old?Math.min(180,minutes(c,old.tick)):30;
 const alpha=1-Math.exp(-elapsed/240);
 a.nestStress={level:clamp(rememberedStress(c,a)*(1-alpha)+alpha*local),tick:c.tick};
 return true;
}
export function observeNestCandidate(c,a,force=false){
 if(!c.landscape||a.queen||a.homeNest!=null||a.returning||a.cargo||a.material||a.carryingBrood!=null||!a.scout||!surface(c,a)||c.dist(a.p,c.entrance)<5)return false;
 if(!force&&(c.tick+a.id)%12!==0)return false;
 const old=(a.nestObservations??[]).filter(v=>recent(c,v.tick));
 const prior=old.find(v=>v.p===a.p);
 if(prior&&minutes(c,prior.tick)<60)return false;
 const site=assessNestSite(c,a.p);
 if(!site||!prior&&site.quality<.12)return false;
 // A true repeat requires at least an hour away from the last assessment.
 const item={p:a.p,quality:site.quality,tick:c.tick,visits:Math.min(8,(prior?.visits??0)+1)};
 const next=old.filter(v=>v.p!==a.p);
 next.push(item);
 next.sort((x,y)=>y.quality-x.quality||y.tick-x.tick||x.p-y.p);
 a.nestObservations=next.slice(0,4);
 c.stats.nestSiteVisits++;
 if(prior)c.stats.nestSiteRevisits++;
 return true;
}
export function exchangeNestReport(c,a,near){
 if(!c.landscape||a.queen||!home(c,a)||rememberedStress(c,a)<.25)return false;
 const cadence=c.profile.settings.tandem?12:c.profile.settings.encounter?36:24;
 if((c.tick+a.id)%cadence!==0)return false;
 const previous=a.nestReport;
 const candidates=[];
 for(const b of near){
  if(b.queen||b.injury>=1||!home(c,b)||c.dist(a.p,b.p)>1)continue;
  for(const v of b.nestObservations??[])if(recent(c,v.tick)&&v.quality>=.32)candidates.push({...v,source:b.id});
 }
 candidates.sort((x,y)=>y.quality-x.quality||y.visits-x.visits||y.tick-x.tick||x.source-y.source);
 const best=candidates[0];
 if(!best||previous&&recent(c,previous.tick)&&(previous.source===best.source&&previous.p===best.p&&previous.tick>=best.tick||previous.quality>best.quality))return false;
 a.nestReport=best;c.stats.nestSiteReports++;return true;
}
export function chooseNestRevisit(c,a){
 if(!c.landscape||rememberedStress(c,a)<.35)return null;
 const direct=(a.nestObservations??[]).filter(v=>recent(c,v.tick)&&minutes(c,v.tick)>=60);
 const report=a.nestReport;
 const options=[...direct,...(report&&recent(c,report.tick)&&!(a.nestObservations??[]).some(v=>v.p===report.p&&v.tick>=report.tick)?[report]:[])];
 options.sort((x,y)=>y.quality-x.quality||x.visits-y.visits||x.p-y.p);
 const best=options[0];
 return best&&best.quality>=.32?best.p:null;
}
export function nestScoutMetrics(c){
 const sites=new Map();
 for(const a of c.ants)for(const v of a.nestObservations??[])if(recent(c,v.tick)){
  let s=sites.get(v.p);if(!s)sites.set(v.p,s={p:v.p,observers:0,visits:0,quality:0,committed:0});
  s.observers++;s.visits+=v.visits;s.quality+=v.quality;
  const r=a.nestCommitment;if(r?.p===v.p&&minutes(c,r.tick)<45&&surface(c,a)&&c.dist(a.p,v.p)<=1&&!a.cargo&&!a.returning&&rememberedStress(c,a)>=.35)s.committed++;
 }
 return [...sites.values()].map(s=>({...s,quality:s.quality/s.observers})).sort((a,b)=>b.observers-a.observers||b.quality-a.quality||a.p-b.p).slice(0,8);
}
export function validNestScout(c,a){
 const h=a.nestStress,o=a.nestObservations,r=a.nestReport;
 const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=c.tick;
 const unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
 const record=v=>v&&Number.isInteger(v.p)&&c.isSurface(v.p)&&tick(v.tick)&&unit(v.quality)&&Number.isInteger(v.visits)&&v.visits>=1&&v.visits<=8;
 if(h!=null&&(!c.landscape||a.queen||!tick(h.tick)||!unit(h.level)))return false;
 if(o!=null&&(!c.landscape||a.queen||!Array.isArray(o)||o.length>4||!o.every(record)||new Set(o.map(v=>v.p)).size!==o.length))return false;
 if(r!=null&&(!c.landscape||a.queen||!record(r)||!Number.isSafeInteger(r.source)||r.source<0||r.source===a.id))return false;
 return a.scout?.nestVisit==null||a.scout.nestVisit===true;
}
