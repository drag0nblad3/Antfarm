import {homeEntrance,homeNursery,sameHome} from './nest-affiliation.mjs';
// Contact-scale home-range cues. Each colony deposits its own marks, not a
// painted territory polygon. Rivals only sample marks at the next cell.
const indexes=new WeakMap();
function index(c){let m=indexes.get(c.territory);if(!m){m=new Map(c.territory.map(v=>[v.p,v]));indexes.set(c.territory,m)}return m}
export function territoryAt(c,p){
 if(!c.landscape||!c.territory||!c.isSurface(p))return 0;
 const v=index(c).get(p);return v?Math.max(0,v.strength*Math.exp(-(c.tick-v.tick)/720)):0
}
export function markTerritory(c,a,p){
 if(!c.landscape||!c.world||!c.isSurface(p)||a.climbHeight>0||a.queen||a.cargo)return;
 if(!a.returning&&a.danger?.kind!=='guard'&&c.dist(p,homeEntrance(c,a))>3)return;
 const m=index(c),v=m.get(p),old=territoryAt(c,p),strength=Math.min(1,old+(a.returning&&a.trailStrength>0?.09:.025));
 if(v){v.strength=strength;v.tick=c.tick}else if(c.territory.length<Math.min(c.surfaceCount,4096)){const item={p,strength,tick:c.tick};c.territory.push(item);m.set(p,item)}
 c.stats.territoryMarks++;
}
export function decayTerritory(c){
 if(!c.landscape||!c.territory||c.tick%360!==0)return;
 const m=index(c);let write=0;
 for(const v of c.territory){if(territoryAt(c,v.p)<.008||c.soil[v.p]){m.delete(v.p);continue}c.territory[write++]=v}
 c.territory.length=write;
}
export function territoryWeight(c,a,p){
 if(!c.world||!c.landscape||!c.isSurface(p)||a.climbHeight>0)return 1;
 const own=territoryAt(c,p),rival=c.world.colonies.reduce((n,b)=>b===c?n:Math.max(n,territoryAt(b,p)),0);
 if(rival<.035)return 1;
 const t=c.profile.settings,caution=t.seed?2.4:t.tandem?2:t.aggression>1?.55:1.15;
 const hunger=Math.max(0,.55-a.energy),loaded=a.returning?1.3:1;
 return 1/(1+caution*loaded*rival/(.35+own+hunger));
}
export function validTerritory(c){
 const list=c.territory,seen=new Set();
 return Array.isArray(list)&&list.length<=Math.min(c.surfaceCount,4096)&&list.every(v=>v&&Number.isInteger(v.p)&&c.isSurface(v.p)&&!seen.has(v.p)&&!!seen.add(v.p)&&Number.isFinite(v.strength)&&v.strength>0&&v.strength<=1&&Number.isSafeInteger(v.tick)&&v.tick>=0&&v.tick<=c.tick)
}
