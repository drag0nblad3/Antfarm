// Shared physical food acquisition. Search/recruitment policy belongs to the
// caller. This kernel does not find patches, set destinations or draw RNG.
import {waterFromFood} from './physiology.mjs';
export function harvestQuantity(c,a,f){
 if(!['seeds','leaves','protein','insects','sugar','aphids'].includes(f.type))return 0;
 const material=['seeds','leaves'].includes(f.type),protein=['protein','insects'].includes(f.type);
 const capacity=material?(a.material==null?1:0):protein?1-a.protein:c.cropMax(a)-a.crop;
 return Math.max(0,Math.min(capacity,f.amount,.8*a.size));
}
export function applyHarvest(c,a,f,q){
 if(!Number.isFinite(q)||q<=0||q>harvestQuantity(c,a,f))return false;
 if(c.world&&c.world.foreignNearby(c,f.p))c.stats.contestedHarvests++;
 f.amount-=q;
 if(f.type==='seeds'||f.type==='leaves'){
  a.material={type:f.type,amount:f.type==='leaves'?q*.85:q};
  if(f.type==='seeds')c.stats.seedHarvest+=q;
  else{c.stats.leafHarvest+=q;a.crop=Math.min(c.cropMax(a),a.crop+q*.15)}
 }else if(f.type==='protein'||f.type==='insects'){
  a.protein+=q;c.stats.harvestProtein+=q;if(f.carrion)c.stats.antScavenged+=q;
 }else{
  a.crop+=q;waterFromFood(c,a,q*.20,'food');c.stats.harvestSugar+=q;if(f.type==='aphids')c.stats.aphidVisits++;
 }
 return true;
}
