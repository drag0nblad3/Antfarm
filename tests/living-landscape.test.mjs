import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {addFeature,featureAt,climbStep,foodAccessible,removeFeature} from '../src/surface-ecology.mjs';
import {canopyNeighbors,rootStrength,daylight,seasonalGrowth,surfaceActivity} from '../src/landscape-networks.mjs';
import {addRunoff,runoffStep,floodAt} from '../src/surface-hydrology.mjs';
import {addWildlife,wildlifeStep,huntWildlife} from '../src/surface-wildlife.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
function vacant(c,p){return !c.soil[p]&&!c.occ[p]&&!featureAt(c,p)&&!c.protectedCell(p)&&!c.food.some(f=>f.p===p)}
function pair(c){for(let z=2;z<c.d-2;z++)for(let x=2;x<c.w-2;x++){const p=c.id(x,z,0),q=c.id(x+1,z,0);if(vacant(c,p)&&vacant(c,q)&&c.neighbors(q).every(k=>!featureAt(c,k)))return [p,q]}throw Error('No free pair')}
test('connected branch resource requires ascent, crossing, harvesting and return to stem',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),[p,q]=pair(c),a=c.ants[1];
 assert.ok(addFeature(c,'plant',p,20));assert.ok(addFeature(c,'branch',q,20,p));assert.ok(canopyNeighbors(c,p,k=>featureAt(c,k)).includes(q));
 assert.ok(c.add('sugar',...c.xyz(q),20));const f=c.food.at(-1);assert.ok(f.elevated);c.move(a,p);a.task='forage';a.crop=.15;a.foodGoal='sugar';a.water=.9;a.energy=.9;a.returning=false;
 for(let i=0;i<10&&!foodAccessible(c,a,f);i++)assert.ok(climbStep(c,a));
 assert.equal(a.p,q);assert.ok(foodAccessible(c,a,f));assert.equal(c.stats.canopyCrossings,1);assert.equal(removeFeature(c,p),false);
 a.returning=true;for(let i=0;i<10&&a.climbHeight>0;i++)assert.ok(climbStep(c,a));
 assert.equal(a.p,p);assert.equal(a.climbHeight,0);assert.equal(c.stats.canopyCrossings,2);assert.equal(c.invariant(),true);
});
test('root resistance follows nearby live plants and seasonal/daily activity is bounded',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),[p]=pair(c),[x,z]=c.xyz(p);assert.ok(addFeature(c,'plant',p,20));
 assert.ok(rootStrength(c,c.id(x,z,1),k=>featureAt(c,k))>0);assert.equal(rootStrength(c,c.id(x,z,8),k=>featureAt(c,k)),0);
 c.tick=0;assert.equal(daylight(c),0);const night=surfaceActivity(c,{}),winter=seasonalGrowth(c);c.tick=180;assert.ok(daylight(c)>.99);assert.ok(surfaceActivity(c,{})>night);c.tick=170*360;assert.ok(seasonalGrowth(c)>winter);
});
test('runoff transfers water simultaneously, accounting for seepage and evaporation',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),[p,q]=pair(c);addRunoff(c,p,2);c.stats.runoffInput+=2;runoffStep(c,.1);
 assert.ok(floodAt(c,q)>0);assert.ok(floodAt(c,p)<2);const sum=c.runoff.reduce((a,f)=>a+f.water,0);
 assert.ok(Math.abs(sum+c.stats.runoffEvap+c.stats.runoffSeep-2)<1e-9);assert.equal(c.invariant(),true);
});
test('independent insects can move, feed, become prey and survive checkpoint roundtrip',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),[p,q]=pair(c);c.wildlife.length=0;assert.ok(addWildlife(c,'springtail',p));const b=c.wildlife[0];
 const initial=b.age;for(let i=0;i<40;i++){c.tick++;wildlifeStep(c,c.bioMinutes/1440)}assert.ok(b.age>initial);
 const a=c.ants[1];assert.ok(c.move(a,b.p));a.task='forage';a.foodGoal='protein';a.protein=0;a.returning=false;c.rand=()=>0;
 assert.ok(huntWildlife(c,a));assert.equal(c.stats.wildPreyCaught,1);assert.equal(c.wildlife.length,0);assert.ok(a.protein>0&&a.returning);
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('shared landscapes maintain one wildlife and runoff state',()=>{
 const w=new World(42,{landscape:true,depth:33}),[a,b]=w.colonies;const [p]=pair(a);
 assert.ok(w.add('flood',...a.xyz(p),20));assert.equal(a.runoff,b.runoff);assert.equal(a.wildlife,b.wildlife);
 w.step();const restored=restoreWorld(serializeWorld(w)).world;assert.equal(restored.invariant(),true);assert.equal(restored.colonies[0].runoff,restored.colonies[1].runoff);
});
