import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {SimulationHost,renderView} from '../src/simulation-host.mjs';
test('explicit exterior allocation preserves IDs, fields and agent RNG',()=>{
 const c=new Colony(42,{depth:33,landscape:true}),n=c.n,rng=c.rng,old=c.soil.slice(),p=c.entrance;
 c.trail[p]=.5;assert.ok(c.allocateUnderground(-1,4));assert.equal(c.rng,rng);assert.ok(c.n>n);assert.deepEqual(c.soil.slice(0,n),old);assert.equal(c.trail[p],.5);
 const q=c.id(-1,4,1);assert.ok(q>=n);assert.deepEqual(c.xyz(q),[-1,4,1]);assert.ok(c.neighbors(q).includes(c.id(-1,4,0)));assert.ok(c.soil[q]>0);
 assert.equal(c.allocateUnderground(-1,4),false);assert.equal(c.invariant(),true);
 const saved=serializeColony(c);assert.equal(JSON.parse(saved).schema,23);const restored=restoreColony(saved);assert.equal(serializeColony(restored),saved);
 for(let i=0;i<13;i++){c.step();restored.step()}assert.equal(serializeColony(restored),serializeColony(c));
});
test('shared world allocation resizes shared fields once and preserves local signals',()=>{
 const w=new World(42,{depth:33,landscape:true}),[a,b]=w.colonies;
 a.trail[a.entrance]=.5;b.trail[a.entrance]=.25;
 assert.ok(b.allocateUnderground(-1,4));assert.equal(a.n,b.n);assert.equal(a.soil,b.soil);assert.equal(a.occ,b.occ);assert.notEqual(a.trail,b.trail);assert.equal(a.trail[a.entrance],.5);assert.equal(b.trail[a.entrance],.25);assert.equal(w.invariant(),true);
 const save=serializeWorld(w),restored=restoreWorld(save).world;assert.equal(serializeWorld(restored),save);w.step();restored.step();assert.equal(serializeWorld(w),serializeWorld(restored));
});
test('snapshot reconstructs allocated coordinates without changing the world',()=>{
 const h=new SimulationHost({depth:33,landscape:true}),c=h.sim;assert.ok(c.allocateUnderground(-1,4));const {sim}=renderView(h.snapshot().state);const p=c.id(-1,4,2);assert.equal(sim.id(-1,4,2),p);assert.deepEqual(sim.xyz(p),c.xyz(p));assert.deepEqual(sim.neighbors(p),c.neighbors(p));
});

import {buildChunk,dirtyChunks,buildExteriorChunk} from '../src/terrain-mesh.mjs';
test('exterior cavity produces real mesh and dirties its neighboring chunks',()=>{
 const c=new Colony(42,{depth:33,landscape:true});assert.ok(c.allocateUnderground(-1,4));
 const before=c.soil.slice(),p=c.id(-1,4,2);c.soil[p]=0;
 const dirty=dirtyChunks(c,before);assert.ok(dirty.has('-1,0,0'));assert.ok(dirty.has('0,0,0'));
 const mesh=buildChunk(c,-1,0,0,0,'overview');assert.ok(mesh.length>0);assert.equal(mesh.length%27,0);assert.ok(mesh.every(Number.isFinite));
 const chunk={x:-1,z:4,w:1,d:1};assert.ok(buildExteriorChunk(c,chunk).length>0);
 c.soil[c.id(-1,4,1)]=0;assert.equal(buildExteriorChunk(c,chunk).length,0);
});

import {assessNestSite} from '../src/nest-sites.mjs';
import {nestPreparationStep} from '../src/nest-preparation.mjs';
import {flushExterior} from '../src/underground-fields.mjs';
test('exterior assessment is nonallocating and a local quorum requests solid soil at the phase boundary',()=>{
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),p=c.id(-1,4,0),n=c.n;
 c.soil[p]=0;c.moisture[p]=.3;c.alarm[p]=0;
 const v=assessNestSite(c,p);assert.ok(v.provisional);assert.ok(v.quality>=.32);assert.equal(c.n,n);
 const [a,b]=c.ants.slice(1,3);
 for(const w of [a,b]){assert.ok(c.move(w,p));w.task='forage';w.returning=false;w.energy=.9;w.water=.9;w.crop=.5;w.scout={sector:0,goal:p,phase:0,started:c.tick};w.nestStress={level:.8,tick:c.tick};w.nestObservations=[{p,quality:v.quality,tick:c.tick,visits:1}]}
 assert.ok(nestPreparationStep(c,a,[b]));assert.equal(c.pendingExterior,undefined);
 assert.ok(nestPreparationStep(c,b,[a]));assert.equal(c.n,n);assert.equal(c.pendingExterior,p);assert.equal(c.stats.dug,0);
 assert.ok(flushExterior(c));assert.ok(c.n>n);assert.equal(c.pendingExterior,undefined);assert.ok(c.soil[c.id(-1,4,1)]>0);
 assert.ok(!assessNestSite(c,p).provisional);assert.ok(nestPreparationStep(c,a,[b]));assert.equal(c.stats.dug,1);assert.equal(a.cargo,'soil');
});
