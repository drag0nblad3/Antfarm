// Candidate assessments use only the observed cell and its immediate
// surroundings. No global optimal-site search or remote rival nest knowledge.
import {territoryAt} from './territory.mjs';
import {floodAt} from './surface-hydrology.mjs';
import {shelterAt} from './surface-ecology.mjs';
// Assess only the visible shaft and immediately connected chambers, never
// the owner's vacancy clock or distant occupants.
export function inspectExistingShaft(c,p){
 if(!c.isSurface(p)||c.soil[p])return null;
 const [x,z]=c.xyz(p);if(!c.valid(x,z,1))return null;
 const q=c.id(x,z,1);if(c.soil[q])return null;
 const cells=[q,...c.neighbors(q).filter(v=>!c.isSurface(v)&&!c.soil[v])];
 return {open:cells.length,wet:Math.max(...cells.map(v=>c.moisture[v])),pathogen:Math.max(...cells.map(v=>c.pathogen?.[v]??0)),occupied:cells.reduce((n,v)=>n+(c.occ?.[v]??0),0)}
}
const clamp=v=>Math.max(0,Math.min(1,v));
export function sitePressure(c,p){
 if(!c.landscape||!c.isSurface(p)||!c.world)return 0;
 let pressure=0;
 for(const q of [p,...c.neighbors(p).filter(q=>c.isSurface(q))]){
  const scale=q===p?1:.4;
  for(const rival of c.world.colonies)if(rival!==c)pressure+=scale*territoryAt(rival,q);
  for(const ant of c.world.cells.get(q)??[])if(c.world.ownerOf(ant)!==c&&ant.injury<1&&!(ant.climbHeight>0))pressure+=scale*.2*(ant.size??1);
 }
 return clamp(pressure);
}
export function assessNestSite(c,p){
 if(!c.landscape||!c.isSurface(p)||c.soil[p])return null;
 const [x,z]=c.xyz(p);
 if(!c.valid(x,z,1)){
  // Only surface observations are available before the local soil is resolved.
  // Provisional suitability is deliberately lower than a confirmed site.
  const pressure=sitePressure(c,p),shelter=shelterAt(c,p),water=clamp(floodAt(c,p)+Math.max(0,c.moisture[p]-.72)*3);
  return {p,quality:clamp(.40+.10*shelter-.5*water-.55*pressure),pressure,water,excavation:0,room:0,provisional:true}
 }
 const below=c.id(x,z,1),wet=c.moisture[below]??.3;
 const excavation=c.soil[below]===255?0:1-c.soil[below]/255;
 const water=clamp(floodAt(c,p)+Math.max(0,wet-.72)*3);
 const pressure=sitePressure(c,p),shelter=shelterAt(c,p);
 const room=c.neighbors(below).filter(q=>!c.isSurface(q)&&c.soil[q]===0).length;
 const quality=c.soil[below]===255?0:clamp(.35+.18*excavation+.10*shelter+.035*room+(!c.soil[below]&&room>0?.08:0)-.5*water-.55*pressure);
 const shaft=inspectExistingShaft(c,p);return {p,quality:clamp(quality-(shaft?.pathogen??0)*.18),pressure,water,excavation,room};
}
