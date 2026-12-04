import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {depositSeeds,collectFungalFragment,depositFungalFragment,depositLeaves,discardGardenMaterial} from '../src/resource-storage.mjs';
test('seed storage is local, finite and one-shot',()=>{
 const c=new Colony(42,{species:'harvester'}),a=c.ants[1];a.material={type:'seeds',amount:.7};
 assert.equal(depositSeeds(c,a,c.entrance),false);assert.equal(depositSeeds(c,a,c.queenCell),c.dist(a.p,c.queenCell)<=1?.7:false);
 if(a.material)assert.equal(depositSeeds(c,a,a.p),.7);
 assert.equal(c.granaries.reduce((s,g)=>s+g.amount,0),.7);assert.equal(c.stats.seedStored,.7);assert.equal(depositSeeds(c,a,a.p),false)
});
test('fungal fragments cannot be delivered remotely, expired, or into unsafe cells',()=>{
 const c=new Colony(42,{species:'atta'}),a=c.ants[1],g=c.gardens[0];assert.ok(c.move(a,g.p));g.biomass=20;
 const target=c.queenCell;assert.equal(collectFungalFragment(c,a,g,target,c.tick+1),.8);assert.equal(g.biomass,19.2);
 c.tick++;assert.equal(depositFungalFragment(c,a),false);assert.equal(discardGardenMaterial(c,a),true);assert.equal(c.stats.fungusLostInTransit,.8);
 assert.equal(collectFungalFragment(c,a,g,target,c.tick+10),.8);c.moisture[target]=.96;assert.equal(depositFungalFragment(c,a),false);
 c.moisture[target]=.6;c.pathogen[target]=0;c.waste[target]=0;const r=depositFungalFragment(c,a);assert.ok(r);assert.equal(r.amount,.8);assert.equal(r.created,true);assert.equal(c.stats.fungusMoved,.8);
});
test('leaf substrate cannot be duplicated or delivered to a nonexistent garden',()=>{
 const c=new Colony(42,{species:'atta'}),a=c.ants[1],g=c.gardens[0];assert.ok(c.move(a,g.p));a.material={type:'leaves',amount:.5};
 assert.equal(depositLeaves(c,a,{...g}),false);const before=g.substrate;assert.equal(depositLeaves(c,a,g),.5);assert.equal(g.substrate,before+.5);assert.equal(depositLeaves(c,a,g),false)
});
