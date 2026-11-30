// Outdoor pheromones use sparse nonzero cells, while the nest keeps dense
// float32 storage. Numeric access stays compatible with the agent kernel.
// Explicit materialization is reserved for snapshots / legacy checkpoints.
const scratchByColony=new WeakMap();
const indexOf=k=>typeof k==='string'&&/^(0|[1-9]\d*)$/.test(k)?Number(k):-1;
const add=(map,p,v)=>{const q=Math.fround((map.get(p)??0)+v);if(q)map.set(p,q);else map.delete(p)};
export class HybridSignalField {
 constructor(surfaceCount,length){
  this.surfaceCount=surfaceCount;this.length=length;this.surface=new Map();this.core=new Float32Array(length-surfaceCount);
  return new Proxy(this,{get:(t,k)=>{const p=indexOf(k);if(p>=0)return p<t.length?(p<t.surfaceCount?t.surface.get(p)??0:t.core[p-t.surfaceCount]):undefined;return Reflect.get(t,k)},set:(t,k,v)=>{const p=indexOf(k);if(p<0)return Reflect.set(t,k,v);if(p<t.length){if(p<t.surfaceCount){const q=Math.fround(v);if(q)t.surface.set(p,q);else t.surface.delete(p)}else t.core[p-t.surfaceCount]=v}return true}});
 }
 get activeSurfaceCount(){return this.surface.size}
 get byteLength(){return this.length*4}
 slice(start=0,end=this.length){const a=new Float32Array(this.length);for(const [p,v] of this.surface)a[p]=v;a.set(this.core,this.surfaceCount);return start===0&&end===this.length?a:a.slice(start,end)}
 set(values,offset=0){if(offset===0&&values.length===this.length){this.surface.clear();for(let p=0;p<this.surfaceCount;p++)if(values[p])this.surface.set(p,Math.fround(values[p]));this.core.set(values.subarray(this.surfaceCount));return}for(let i=0;i<values.length;i++)this[i+offset]=values[i]}
 fill(v,start=0,end=this.length){if(v===0&&start===0&&end===this.length){this.surface.clear();this.core.fill(0);return this}for(let p=start;p<end;p++)this[p]=v;return this}
 entriesSorted(){return [...this.surface].sort((a,b)=>a[0]-b[0])}
 diffuse(c,decay,spread){
  const sc=this.surfaceCount,next=new Map();let core=scratchByColony.get(c);if(!core||core.length!==this.core.length){core=new Float32Array(this.core.length);scratchByColony.set(c,core)}else core.fill(0);
  const distribute=(p,v,put)=>{v*=1-decay;if(v<.0005||c.soil[p])return;const ns=c.neighbors(p).filter(j=>!c.soil[j]&&c.isSurface(j)===c.isSurface(p));if(!ns.length){put(p,v);return}put(p,v*(1-spread));for(const j of ns)put(j,v*spread/ns.length)};
  const putSurface=(p,v)=>add(next,p,v);
  for(const [p,v] of this.entriesSorted())distribute(p,v,putSurface);
  const putCore=(p,v)=>{core[p-sc]+=v};
  for(let i=0;i<this.core.length;i++){const v=this.core[i];if(v)distribute(sc+i,v,putCore)}
  this.surface=next;this.core.set(core);
 }
}
export const isHybridSignal=value=>value instanceof HybridSignalField;
