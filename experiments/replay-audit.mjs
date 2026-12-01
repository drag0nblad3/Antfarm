import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {SimulationHost} from '../src/simulation-host.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const colonies=w=>w.colonies??[w];
const save=w=>w.colonies?serializeWorld(w):serializeColony(w);
const restore=(w,s)=>w.colonies?restoreWorld(s).world:restoreColony(s);
const now=()=>performance.now();
const quantile=(values,p)=>{const a=values.slice().sort((x,y)=>x-y);return a.length?a[Math.floor((a.length-1)*p)]:null};
function measurePhase(c,key,label,totals){
 const original=c[key];
 c[key]=function(...args){const t=now();try{return original.apply(this,args)}finally{const entry=totals[label]??={calls:0,ms:0};entry.calls++;entry.ms+=now()-t}};
 return ()=>delete c[key]
}
function inspectSnapshot(w){
 const host=Object.create(SimulationHost.prototype);host.sim=colonies(w)[0];host.world=w.colonies?w:null;host.fieldCache=new WeakMap();
 const t=now(),r=host.snapshot(),bytes=r.transfer.reduce((n,b)=>n+b.byteLength,0);structuredClone(r.state,{transfer:r.transfer});
 return {bytes,ms:now()-t}
}
export function auditReplay({species=['rock'],seed=42,ticks=180,interval=60,profile=true,scenario='baseline'}={}){
 if(!Array.isArray(species)||species.length<1||species.length>4||!Number.isSafeInteger(ticks)||ticks<2||ticks>20000||!Number.isSafeInteger(interval)||interval<1)throw Error('Invalid replay configuration');
 const opts={depth:33,landscape:true,scenario},w=species.length===1?new Colony(seed,{...opts,species:species[0]}):new World(seed,{...opts,colonies:species.map(species=>({species}))});
 const phases={},tickCosts=[],snapshots=[],checks=[],cleanup=[],initial=save(w);
 if(profile)for(const c of colonies(w))for(const key of ['environmentStep','agentStep','predatorStep'])cleanup.push(measurePhase(c,key,key,phases));
 let b=restore(w,initial),peakTotal=0,firstQueenLoss=null;
 try{
  for(let i=1;i<=ticks;i++){
   const t=now();w.step();tickCosts.push(now()-t);b.step();
   const total=colonies(w).reduce((n,c)=>n+c.ants.length+c.brood.length,0);peakTotal=Math.max(total,peakTotal);
   if(firstQueenLoss===null&&colonies(w).some(c=>!c.ants.some(a=>a.queen)))firstQueenLoss=i;
   if(i%interval!==0&&i!==ticks)continue;
   assert.equal(w.invariant(),true);assert.equal(b.invariant(),true);
   const aSave=save(w),bSave=save(b);
   assert.equal(digest(aSave),digest(bSave),'Continuation differs at tick '+i);
   const tRestore=now();b=restore(w,aSave);const restoreMs=now()-tRestore;
   assert.equal(digest(save(b)),digest(aSave),'Roundtrip differs at tick '+i);
   checks.push({tick:i,hash:digest(aSave),checkpointBytes:Buffer.byteLength(aSave),restoreMs,population:total});
   if(profile)snapshots.push({tick:i,...inspectSnapshot(w)});
  }
 }finally{for(const f of cleanup.reverse())f()}
 return {species,seed,scenario,ticks,interval,profile,checks,peakTotal,firstQueenLoss,phases,snapshots,tickMs:{p50:quantile(tickCosts,.5),p95:quantile(tickCosts,.95),p99:quantile(tickCosts,.99)},note:'Natural founding; headless timing includes optional instrumentation; no synthetic population or device FPS claims.'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const ticks=Number(process.argv[2]??180),interval=Number(process.argv[3]??60);
 const rows=[['rock'],['atta'],['harvester','fire'],['lasius','pheidole','rock','atta']].map(species=>auditReplay({species,ticks,interval}));
 console.log(JSON.stringify(rows,null,2))
}
