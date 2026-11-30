import test from 'node:test';
import assert from 'node:assert/strict';
import {World} from '../src/world.mjs';
import {Colony} from '../src/colony.mjs';
import {territoryAt,markTerritory,territoryWeight,decayTerritory} from '../src/territory.mjs';
import {phoridContact,parasiteStep,flyAvoidance} from '../src/parasitoids.mjs';
import {depositCarcass,wildlifeStep,addWildlife} from '../src/surface-wildlife.mjs';
import {intrusionStep,validIntrusion} from '../src/nest-intrusion.mjs';
import {serializeWorld,restoreWorld,serializeColony,restoreColony} from '../src/checkpoint.mjs';
test('territorial marks are separate, local, decaying and checkpointed',()=>{
 const w=new World(42,{landscape:true,depth:33,colonies:[{species:'fire'},{species:'harvester'}]}),[a,b]=w.colonies,x=a.ants[1],y=b.ants[1],p=a.entrance;
 x.returning=true;x.trailStrength=.5;for(let i=0;i<10;i++)markTerritory(a,x,p);
 assert.ok(territoryAt(a,p)>.8);assert.equal(territoryAt(b,p),0);assert.ok(territoryWeight(b,y,p)<1);
 const restored=restoreWorld(serializeWorld(w)).world;assert.equal(territoryAt(restored.colonies[0],p),territoryAt(a,p));
 a.tick=3600;decayTerritory(a);assert.equal(territoryAt(a,p),0);
});
test('phorid host specificity and delayed injury',()=>{
 const w=new World(73,{landscape:true,depth:33,colonies:[{species:'fire'},{species:'lasius'}]}),[a,b]=w.colonies,x=a.ants[1],y=b.ants[1],p=a.entrance;
 assert.ok(a.move(x,p));assert.ok(b.move(y,p));a.tick=b.tick=180;
 const fly={p,energy:1};assert.ok(phoridContact(a,fly,[y,x],()=>0));assert.ok(x.parasite);assert.equal(y.parasite,undefined);assert.ok(flyAvoidance(a,x)<1);assert.equal(flyAvoidance(b,y),1);
 const restored=restoreWorld(serializeWorld(w)).world;assert.deepEqual(restored.colonies[0].ants[1].parasite,x.parasite);
 parasiteStep(a,x,10);assert.equal(x.injury,0);parasiteStep(a,x,21);assert.equal(x.injury,1);assert.equal(a.stats.phoridDeaths,1);
});
test('carcass does not merge with renewable food, wild scavengers remove biomass',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),p=c.entrance;
 c.food.length=0;c.wildlife.length=0;c.food.push({p,type:'insects',amount:10,capacity:10,aphids:0});
 depositCarcass(c,{p},2);assert.equal(c.food.length,2);const carcass=c.food[1];
 assert.equal(carcass.capacity,0);assert.ok(carcass.carrion);assert.ok(addWildlife(c,'beetle',p));wildlifeStep(c,1/360);
 assert.ok(carcass.amount<2);assert.ok(Math.abs(carcass.amount+c.stats.wildScavenged-2)<1e-9);
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
});
test('foreign nest probing walks actual entry and exit and removes one actual brood',()=>{
 const w=new World(42,{landscape:true,depth:33,colonies:[{species:'fire'},{species:'lasius'}]}),[a,b]=w.colonies,x=a.ants[1],[ex,ez]=a.xyz(b.entrance);
 assert.ok(a.move(x,b.entrance));x.task='forage';x.foodGoal='protein';x.energy=.9;x.crop=.8;x.protein=0;a.rand=()=>0;
 assert.ok(intrusionStep(a,x));assert.ok(x.intrusion);assert.ok(intrusionStep(a,x));assert.equal(x.p,a.id(ex,ez,1));
 const victim=b.brood[0];b.moveBrood(victim,b.id(ex,ez,2));const before=b.brood.length;
 assert.ok(intrusionStep(a,x));assert.equal(b.brood.length,before-1);assert.equal(a.stats.broodRaids,1);assert.equal(b.stats.broodRaided,1);assert.equal(x.p,b.entrance);assert.ok(validIntrusion(a,x));
 assert.ok(intrusionStep(a,x));assert.equal(x.intrusion,undefined);assert.equal(x.returning,true);assert.equal(w.invariant(),true);
});
