import {forageDiagnostics} from '../src/forage-diagnostics.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {beginDelivery,deliveryStep,followTunnel,recordTunnel,validDelivery} from '../src/food-delivery.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
test('loaded returners receive independent unloading time, with conserved crop',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),a=c.ants[1],q=c.ants[0];
 a.returning=true;a.task='forage';a.trip=199;a.crop=.8;a.energy=.96;q.crop=.1;q.energy=.3;
 c.tick=100;beginDelivery(c,a);assert.equal(a.trip,0);assert.equal(a.delivery.entered,100);
 c.rand=()=>0;const total=a.crop+q.crop;c.feed(a,[q],[]);
 assert.ok(q.crop>.1);assert.ok(Math.abs(a.crop+q.crop-total)<1e-9);assert.ok(c.stats.deliveredQueenCrop>0);
 assert.ok(deliveryStep(c,a,[q]));assert.equal(a.returning,true);
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
 c.tick=281;assert.ok(deliveryStep(c,a,[q]));assert.equal(a.returning,false);assert.equal(c.stats.deliveryRuns,1);assert.equal(a.delivery,undefined);
});
test('individual tunnel memory is learned from contiguous walked cells and reversed on return',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),a=c.ants[1],[x,z]=c.xyz(c.entrance),p=c.id(x,z,2),q=c.id(x,z,1),r=c.entrance;
 assert.ok(c.move(a,p));a.task='forage';a.returning=false;a.trip=123;
 assert.ok(c.move(a,q));assert.ok(c.move(a,r));assert.deepEqual(a.tunnelMemory,[p,q,r]);assert.equal(a.trip,0);
 a.returning=true;assert.ok(c.move(a,q));assert.ok(followTunnel(c,a,c.queenCell));assert.equal(a.p,p);assert.equal(c.stats.tunnelMemorySteps,1);
 assert.ok(validDelivery(c,a));assert.equal(c.invariant(),true);
});

test('observational diagnostics do not modify colony or random state',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),before=serializeColony(c),m=forageDiagnostics(c);
 assert.ok(m.inventory.sugar>0);assert.ok(m.withinNominalRange.sugar<=m.inventory.sugar);assert.equal(m.outdoorWorkers,0);assert.equal(serializeColony(c),before);
});
