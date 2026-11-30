import test from 'node:test';
import assert from 'node:assert/strict';
import {immuneStep,localSanitation} from '../src/social-immunity.mjs';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {addFeature,featureAt,climbStep} from '../src/surface-ecology.mjs';
import {layerOccupancy,layersValid,canEnterLayer} from '../src/layer-occupancy.mjs';
import {knownReturnDetour,recipientNeed} from '../src/foraging-navigation.mjs';
import {addWildlife,dietQuality,wildlifeStep} from '../src/surface-wildlife.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
function free(c,p){return c.isSurface(p)&&!c.soil[p]&&!c.occ[p]&&!featureAt(c,p)&&!c.protectedCell(p)&&!c.food.some(f=>f.p===p)}
function patch(c){for(let z=3;z<c.d-3;z++)for(let x=3;x<c.w-3;x++){const cells=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)cells.push(c.id(x+dx,z+dz,0));if(cells.every(p=>free(c,p)))return c.id(x,z,0)}throw Error('No vacant patch')}
test('ground and canopy can coexist at one coordinate without sharing capacity',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),p=patch(c),[x,z]=c.xyz(p);
 assert.ok(addFeature(c,'plant',p,20));assert.ok(c.add('sugar',x,z,0,20));
 for(const a of c.ants.slice(1,4)){assert.ok(c.move(a,p));a.task='forage';a.foodGoal='sugar';a.crop=.2;a.energy=.9;a.water=.9;a.returning=false;assert.ok(climbStep(c,a));assert.ok(a.climbHeight>0)}
 assert.equal(layerOccupancy(c,p,true),3);assert.equal(layerOccupancy(c,p,false),0);
 for(const a of c.ants.slice(4,7))assert.ok(c.move(a,p));
 assert.equal(c.occ[p],6);assert.equal(layerOccupancy(c,p,false),3);assert.equal(canEnterLayer(c,p),false);assert.equal(canEnterLayer(c,p,true),false);assert.equal(c.move(c.ants[7],p),false);
 assert.equal(c.invariant(),true);const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('a blocked breadcrumb can be recovered without a global food map',()=>{
 const c=new Colony(23,{landscape:true,depth:33}),p=patch(c),[x,z]=c.xyz(p),a=c.ants[1];
 const blocked=c.id(x+1,z,0),end=c.id(x+2,z,0);assert.ok(c.move(a,p));a.returning=true;a.route=[end,blocked];c.soil[blocked]=255;
 const d=knownReturnDetour(c,a);assert.ok(d);assert.equal(c.dist(p,d.step),1);assert.notEqual(d.step,blocked);assert.equal(d.destination,end);assert.equal(d.index,0);
 c.returnStep(a);assert.equal(a.p,d.step);assert.ok(c.stats.returnSearches>=1);while(a.navPlan)c.returnStep(a);assert.equal(c.stats.routeRecoveries,1);
});
test('nutrient transfer prioritizes actual local need and maintains mass',()=>{
 const c=new Colony(31,{landscape:true,depth:33}),q=c.ants[0],a=c.ants[1],b=c.ants[2];a.crop=.8;q.crop=.1;q.energy=.25;b.crop=.7;b.energy=.9;
 assert.ok(recipientNeed(c,a,q)>recipientNeed(c,a,b));a.energy=.96;a.protein=0;const total=a.crop+q.crop;c.rand=()=>0;c.feed(a,[q],[]);
 assert.ok(q.crop>.1);assert.ok(Math.abs(a.crop+q.crop-total)<1e-9);assert.equal(c.stats.queenFeeds,1);
});
test('wildlife reproduces from habitat and preserves the shared checkpoint',()=>{
 const w=new World(42,{landscape:true,depth:33}),[c,b]=w.colonies,p=patch(c);assert.ok(addFeature(c,'log',p,30));c.wildlife.length=0;assert.ok(addWildlife(c,'springtail',p));const animal=c.wildlife[0];animal.id=1;animal.age=3;animal.offspringCredit=1;animal.energy=.95;
 assert.ok(dietQuality(c,animal,p)>.25);c.tick=b.tick=360;wildlifeStep(c,c.bioMinutes/1440);
 assert.ok(c.stats.wildBirths>=1);assert.ok(c.wildlife.length>=2);assert.equal(c.wildlife,b.wildlife);
 const restored=restoreWorld(serializeWorld(w)).world;assert.equal(restored.invariant(),true);
});

test('immunity depends on nutrition and sanitation moves actual waste',()=>{
 const c=new Colony(13,{landscape:true,depth:33}),a=c.ants[1],b=c.ants[2];
 c.rand=()=>.99;a.infection=b.infection=.35;a.energy=.95;a.crop=.8;b.energy=.20;b.crop=0;
 immuneStep(c,a,[],.5);immuneStep(c,b,[],.5);
 assert.ok(a.infection<b.infection);assert.ok(c.stats.infectionEnergyLoss>0);
 a.task='clean';a.crop=.8;a.energy=.9;a.returning=false;c.waste[a.p]=.4;c.pathogen[a.p]=.4;c.rand=()=>0;
 assert.ok(localSanitation(c,a,[]));assert.equal(a.cargo,'infectedWaste');assert.ok(Math.abs(a.wasteLoad-.4)<1e-7);assert.equal(c.waste[a.p],0);
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
