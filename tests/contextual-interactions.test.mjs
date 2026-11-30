import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {encounterDecision,interactionProfile,rememberDanger,defenseStep} from '../src/contextual-interactions.mjs';
import {aphidInteraction} from '../src/aphid-interactions.mjs';
import {addWildlife,wildlifeStep,huntWildlife} from '../src/surface-wildlife.mjs';
import {serializeWorld,restoreWorld,serializeColony,restoreColony} from '../src/checkpoint.mjs';
function contact(){
 const w=new World(42,{landscape:true,depth:33,colonies:[{species:'pheidole'},{species:'fire'}]}),[a,b]=w.colonies,x=a.ants[1],y=b.ants[1],[ex,ez]=a.xyz(a.entrance),p=a.id(ex+8,ez,0);
 assert.ok(a.move(x,p));assert.ok(b.move(y,p));x.template=[0,0,0,0];y.odor=[1,1,1,1];x.energy=.9;x.crop=.5;
 return {w,a,b,x,y,p};
}
test('rival decisions depend on load, injury, local numbers and caste, not only species',()=>{
 const {w,a,b,x,y,p}=contact(),base=encounterDecision(a,x,b,y);
 assert.ok(base.risk>.9);assert.ok(base.fireThreat);
 x.returning=true;const loaded=encounterDecision(a,x,b,y);
 assert.ok(loaded.hostility<base.hostility);assert.ok(loaded.retreat>=base.retreat);
 x.returning=false;x.injury=.6;assert.ok(encounterDecision(a,x,b,y).hostility<base.hostility);
 x.injury=0;const rock=new Colony(1,{species:'rock'}),fire=new Colony(1,{species:'fire'});
 assert.ok(interactionProfile(rock).boldness<interactionProfile(fire).boldness);
 rememberDanger(a,x,p,'retreat',1);const save=serializeWorld(w),copy=restoreWorld(save).world;
 assert.deepEqual(copy.colonies[0].ants[1].danger,x.danger);
 assert.ok(defenseStep(a,x));assert.ok(a.dist(x.p,p)>0);assert.equal(w.invariant(),true);
});
test('protein-seeking ants consume finite aphid biomass, whereas sugar seekers attend',()=>{
 const c=new Colony(42,{species:'lasius',landscape:true,depth:33}),a=c.ants[1],[x,z]=c.xyz(c.entrance),p=c.id(x+2,z,0);
 c.food.length=0;c.food.push({p,type:'aphids',amount:.1,aphids:12,capacity:0});
 assert.ok(c.move(a,p));a.crop=.5;a.energy=.9;a.task='forage';a.foodGoal='sugar';c.rand=()=>0;
 assert.ok(aphidInteraction(c,a));assert.equal(c.food[0].aphids,12);assert.equal(c.stats.aphidAttendance,1);
 a.foodGoal='protein';const protein=a.protein;assert.ok(aphidInteraction(c,a));assert.ok(c.food[0].aphids<12);assert.ok(Math.abs(a.protein-protein-(12-c.food[0].aphids)*.12)<1e-9);
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
});
test('nearby tending ants reduce ladybird predation without creating aphids',()=>{
 const run=guarded=>{const c=new Colony(42,{species:'lasius',landscape:true,depth:33}),[x,z]=c.xyz(c.entrance),p=c.id(x+2,z,0);
 c.food.length=0;c.food.push({p,type:'aphids',amount:6,aphids:12,capacity:0});c.wildlife.length=0;
 assert.ok(addWildlife(c,'ladybird',p));if(guarded)assert.ok(c.move(c.ants[1],p));c.tick=1;
 wildlifeStep(c,1/360);return c.food[0].aphids};
 assert.ok(run(true)>run(false));assert.ok(run(true)<=12);
});
test('capturing prey retains unused carcass biomass',()=>{
 const c=new Colony(42,{species:'fire',landscape:true,depth:33}),a=c.ants[1],p=c.entrance;
 c.wildlife.length=0;c.food.length=0;assert.ok(addWildlife(c,'cricket',p));assert.ok(c.move(a,p));
 a.foodGoal='protein';a.protein=.5;a.returning=false;c.rand=()=>0;
 assert.ok(huntWildlife(c,a));assert.equal(c.wildlife.length,0);assert.equal(a.protein,1);
 assert.ok(Math.abs(c.food[0].amount-.4)<1e-9);
});
