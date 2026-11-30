import test from 'node:test';
import assert from 'node:assert/strict';
import {SimulationHost,renderView} from '../src/simulation-host.mjs';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {serializeColony,serializeWorld} from '../src/checkpoint.mjs';
const send=(host,type,fields={})=>host.command({type,...fields},()=>0).result;
test('simulation host preserves deterministic colony execution, snapshot isolation and saves',()=>{
 const host=new SimulationHost(),c=new Colony(42);
 const view=host.command({type:'init'});structuredClone(view.result.state,{transfer:view.transfer});
 assert.equal(host.sim.soil.length,c.soil.length);
 send(host,'add',{args:['rain',0,0,0,20]});c.add('rain',0,0,0,20);
 for(let i=0;i<10;i++){const r=send(host,'advance',{steps:20});for(let j=0;j<20;j++)c.step();assert.equal(r.steps,20);assert.deepEqual(r.state.colonies[0].summary,c.metrics())}
 const save=send(host,'save',{active:0}).checkpoint;assert.equal(save,serializeColony(c));
 const snap=send(host,'advance',{steps:1}).state;snap.colonies[0].soil.fill(255);assert.notDeepEqual(host.sim.soil,snap.colonies[0].soil);
 send(host,'load',{checkpoint:save});assert.equal(send(host,'save',{active:0}).checkpoint,save);
});
test('shared worker snapshots and saves preserve identity and active colony',()=>{
 const host=new SimulationHost(),config={species:'lasius',scenario:'common',cap:999},w=new World(42,{scenario:'common',cap:999,colonies:[config,{species:'atta'}]});
 const r=send(host,'new',{seed:42,config,shared:true,rival:'atta'});assert.equal(r.active,0);
 send(host,'advance',{steps:20});for(let i=0;i<20;i++)w.step();
 const save=send(host,'save',{active:1}).checkpoint;assert.equal(save,serializeWorld(w,1));
 const loaded=send(host,'load',{checkpoint:save});assert.equal(loaded.active,1);const v=renderView(loaded.state);
 assert.equal(v.world.ownerOf(v.world.colonies[1].ants[0]),v.world.colonies[1]);assert.equal(v.world.colonies[0].soil,v.world.colonies[1].soil);
});
test('batch time budget and invalid requests',()=>{
 const h=new SimulationHost();let calls=0;const r=h.command({type:'advance',steps:60},()=>calls++*20);assert.equal(r.result.steps,1);
 assert.throws(()=>send(h,'advance',{steps:61}));assert.throws(()=>send(h,'new',{seed:42,config:{species:'invalid'}}));assert.equal(h.sim.tick,1);
});

test('168 hourly advances equal exactly seven days of ordinary simulation with identical state',()=>{const host=new SimulationHost(),c=new Colony(42);let steps=0;for(let hour=0;hour<168;hour++){const r=host.command({type:'advanceHour',viewFields:['soil','mound'],deltaTerrain:true},()=>{throw Error('No time budget in hourly jump')}).result;steps+=r.steps;assert.equal(r.state.colonies[0].tick,steps);for(let i=0;i<r.steps;i++)c.step()}assert.equal(steps,7*1440/c.bioMinutes);assert.equal(host.sim.tick,c.tick);assert.equal(send(host,'save',{active:0}).checkpoint,serializeColony(c))});
test('hourly advance steps shared world and respects exact hour boundaries',()=>{const h=new SimulationHost();send(h,'new',{seed:42,shared:true,config:{species:'lasius',scenario:'common',cap:999},rival:'atta'});const r=send(h,'advanceHour');assert.equal(r.steps,15);assert.equal(r.state.colonies[0].tick,15);assert.equal(r.state.colonies[1].tick,15)});
