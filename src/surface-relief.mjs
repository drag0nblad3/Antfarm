// Seeded continuous ground relief outside the finely modeled nest footprint.
// Heights use display-space cell units; the underground boundary stays exactly flat.
export const MAX_RELIEF=1.8;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
function rand(x,z,seed){let n=Math.imul(x+73,73856093)^Math.imul(z+719,19349663)^Math.imul(seed+113,83492791);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967295}
function noise(x,z,s,seed){const xx=x/s,zz=z/s,i=Math.floor(xx),j=Math.floor(zz),u=smooth(xx-i),v=smooth(zz-j),a=rand(i,j,seed),b=rand(i+1,j,seed),c=rand(i,j+1,seed),d=rand(i+1,j+1,seed);return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v}
export function groundElevation(c,x,z){
 if(!c?.landscape)return 0;
 const outside=Math.max(0,-.5-x,x-(c.w-.5),-.5-z,z-(c.d-.5));
 if(!outside)return 0;
 const fade=smooth(clamp(outside/6,0,1)),seed=c.terrainSeed??c.seed??0;
 return fade*MAX_RELIEF*(.72*noise(x,z,12,seed)+.28*noise(x,z,4,seed+91));
}
export function groundNormal(c,x,z){
 const dx=groundElevation(c,x+.25,z)-groundElevation(c,x-.25,z),dz=groundElevation(c,x,z+.25)-groundElevation(c,x,z-.25),n=Math.hypot(dx,.5,dz);
 return [-dx/n,.5/n,-dz/n];
}
export function climbCost(c,from,to){
 if(!c.landscape||!c.isSurface(from)||!c.isSurface(to))return 1;
 const [x,z]=c.xyz(from),[xx,zz]=c.xyz(to),rise=groundElevation(c,xx,zz)-groundElevation(c,x,z);
 return 1+Math.max(0,rise)*1.6+Math.abs(rise)*.25;
}
export function terrainMicroclimate(c,x,z){
 // Local drainage and exposed high ground, normalized rather than volumetric water.
 if(!c.landscape)return .18;
 const h=groundElevation(c,x,z);return .18-.055*h;
}
