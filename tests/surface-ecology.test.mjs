import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {addFeature,removeFeature,featureAt,foodAccessible,climbStep,drinkPool,ecologyStep,validateEcology,shelterAt} from '../src/surface-ecology.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {MotionTracker} from '../src/playback-motion.mjs';
import {resourceInstances,worldPosition} from '../src/render-ants.mjs';
function empty(c){for(let p=0;p<c.surfaceCount;p++)if(!c.soil[p]&&!c.occ[p]&&!featureAt(c,p)&&!c.protectedCell(p)&&!c.food.some(f=>f.p===p))return p;throw Error('no empty cell')}
test('elevated food requires actual ascent and return requires descent',()=>{
 const c=new Colony(17,{landscape:true,depth:33}),p=empty(c),[x,z,y]=c.xyz(p),a=c.ants[1];
 assert.ok(c.add('plant',x,z,y,20));assert.ok(c.add('sugar',x,z,y,20));const f=c.food.at(-1);assert.equal(f.elevated,true);assert.equal(f.capacity,20);
 assert.ok(c.move(a,p));a.task='forage';a.foodGoal='sugar';a.crop=.2;a.water=.95;a.energy=.9;a.returning=false;
 assert.equal(foodAccessible(c,a,f),false);
 while(!foodAccessible(c,a,f))assert.equal(climbStep(c,a),true);
 assert.equal(a.climbHeight,featureAt(c,p).size);assert.equal(c.stats.climbs,1);assert.equal(removeFeature(c,p),false);assert.equal(c.move(a,c.neighbors(p)[0]),false);
 c.rand=()=>.1;c.worker(a,[],[]);assert.ok(a.returning);assert.ok(f.amount<20);
 while(a.climbHeight>0)assert.equal(climbStep(c,a),true);
 assert.equal(a.climbHeight,0);assert.equal(validateEcology(c),true);
});
test('finite water reserve, rain and sheltered decaying wood',()=>{
 const c=new Colony(23,{landscape:true,depth:33}),p=empty(c);assert.ok(addFeature(c,'pool',p,20));const pool=featureAt(c,p),a=c.ants[1];c.move(a,p);a.water=.2;
 const before=pool.water,w=a.water;assert.ok(drinkPool(c,a));assert.ok(Math.abs(before-pool.water-(a.water-w))<1e-12);assert.equal(c.stats.poolDrinks,1);
 c.rain=1;const wet=pool.water;ecologyStep(c,.2);assert.ok(pool.water>wet);
 c.rain=0;const dry=pool.water;ecologyStep(c,.2);assert.ok(pool.water<dry);
 const q=empty(c);assert.ok(addFeature(c,'log',q,20));const log=featureAt(c,q);assert.ok(shelterAt(c,q)>0);c.tick=180;ecologyStep(c,.5);assert.ok(log.decay>0);assert.ok(c.food.some(f=>f.p===q&&f.type==='insects'&&f.amount>0));
});
test('vertical movement is rendered, and current feature checkpoints roundtrip',()=>{
 const c=new Colony(31,{landscape:true,depth:33}),p=empty(c),a=c.ants[1];addFeature(c,'plant',p,20);c.move(a,p);
 const tracker=new MotionTracker();tracker.update(c,null,0);c.tick++;a.climbHeight=.65;tracker.update(c,null,1000,{duration:1000});
 const ground=worldPosition(c,p)[1];assert.ok(Math.abs(tracker.sample(a.id,1500).pos[1]-ground-.325)<1e-9);assert.ok(Math.abs(tracker.sample(a.id,2000).pos[1]-ground-.65)<1e-9);
 const instances=[];resourceInstances(c,instances,'high');assert.ok(instances.length>0&&instances.every(Number.isFinite));
 const saved=serializeColony(c);assert.equal(JSON.parse(saved).schema,18);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('shared ecosystem has one authoritative feature list, legacy habitat remains empty',()=>{
 const w=new World(42,{landscape:true,depth:33});const [a,b]=w.colonies;assert.equal(a.features,b.features);assert.equal(w.invariant(),true);
 const p=empty(a),[x,z,y]=a.xyz(p);assert.ok(w.add('pool',x,z,y,20));assert.equal(featureAt(a,p),featureAt(b,p));const v=restoreWorld(serializeWorld(w)).world;assert.equal(v.colonies[0].features,v.colonies[1].features);assert.equal(v.invariant(),true);
 const old=new Colony(42);assert.equal(old.features.length,0);assert.equal(old.invariant(),true);
});