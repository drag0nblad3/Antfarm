import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {World as Old} from '../.recognition-baseline/src/world.mjs';
import {World} from '../.recognition-optimized/src/world.mjs';
import {serializeWorld as oldSave} from '../.recognition-baseline/src/checkpoint.mjs';
import {serializeWorld} from '../.recognition-optimized/src/checkpoint.mjs';
function setup(Kind,adults){const w=new Kind(42,{cap:1000});for(const c of w.colonies){for(let p=c.w*c.d;p<c.n&&c.ants.length<adults/2;p++)if(!c.soil[p]&&Math.abs(c.xyz(p)[0]-c.nestX)<=11)while(c.occ[p]<3&&c.ants.length<adults/2)c.spawn(p);assert.equal(c.ants.length,adults/2)}return w}
function run(w,n){const start=performance.now();for(let i=0;i<n;i++)w.step();assert.equal(w.invariant(),true);return n*1000/(performance.now()-start)}
function canonical(s){const data=JSON.parse(s);for(const c of data.records){delete c.schema;delete c.genome;delete c.foundingWorkers;delete c.foundingAid;delete c.foundingRemaining;delete c.stats.foundingAidUsed}return data}
const rows=[];for(const n of [280,900,1800]){const old=setup(Old,n),next=setup(World,n);run(old,50);run(next,50);const oldRate=run(old,200),rate=run(next,200);assert.deepEqual(canonical(serializeWorld(next)),canonical(oldSave(old)));rows.push({adults:n,oldRate,rate,speedup:rate/oldRate,stateParity:true})}console.log(JSON.stringify(rows,null,2));
