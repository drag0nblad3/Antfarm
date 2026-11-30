// Local airborne food cues, distinct from ant-laid pheromone trails.
// Analytic, finite-range plume approximation; no global food target is given
// to a worker. Samples are calculated on demand and cached for one agent step.
const TYPES=['sugar','aphids','protein','insects','seeds','leaves'];
const STRENGTH={sugar:1,aphids:.9,protein:1.1,insects:1.2,seeds:.65,leaves:.65};
const RADIUS=12,QUERY_RADIUS=18;
export function surfaceWind(c){
 const day=c.tick*c.bioMinutes/1440,seed=c.terrainSeed??c.seed??0;
 const angle=(seed%360)*Math.PI/180+day*.19+.55*Math.sin(day*2*Math.PI);
 const speed=.35+.30*(.5+.5*Math.sin(day*1.7+(seed%23)))+.20*c.rain;
 return {x:Math.cos(angle),z:Math.sin(angle),speed};
}
export function foodOdor(c,p,f,wind=surfaceWind(c)){
 if(!c.landscape||!c.isSurface(p)||c.soil[p]||!(f.amount>.04)||!Object.hasOwn(STRENGTH,f.type))return 0;
 const [x,z]=c.xyz(p),[fx,fz]=c.xyz(f.p),dx=x-fx,dz=z-fz,d=Math.hypot(dx,dz);
 if(d>=RADIUS)return 0;
 const down=dx*wind.x+dz*wind.z,across=Math.abs(dx*wind.z-dz*wind.x);
 // Downwind transport broadens slowly; upwind and crosswind signals decay.
 const reach=down>=0?4+wind.speed*7:3,side=1.5+Math.max(0,down)*.28;
 const plume=Math.exp(-Math.abs(down)/reach-across/side);
 return STRENGTH[f.type]*Math.min(1,Math.sqrt(f.amount/8))*plume*(1-d/RADIUS)*(1-.5*c.rain);
}
export function odorMask(c,a){
 let mask=0;
 for(let i=0;i<TYPES.length;i++)if(c.foodMatches(a,{type:TYPES[i]}))mask|=1<<i;
 return mask;
}
export class LocalOdorSampler{
 constructor(c){this.c=c;this.wind=surfaceWind(c);this.cache=new Map()}
 at(p,mask){
  if(!mask||!this.c.isSurface(p)||this.c.soil[p])return 0;
  const key=p*64+mask;if(this.cache.has(key))return this.cache.get(key);
  let total=0;
  for(const f of this.c.nearbyFood(p,QUERY_RADIUS)){
   const bit=TYPES.indexOf(f.type);if(bit>=0&&(mask&(1<<bit)))total+=foodOdor(this.c,p,f,this.wind);
  }
  this.cache.set(key,total);return total;
 }
}
export function odorCue(c,a,sampler){
 if(!c.landscape||c.odorCues===false||!c.isSurface(a.p)||a.returning||a.cargo||a.material||a.tandemRole||a.climbHeight>0)return null;
 if(!a.scout&&a.memory.length>2&&a.memoryFood===a.foodGoal)return null;
 const mask=odorMask(c,a);if(!mask)return null;
 sampler??=new LocalOdorSampler(c);
 const here=sampler.at(a.p,mask);
 let best=null,bestValue=here;
 for(const q of c.neighbors(a.p)){
  if(!c.isSurface(q)||c.soil[q]||c.occ[q]>=3)continue;
  const value=sampler.at(q,mask);
  if(value>bestValue){best=q;bestValue=value}
 }
 // Weak/flat signals don't interrupt search. The ant only sees the
 // concentration difference between itself and nearby candidate cells.
 return best!=null&&bestValue>=.018&&bestValue-here>=.0025?best:null;
}
export function odorReaches(c,p,f){return foodOdor(c,p,f)>=.018}
