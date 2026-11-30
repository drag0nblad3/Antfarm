import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony,HABITAT_DEPTH,LEGACY_DEPTH} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {SimulationHost,mergeRenderState} from '../src/simulation-host.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {surfaceDecor,entranceInstances,surfaceRockInstances} from '../src/render-habitat.mjs';
import {applyScenario} from '../src/scenarios.mjs';
test('new wide habitat centers nest and preserves relative founding resource quantities',()=>{
 const wide=new Colony(42,{depth:HABITAT_DEPTH}),old=new Colony(42);
 assert.equal(wide.d,33);assert.equal(old.d,LEGACY_DEPTH);
 assert.deepEqual(wide.xyz(wide.entrance),[32,16,0]);
 assert.deepEqual(wide.xyz(wide.queenCell),[27,16,8]);
 assert.deepEqual(wide.food.map(f=>[f.type,f.amount,f.capacity]),old.food.map(f=>[f.type,f.amount,f.capacity]));
 assert.ok(wide.food.some(f=>wide.xyz(f.p)[1]<9));assert.ok(wide.food.some(f=>wide.xyz(f.p)[1]>23));
 for(let i=0;i<25;i++)wide.step();assert.equal(wide.invariant(),true);
 const saved=serializeColony(wide),loaded=restoreColony(saved);assert.equal(serializeColony(loaded),saved);
 const legacy=JSON.parse(serializeColony(old));delete legacy.depth;assert.equal(restoreColony(JSON.stringify(legacy)).d,15);
});
test('shared wide world and worker snapshots retain exact dimensions',()=>{
 const h=new SimulationHost({depth:HABITAT_DEPTH}),initial=h.command({type:'init'}).result.state;
 assert.equal(initial.colonies[0].d,33);
 const w=new World(42,{depth:HABITAT_DEPTH});assert.ok(w.colonies.every(c=>c.d===33));
 const restored=restoreWorld(serializeWorld(w)).world;assert.equal(restored.colonies[0].d,33);assert.equal(restored.invariant(),true);
 const legacy=new SimulationHost().command({type:'init'}).result.state;
 assert.equal(mergeRenderState(initial,legacy).colonies[0].soil.length,64*15*38);
});
test('scripted underground events remain centered on the original relative target',()=>{
 const c=new Colony(42,{depth:33,scenario:'pathogen'});applyScenario(c,600);
 assert.ok(c.pathogen[c.queenCell]>0);
});
test('3D habitat landmarks are deterministic and leave the simulation unchanged',()=>{
 const c=new Colony(42,{depth:33}),before=serializeColony(c),a=surfaceDecor(c),b=surfaceDecor(c);
 assert.deepEqual(a,b);assert.ok(a.every(Number.isFinite));assert.ok(a.length>surfaceDecor(c,'low').length);
 const out=[];entranceInstances(out,c,'medium');assert.equal(out.length,160);assert.equal(serializeColony(c),before);
 const p=c.id(1,1,0);assert.ok(c.add('rock',1,1,0,20));surfaceRockInstances(out,c,'medium');assert.ok(out.length>160);assert.equal(c.soil[p],255);
});
