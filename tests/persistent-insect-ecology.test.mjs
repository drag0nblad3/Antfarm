import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {parasiteExit,developmentRate,phoridContact} from '../src/parasitoids.mjs';
import {addWildlife,wildlifeStep} from '../src/surface-wildlife.mjs';
import {addFeature,featureAt,removeFeature} from '../src/surface-ecology.mjs';
import {aphidAt,ladybirdLayer,matchingGuard,disperseAphids} from '../src/canopy-insects.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
test('terminal host follows known exit, dies at actual position, and produces a viable pupa',()=>{
 const c=new Colony(42,{species:'fire',landscape:true,depth:33}),a=c.ants[1],[x,z]=c.xyz(c.entrance),p=c.id(x,z,1);
 c.temperature=24;c.wildlife.length=0;
 assert.ok(c.move(a,p));a.tunnelMemory=[p,c.entrance];a.parasite={remaining:.3};
 assert.ok(parasiteExit(c,a));assert.equal(a.p,c.entrance);assert.equal(c.stats.phoridExitSteps,1);
 a.parasite.remaining=.001;a.energy=.9;a.water=.9;c.step();
 assert.ok(!c.ants.includes(a));assert.equal(c.stats.phoridDeaths,1);assert.equal(c.stats.phoridPupae,1);
 const pupa=c.wildlife.find(b=>b.kind==='phoridPupa');assert.ok(pupa);assert.equal(pupa.p,c.entrance);assert.equal(pupa.hostBase,c.idBase);
 const saved=serializeColony(c),copy=restoreColony(saved);assert.equal(serializeColony(copy),saved);
 copy.moisture[pupa.p]=.35;wildlifeStep(copy,25);
 assert.equal(copy.stats.phoridEmergences,1);assert.ok(copy.wildlife.some(b=>b.id===pupa.id&&b.kind==='phorid'&&b.eggs===4));
 assert.equal(copy.invariant(),true);
});
test('premature host death cannot produce a pupa; eggs are finite',()=>{
 const c=new Colony(42,{species:'fire',landscape:true,depth:33}),a=c.ants[1],b=c.ants[2],p=c.entrance;
 c.temperature=24;c.tick=180;c.wildlife.length=0;assert.ok(c.move(a,p));assert.ok(c.move(b,p));
 const fly={p,energy:1,eggs:1};
 assert.ok(phoridContact(c,fly,[a],()=>0));assert.equal(fly.eggs,0);
 assert.ok(phoridContact(c,fly,[b],()=>0));assert.equal(b.parasite,undefined);
 a.injury=1;c.step();assert.equal(c.stats.phoridLost,1);assert.equal(c.stats.phoridPupae,0);
 c.temperature=8;assert.equal(developmentRate(c),0);
});
function canopyFixture(){
 const c=new Colony(42,{landscape:true,depth:33}),[x,z]=c.xyz(c.entrance),p=c.id(x+3,z,0),q=c.id(x+4,z,0);
 c.food.length=0;c.features.length=0;c.wildlife.length=0;
 assert.ok(addFeature(c,'plant',p,30));assert.ok(addFeature(c,'plant',q,30));
 c.food.push({p,type:'aphids',amount:10,aphids:30,capacity:0,elevated:true});
 assert.ok(addWildlife(c,'ladybird',p));return {c,p,q,b:c.wildlife[0]};
}
test('ground ants cannot guard canopy aphids; ladybird reaches the correct layer',()=>{
 const {c,p,b}=canopyFixture(),a=c.ants[1];
 assert.equal(aphidAt(c,b),undefined);assert.ok(ladybirdLayer(c,b,()=>0));assert.ok(b.elevated);assert.equal(aphidAt(c,b),c.food[0]);
 assert.ok(c.move(a,p));assert.equal(matchingGuard(c,a,b),false);a.climbHeight=featureAt(c,p).size;
 assert.equal(matchingGuard(c,a,b),true);a.climbHeight=0;
 assert.ok(c.move(a,c.entrance));assert.ok(removeFeature(c,p));assert.equal(b.elevated,undefined);assert.equal(c.food[0].elevated,undefined);
});
test('aphid dispersal transfers finite existing population to a nearby plant',()=>{
 const {c,p,q}=canopyFixture();let done=false;
 for(let day=1;day<=30;day++){c.tick=360*day;disperseAphids(c);if(c.stats.aphidDispersals){done=true;break}}
 assert.ok(done);assert.equal(c.food.reduce((n,f)=>n+f.aphids,0),30);assert.equal(c.food.reduce((n,f)=>n+f.amount,0),10);
 assert.ok(c.food.some(f=>f.p===q&&f.elevated));const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('new habitats seed visible ecological interactions and preserve shared checkpoints',()=>{
 const c=new Colony(42,{scenario:'canopy_meadow',landscape:true,depth:33});assert.ok(c.food.some(f=>f.type==='aphids'&&f.elevated));assert.ok(c.wildlife.some(b=>b.kind==='ladybird'));
 const w=new World(42,{scenario:'parasitoid_habitat',landscape:true,depth:33,colonies:[{species:'lasius'},{species:'fire'}]});assert.ok(w.colonies[0].wildlife.some(b=>b.kind==='phorid'));assert.equal(restoreWorld(serializeWorld(w)).world.invariant(),true);
});
