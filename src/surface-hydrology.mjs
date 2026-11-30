// Sparse surface runoff. Each update uses a simultaneous flux pass over active
// water cells. A normalized water reserve is conserved except named sources/sinks.
import {groundElevation} from './surface-relief.mjs';
const indexes=new WeakMap();
function index(c){const list=c.runoff;if(!list)return new Map();let m=indexes.get(list);if(!m){m=new Map(list.map(f=>[f.p,f]));indexes.set(list,m)}return m}
export function floodAt(c,p){return index(c).get(p)?.water??0}
export function addRunoff(c,p,amount){if(!c.landscape||!Number.isInteger(p)||!c.isSurface(p)||c.soil[p]||!Number.isFinite(amount)||amount<=0)return 0;const m=index(c);let f=m.get(p);if(!f){f={p,water:0};c.runoff.push(f);m.set(p,f)}const added=Math.min(amount,Math.max(0,10000-f.water));f.water+=added;return added}
export function runoffStep(c,dt){
 if(!c.landscape)return;
 // Rain on saturated catchments becomes runoff instead of disappearing into the soil field.
 if(c.rain>.35)for(let z=c.minZ+4;z<c.minZ+c.surfaceD;z+=12)for(let x=c.minX+4;x<c.minX+c.surfaceW;x+=12){const p=c.id(x,z,0);if(c.moisture[p]>.48&&!c.soil[p])c.stats.runoffInput+=addRunoff(c,p,dt*c.rain*(c.moisture[p]-.48)*.8)}
 const m=index(c),flux=new Map(),add=(p,q)=>flux.set(p,(flux.get(p)??0)+q);
 const head=p=>{const [x,z]=c.xyz(p);return groundElevation(c,x,z)+floodAt(c,p)*.35};
 for(const f of c.runoff){const p=f.p;if(c.soil[p])continue;const level=head(p),down=c.neighbors(p).filter(q=>c.isSurface(q)&&!c.soil[q]).map(q=>[q,Math.max(0,level-head(q))]).filter(v=>v[1]>.001);const total=down.reduce((s,v)=>s+v[1],0),out=Math.min(f.water*.45,dt*total*1.8);if(total>0)for(const [q,d] of down){const v=out*d/total;add(p,-v);add(q,v)}}
 for(const [p,q] of flux){if(q>0&&!m.has(p)){const f={p,water:0};c.runoff.push(f);m.set(p,f)}if(m.has(p))m.get(p).water=Math.max(0,m.get(p).water+q)}
 for(const f of c.runoff){const p=f.p;const evap=Math.min(f.water,dt*(.04+Math.max(0,c.temperature-20)*.004));f.water-=evap;c.stats.runoffEvap+=evap;
  const seep=Math.min(f.water,dt*.06*(1-c.moisture[p]));f.water-=seep;c.stats.runoffSeep+=seep;c.moisture[p]=Math.min(1,c.moisture[p]+seep*.5);
  const [x,z]=c.xyz(p);if(c.valid(x,z,1)){const q=c.id(x,z,1);if(!c.soil[q])c.moisture[q]=Math.min(1,c.moisture[q]+seep*.4)}
  if(f.water<.00001){c.stats.runoffEvap+=f.water;f.water=0}
 }
 for(let i=c.runoff.length-1;i>=0;i--)if(c.runoff[i].water===0){m.delete(c.runoff[i].p);c.runoff.splice(i,1)}
}
export function validRunoff(c){const seen=new Set();return Array.isArray(c.runoff)&&c.runoff.length<=c.surfaceCount&&(c.landscape||!c.runoff.length)&&c.runoff.every(f=>f&&Number.isInteger(f.p)&&c.isSurface(f.p)&&!c.soil[f.p]&&!seen.has(f.p)&&!!seen.add(f.p)&&Number.isFinite(f.water)&&f.water>=0&&f.water<=10000)}
