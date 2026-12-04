import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {pickupBrood,followCarriedBrood,dropCarriedBrood,clearLostBrood,validBroodCargo,unloadSolidCargo} from '../src/cargo-logistics.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),a=c.ants[1],b=c.brood[0];
 c.moveBrood(b,a.p);return {c,a,b}
}
test('brood cargo has a unique carrier, moves with that worker, and roundtrips exactly',()=>{
 const {c,a,b}=fixture();assert.ok(pickupBrood(c,a,b));assert.equal(pickupBrood(c,a,b),false);
 assert.ok(validBroodCargo(c));const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 const old=a.p,q=c.neighbors(old).find(p=>!c.soil[p]&&!c.isSurface(p)&&c.occ[p]<3);assert.notEqual(q,undefined);assert.ok(c.move(a,q));assert.equal(b.p,a.p,'central movement preserves the cargo even outside nursing policy');assert.ok(followCarriedBrood(c,a,b,old));assert.equal(b.p,a.p);
 dropCarriedBrood(c,a,b);assert.equal(a.carryingBrood,null);assert.ok(validBroodCargo(c));
});
test('duplicate and mismatched carrier positions are rejected',()=>{
 const {c,a,b}=fixture();assert.ok(pickupBrood(c,a,b));const other=c.ants[2];
 other.carryingBrood=b.id;assert.equal(validBroodCargo(c),false);other.carryingBrood=null;
 b.p=c.entrance;assert.equal(validBroodCargo(c),false);assert.throws(()=>restoreColony(serializeColony(c)),/brood cargo ledger/);
});
test('lost brood clears stale state at phase boundary and on legacy restore',()=>{
 const {c,a,b}=fixture();assert.ok(pickupBrood(c,a,b));c.brood=c.brood.filter(x=>x!==b);
 const restored=restoreColony(serializeColony(c));assert.equal(restored.ants.find(x=>x.id===a.id).carryingBrood,null);
 clearLostBrood(c);assert.equal(a.carryingBrood,null);assert.ok(validBroodCargo(c));
});
test('refuse unload is physical and one-shot',()=>{
 const {c,a}=fixture();a.cargo='infectedWaste';a.wasteLoad=.5;
 assert.equal(unloadSolidCargo(c,a),false);assert.equal(a.wasteLoad,.5);
 assert.ok(c.move(a,c.entrance));const before=c.waste[a.p],pathogen=c.pathogen[a.p],removed=c.stats.wasteRemoved;
 assert.ok(unloadSolidCargo(c,a));assert.equal(a.cargo,null);assert.equal(a.wasteLoad,undefined);assert.ok(Math.abs(c.waste[a.p]-before-.5)<1e-6);
 assert.ok(c.pathogen[a.p]>=pathogen);assert.equal(c.stats.wasteRemoved,removed+1);assert.equal(unloadSolidCargo(c,a),false);
});
