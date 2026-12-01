// Explicit allocation at a simulation phase boundary. Core and surface IDs
// stay fixed. New solid soil is coordinate-seeded, independent of agent RNG.
import {UndergroundRegions} from './underground-regions.mjs';
import {HybridSignalField,isHybridSignal} from './signal-field.mjs';
export const regionRecords=c=>c.regions?.records()??[];
export function regionLayout(c){
 return {w:c.w,d:c.d,h:c.h,surfaceW:c.surfaceW,surfaceD:c.surfaceD,minX:c.minX,minZ:c.minZ,surfaceCount:c.surfaceCount,n:c.surfaceCount+c.w*c.d*(c.h-1)}
}
export function makeRegions(c,records=regionRecords(c)){
 if(!c.landscape&&records.length)throw Error('Exterior underground requires landscape');
 return new UndergroundRegions(regionLayout(c),{records})
}
const shared=['soil','moisture','waste','toilet','pathogen','occ'];
const local=['trail','proteinTrail','alarm','digScent'];
function grow(v,n){
 if(isHybridSignal(v)){
  const out=new HybridSignalField(v.surfaceCount,n);out.core.set(v.core);out.surface=new Map(v.surface);return out
 }
 const out=new v.constructor(n);out.set(v);return out
}
function granules(seed,x,z,y){
 let h=Math.imul(x+301,73856093)^Math.imul(z+719,19349663)^Math.imul(y+113,83492791)^seed;
 h=Math.imul(h^(h>>>13),1274126177);return 2+((h>>>0)%4)
}
export function installRegions(c,r,source=null){
 if(r.n<c.n)throw Error('Cannot shrink underground allocation');
 const previous=c.n;
 if(r.n===previous){c.regions=r.tiles.length?r:null;return false}
 const values={};for(const k of shared)values[k]=source?source[k]:grow(c[k],r.n);
 for(const k of local)values[k]=grow(c[k],r.n);
 if(!source)for(let p=previous;p<r.n;p++){
  const [x,z,y]=r.xyz(p);values.soil[p]=granules(c.terrainSeed,x,z,y);values.moisture[p]=Math.min(.78,.24+y*.012)
 }
 Object.assign(c,values,{n:r.n,regions:r});return true
}
