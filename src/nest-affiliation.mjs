import {allNests,nestById} from './nest-registry.mjs';
// A nest is a local home within a colony, not a different type of worker.
// Legacy primary anchors and secondary project records are storage adapters.
// Stable colony identity is unchanged. A home key is the known entrance cell.
export function nestAt(c,entrance){
 const s=allNests(c).find(s=>s.p===(entrance??c.entrance));
 return s?{id:s.nestId,entrance:s.p,nursery:s.nursery,cells:s.cells,record:s}:null
}
export function nestHomes(c){return allNests(c).map(s=>nestAt(c,s.p))}
export function homeEntrance(c,a){return a?.homeId!=null?nestById(c,a.homeId)?.p??c.entrance:a?.homeNest??c.entrance}
export function homeNursery(c,a){return a?.homeId!=null?nestById(c,a.homeId)?.nursery??c.queenCell:a?.homeNest==null?c.queenCell:nestAt(c,a.homeNest)?.nursery??c.queenCell}
export const sameHome=(c,a,b)=>homeEntrance(c,a)===homeEntrance(c,b);
export function nestAtCell(c,p){return c.secondaryNests?.find(s=>s.p===p||s.cells.includes(p))??null}
export function validAffiliation(c,a){
 if(a.homeId!=null){const s=nestById(c,a.homeId);return Number.isSafeInteger(a.homeId)&&!!s&&s.completed!=null&&(s.nestId===0?a.homeNest==null:a.homeNest===s.p)}
 return a.homeNest==null||Number.isSafeInteger(a.homeNest)&&a.homeNest!==c.entrance&&!!c.secondaryNests?.some(s=>s.p===a.homeNest&&s.completed!=null)
}
// Adopt only where the worker physically is. Clear home-specific routes,
// not its physiology, learned nest link, age, thresholds or colony identity.
export function adoptHome(c,a,entrance){
 const h=nestAt(c,entrance);
 if(!h||a.queen||a.intrusion||a.cargo||a.material||a.carryingBrood!=null||a.tandemRole||a.nestTransfer||a.secondaryWork||a.nestJourney)return false;
 if(!h.cells.includes(a.p)||h.record.completed==null||c.soil[a.p]||c.moisture[a.p]>=.86)return false;
 if(homeEntrance(c,a)===h.entrance)return false;
 a.homeId=h.id;if(h.id!==0)a.homeNest=h.entrance;else delete a.homeNest;
 delete a.satelliteDuty;delete a.navPlan;delete a.delivery;delete a.scout;delete a.nestLinkTrace;delete a.nestCommitment;delete a.nestPilot;
 delete a.returnRetry;delete a.nestRetry;
 a.route=[];a.memory=[];a.memoryIndex=0;a.tunnelMemory=[];a.tunnelTrace=[];a.trip=0;a.trailStrength=0;a.returning=false;a.task='nurse';a.decision=c.tick;
 return true
}
export function adoptResident(c,a){
 const j=a.satelliteDuty;
 if(j?.phase!=='resident'||j.retire)return false;
 return adoptHome(c,a,j.p)
}
// Check ownership at the actual excavation frontier. No remote search and
// no fixed chamber size; available soil, shared occupancy and task cues limit growth.
export function allowedHomeDig(c,a,q){
 if(!Number.isSafeInteger(q)||c.isSurface(q)||!c.soil[q]||c.soil[q]===255||c.protectedCell(q))return false;
 const h=homeEntrance(c,a),s=a.homeNest!=null?nestAtCell(c,a.p):null;
 if(a.homeNest!=null&&(!s||s.p!==h||c.moisture[q]>.86))return false;
 const colonies=c.world?.colonies??[c];
 const adjacent=c.neighbors(q);
 for(const o of colonies)for(const other of o.secondaryNests??[])if(other!==s&&(other.cells.includes(q)||adjacent.some(p=>other.cells.includes(p))))return false;
 if(s&&!s.cells.includes(q)&&adjacent.some(p=>!c.isSurface(p)&&!c.soil[p]&&!s.cells.includes(p)))return false;
 return true
}
export function excavateHome(c,a,q){
 if(!allowedHomeDig(c,a,q)||c.dist(a.p,q)!==1||a.cargo||a.material||a.carryingBrood!=null)return false;
 const s=a.homeNest!=null?nestAtCell(c,a.p):null;
 if(!s&&c.primaryNest&&!c.primaryNest.cells.includes(q)){c.primaryNest.cells.push(q);c.primaryNest.lastWork=c.tick}
 if(s){const repair=s.cells.includes(q);if(!repair){s.cells.push(q);c.stats.satelliteExtensions++}c.stats[repair?'satelliteRepairDigs':'satelliteExpansionDigs']++;c.stats.secondaryDigs++;s.lastWork=c.tick}
 c.soil[q]--;c.digScent[q]+=1;for(const k of c.neighbors(q))c.digScent[k]+=.25;c.stats.dug++;a.cargo='soil';if(s&&!c.soil[q])c.stats.satelliteCellsOpened++;
 c.observeInteraction?.('dig',a,{p:q});return true
}
