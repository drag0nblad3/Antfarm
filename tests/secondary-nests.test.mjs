import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary,secondaryConstructionStep,secondaryReady,validSecondary} from '../src/secondary-nests.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true});
 const p=c.id(8,5,0),a=c.ants[1];
 for(let x=5;x<=11;x++)for(let z=2;z<=8;z++)for(let y=1;y<=5;y++){const q=c.id(x,z,y);c.soil[q]=1;c.moisture[q]=.3}
 c.soil[p]=0;c.moisture[p]=.3;c.alarm[p]=0;c.soil[c.id(8,5,1)]=0;
 const s=registerSecondary(c,p);assert.ok(s);
 assert.ok(c.move(a,p));a.task='forage';a.returning=false;a.energy=.9;a.water=.9;a.crop=.5;
 a.scout={sector:0,goal:p,phase:0,started:c.tick};a.nestStress={level:.8,tick:c.tick};
 a.nestObservations=[{p,quality:.7,tick:c.tick,visits:1}];
 return {c,p,a,s};
}
test('secondary chamber is excavated in connected order with a conserved soil ledger',()=>{
 const {c,p,a,s}=fixture();const original=c.entrance;
 for(let i=0;i<100&&(a.secondaryWork||!secondaryReady(c,s));i++){
  const prev=a.p;assert.ok(secondaryConstructionStep(c,a));assert.ok(c.dist(prev,a.p)<=1);
  if(c.soil[s.cells[1]])assert.ok(c.soil[s.cells[2]]);
 }
 assert.ok(secondaryReady(c,s));assert.equal(c.stats.secondaryDigs,4);
 assert.equal(c.stats.dug,c.stats.dumpedSoil);assert.equal(a.cargo,null);assert.equal(c.entrance,original);
 assert.equal(c.stats.secondaryChambers,1);assert.ok(validSecondary(c));assert.equal(c.invariant(),true);
});
test('partially excavated secondary nest and worker survive checkpoint',()=>{
 const {c,a}=fixture();assert.ok(secondaryConstructionStep(c,a));const save=serializeColony(c);
 assert.equal(serializeColony(restoreColony(save)),save);
});
test('danger stops excavation and preserves unfinished work',()=>{
 const {c,p,a,s}=fixture();c.alarm[p]=2;
 assert.equal(secondaryConstructionStep(c,a),false);assert.equal(c.stats.secondaryDigs,0);
 assert.equal(secondaryReady(c,s),false);
});

test('collapsed exit does not teleport or erase a trapped worker or its soil load',()=>{
 const {c,a,s}=fixture();assert.ok(secondaryConstructionStep(c,a));
 assert.equal(a.p,s.cells[0]);assert.ok(secondaryConstructionStep(c,a));
 assert.equal(a.cargo,'soil');c.soil[s.p]=255;
 const prior=a.p;assert.ok(secondaryConstructionStep(c,a));
 assert.equal(a.p,prior);assert.equal(a.cargo,'soil');assert.equal(c.stats.secondaryBlockedExits,1);
 c.soil[s.p]=0;assert.ok(secondaryConstructionStep(c,a));assert.equal(a.p,s.p);
});
