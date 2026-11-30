import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {HybridSignalField,isHybridSignal} from '../src/signal-field.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {SimulationHost} from '../src/simulation-host.mjs';
import {groundElevation,groundNormal,climbCost,MAX_RELIEF} from '../src/surface-relief.mjs';
import {metricScale,effectiveTravelMPerMinute,travelBudget,nestDistanceM,landscapeProfile} from '../src/landscape.mjs';
import {worldPosition} from '../src/render-ants.mjs';
import {MotionTracker} from '../src/playback-motion.mjs';
import {planeCell} from '../src/render-math.mjs';
test('sparse surface diffusion is float32-identical to dense reference across repeated updates',()=>{
 const c=new Colony(42,{depth:33,landscape:true}),field=new HybridSignalField(c.surfaceCount,c.n),dense=new Float32Array(c.n);
 for(const p of [c.id(c.minX+1,c.minZ+1,0),c.entrance,c.queenCell,c.id(c.nestX,16,1)])field[p]=dense[p]=1.23456;
 for(let j=0;j<6;j++){field.diffuse(c,.035,.16);c.diffuse(dense,.035,.16);assert.deepEqual(field.slice(),dense)}
 assert.ok(field.activeSurfaceCount>0&&field.activeSurfaceCount<c.surfaceCount/4);
 field.fill(0);assert.equal(field.activeSurfaceCount,0);assert.ok(field.slice().every(v=>v===0));
});
test('sparse checkpoint roundtrip, old dense record compatibility, and dense render snapshots',()=>{
 const c=new Colony(42,{depth:33,landscape:true});assert.ok(isHybridSignal(c.trail));
 const p=c.id(c.minX+2,c.minZ+2,0);c.trail[p]=.7;c.alarm[c.queenCell]=.3;
 const saved=serializeColony(c),raw=JSON.parse(saved);assert.equal(raw.schema,18);assert.equal(raw.fields.trail.surface.length,1);
 const restored=restoreColony(saved);assert.equal(serializeColony(restored),saved);
 // Convert a current sparse record to the old dense field encoding.
 const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');raw.schema=10;
 for(const k of ['trail','proteinTrail','alarm'])raw.fields[k]=encode(c[k].slice());
 assert.deepEqual(restoreColony(JSON.stringify(raw)).trail.slice(),c.trail.slice());
 const host=new SimulationHost({depth:33,landscape:true});host.sim.trail[p]=.7;const snap=host.command({type:'init'}).result.state.colonies[0];
 assert.ok(snap.trail instanceof Float32Array);assert.equal(snap.trail[p],Math.fround(.7));
 const bad=JSON.parse(saved);bad.fields.trail.surface.push([p,1]);assert.throws(()=>restoreColony(JSON.stringify(bad)),/sparse entry/);
});
test('effective travel is scaled by the shared metric, tick length and fractional credit',()=>{
 const w=new World(42,{landscape:true,depth:33,colonies:[{species:'lasius'},{species:'atta'}]});const [a,b]=w.colonies;
 assert.equal(a.surfaceScaleM,b.surfaceScaleM);assert.equal(a.surfaceScaleM,metricScale(b.surfaceW,30));
 const worker={injury:0};let sum=0;for(let i=0;i<100;i++)sum+=travelBudget(a,worker);
 assert.ok(Math.abs(sum-100*effectiveTravelMPerMinute('lasius')*a.bioMinutes/a.surfaceScaleM)<1);
 assert.ok(worker.surfaceCredit>=0&&worker.surfaceCredit<1);
 const c=new Colony(42,{depth:33,landscape:true});assert.equal(travelBudget(c,{}),landscapeProfile('lasius').travel);
 assert.equal(nestDistanceM(c,c.entrance),0);
 const round=restoreWorld(serializeWorld(w)).world;assert.equal(round.colonies[0].surfaceScaleM,round.colonies[1].surfaceScaleM);
});
test('relief is continuous at the soil boundary, finite and identical for both colonies',()=>{
 const w=new World(42,{depth:33,landscape:true}),[c,b]=w.colonies;
 assert.equal(groundElevation(c,0,0),0);assert.equal(groundElevation(c,-.5,12),0);
 assert.ok(groundElevation(c,-.5001,12)<1e-5);
 for(let x=c.minX;x<c.minX+c.surfaceW;x+=9)for(let z=c.minZ;z<c.minZ+c.surfaceD;z+=9){const h=groundElevation(c,x,z),n=groundNormal(c,x,z);assert.ok(h>=0&&h<=MAX_RELIEF);assert.equal(h,groundElevation(b,x,z));assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8)}
 const x=c.minX+2,z=c.minZ+2,p=c.id(x,z,0),q=c.id(x+1,z,0),a=c.ants[1];assert.ok(climbCost(c,p,q)>=1);
 c.move(a,p);const m=new MotionTracker();m.update(c,null,0);c.tick++;c.move(a,q);m.update(c,null,1000,{moves:[{id:a.id,from:p,to:q}]});assert.deepEqual(m.sample(a.id,2000).pos,worldPosition(c,q));
 const camera={eye:[x,10,z],right:[1,0,0],up:[0,0,1],direction:[0,-1,0],halfW:10,halfH:10};assert.equal(planeCell(c,camera,0,0,'surface',16),p);
});
