import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {scoutStart,scoutGoal,scoutFinish,scoutWeight,scoutHarvestThreshold,validScout} from '../src/scouting.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
import {nestDistanceM} from '../src/landscape.mjs';
test('scout destinations depend on individual state and RNG, not undiscovered food',()=>{
 const a=new Colony(123,{landscape:true,depth:33}),b=new Colony(123,{landscape:true,depth:33});
 b.food.length=0;
 const x=a.ants[1],y=b.ants[1];for(const w of [x,y]){w.emptyTrips=3;w.returning=false;w.task='forage'}
 scoutStart(a,x);scoutStart(b,y);
 assert.deepEqual(x.scout,y.scout);
 assert.ok(nestDistanceM(a,x.scout.goal)<=a.rangeM);
 assert.equal(a.stats.scoutTrips,1);
 assert.ok(validScout(a,x));
 const saved=serializeColony(a);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('failed scouts record a sector, successful scouts record discovery, and starvation overrides harvest threshold',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),a=c.ants[1];a.emptyTrips=4;a.task='forage';a.returning=false;
 scoutStart(c,a);const sector=a.scout.sector,goal=a.scout.goal;
 assert.ok(c.move(a,goal));assert.notEqual(scoutGoal(c,a),goal);
 a.route=[c.entrance];assert.ok(scoutWeight(c,a,c.entrance)<1);
 a.energy=.8;a.crop=.5;assert.ok(scoutHarvestThreshold(c,a)>.04);
 a.energy=.2;a.crop=.1;assert.equal(scoutHarvestThreshold(c,a),.04);
 scoutFinish(c,a,false);assert.equal(a.scoutHistory.at(-1).sector,sector);assert.equal(a.scoutHistory.at(-1).success,false);
 scoutStart(c,a);scoutFinish(c,a,true);assert.equal(c.stats.scoutSuccess,1);assert.equal(a.scoutHistory.at(-1).success,true);
 assert.ok(validScout(c,a));assert.equal(c.invariant(),true);
});
