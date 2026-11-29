import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Colony as Previous} from '../.baseline/src/colony.mjs';
import {Colony as Current} from '../.optimized/src/colony.mjs';
import {serializeColony} from '../.optimized/src/checkpoint.mjs';
function prepare(Kind,seed,adults){const c=new Kind(seed,{cap:300});for(let p=c.w*c.d;p<c.n&&c.ants.length<adults;p++){if(c.soil[p])continue;while(c.occ[p]<3&&c.ants.length<adults)c.spawn(p)}assert.equal(c.ants.length,adults);assert.equal(c.invariant(),true);return c}
function execute(c,ticks){const start=performance.now();for(let i=0;i<ticks;i++)c.step();const ms=performance.now()-start;assert.equal(c.invariant(),true);return {ms,ticksPerSecond:ticks*1000/ms}}
const rows=[];
for(const adults of [11,80,180,280]){
 execute(prepare(Previous,17,adults),50);execute(prepare(Current,17,adults),50);
 for(const seed of [23,42]){
  const a=prepare(Previous,seed,adults),b=prepare(Current,seed,adults);
  const ticks=500,prior=execute(a,ticks),current=execute(b,ticks);
  assert.equal(serializeColony(a),serializeColony(b),'Behavior diverged at '+adults+' / '+seed);
  rows.push({adults,seed,ticks,prior,current,speedup:prior.ms/current.ms,stateParity:true});
 }
}
console.log(JSON.stringify({note:'Synthetic population stress test, headless runner only; not Android FPS or natural population growth.',rows},null,2));
