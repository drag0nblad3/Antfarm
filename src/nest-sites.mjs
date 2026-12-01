// Candidate assessments use only the observed cell and its immediate
// surroundings. No global optimal-site search or remote rival nest knowledge.
import {territoryAt} from './territory.mjs';
import {floodAt} from './surface-hydrology.mjs';
import {shelterAt} from './surface-ecology.mjs';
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
 return {p,quality,pressure,water,excavation,room};
}
