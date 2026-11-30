import {recordForageOutcome,trailConfidence,rejoinMemory} from '../src/foraging-navigation.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {reproductionFactor,reserveSharing,renewableStep,resourceInventory,localForageDrive} from '../src/mature-ecology.mjs';
import {rememberRival,rivalMemoryWeight,localContest} from '../src/rival-learning.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
test('queen responds to sustained nearby hunger rather than global adult count',()=>{
 const c=new Colony(42,{depth:33,landscape:true}),q=c.ants[0],a=c.ants[1];
 q.crop=.7;q.energy=.9;a.crop=.9;a.energy=.95;
 let rich;for(let i=0;i<20;i++)rich=reproductionFactor(c,q,[a],[],.5);
 a.crop=0;a.energy=.1;q.crop=.2;q.energy=.5;
 let poor;for(let i=0;i<20;i++)poor=reproductionFactor(c,q,[a],[],.5);
 assert.ok(poor<rich);assert.ok(localForageDrive(c,q,[a])>1);
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('renewal is bounded by patch capacity, never triggered by worker hunger',()=>{
 const c=new Colony(42,{depth:33,landscape:true});const patch=c.food.find(f=>f.type==='sugar'&&f.capacity>0);assert.ok(patch);patch.amount=0;
 const before=resourceInventory(c);renewableStep(c,1);assert.ok(patch.amount>0&&patch.amount<=patch.capacity);
 assert.ok(resourceInventory(c).sugar>before.sugar);assert.ok(c.stats.resourceRegrowth>0);
 for(let i=0;i<200;i++)renewableStep(c,1);assert.ok(c.food.every(f=>f.capacity<=0||f.amount<=f.capacity+1e-9));
});
test('rival risk is learned locally and expires; shared checkpoint retains it',()=>{
 const w=new World(42,{depth:33,landscape:true}),[a,b]=w.colonies,x=a.ants[1],y=b.ants[1],p=a.entrance;
 assert.ok(a.move(x,p));assert.ok(b.move(y,p));assert.ok(localContest(a,x,p)<1);
 rememberRival(a,x,p,1);assert.ok(rivalMemoryWeight(a,x,p)<1);assert.equal(rivalMemoryWeight(a,a.ants[2],p),1);
 const restored=restoreWorld(serializeWorld(w)).world;assert.deepEqual(restored.colonies[0].ants[1].rivalMemory,x.rivalMemory);
 a.tick+=121;assert.equal(rivalMemoryWeight(a,x,p),1);
});
test('reserve protects a depleted worker without providing new crop',()=>{
 const c=new Colony(17,{depth:33,landscape:true}),a=c.ants[1],b=c.ants[2];a.crop=.24;a.energy=.3;b.crop=0;b.energy=.1;c.rand=()=>0;
 assert.equal(reserveSharing(c,a,b),.22);const initial=a.crop+b.crop+a.energy;c.feed(a,[b],[]);
 assert.ok(a.crop>=.22-1e-9);assert.ok(Math.abs(initial-a.crop-b.crop-a.energy)<1e-9);
});

test('empty trips change trail confidence, remote food is not magically revealed',()=>{
 const c=new Colony(42,{depth:33,landscape:true}),a=c.ants[1],p=c.entrance;
 recordForageOutcome(c,a,false);recordForageOutcome(c,a,false);assert.ok(trailConfidence(c,a)<1);assert.equal(c.stats.explorationTrips,1);
 recordForageOutcome(c,a,true);assert.equal(trailConfidence(c,a),1);assert.equal(a.emptyTrips,0);
});
