import test from 'node:test';
import assert from 'node:assert/strict';
import {World,nestSites} from '../src/world.mjs';
import {serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {SimulationHost,renderView} from '../src/simulation-host.mjs';
import {markTerritory,territoryAt,territoryWeight} from '../src/territory.mjs';
const profiles=['lasius','pheidole','fire','harvester'].map(species=>({species}));
test('four founding nests share environment, but not pheromones or identities',()=>{
 const w=new World(42,{landscape:true,depth:33,colonies:profiles});
 assert.equal(w.colonies.length,4);assert.equal(new Set(w.colonies.map(c=>c.entrance)).size,4);
 assert.deepEqual(w.colonies.map(c=>c.xyz(c.entrance).slice(0,2)),nestSites(4,33));
 assert.equal(w.ants.length,36);
 for(const c of w.colonies){assert.equal(c.food,w.colonies[0].food);assert.equal(c.soil,w.colonies[0].soil);assert.equal(c.occ,w.colonies[0].occ)}
 assert.equal(new Set(w.colonies.map(c=>c.trail)).size,4);
 assert.equal(new Set(w.colonies.map(c=>c.territory)).size,4);
 assert.equal(w.invariant(),true);
 for(let i=0;i<72;i++)w.step();
 assert.equal(w.invariant(),true);
 const save=serializeWorld(w,3),restored=restoreWorld(save);
 assert.equal(restored.active,3);assert.equal(restored.world.invariant(),true);assert.equal(serializeWorld(restored.world,3),save);
 w.step();restored.world.step();assert.equal(serializeWorld(restored.world,3),serializeWorld(w,3));
});
test('third and fourth colonies see all foreign ants and independent territorial marks',()=>{
 const w=new World(73,{landscape:true,depth:33,colonies:profiles}),[a,b,c,d]=w.colonies;
 const p=a.entrance,q=a.neighbors(p).find(q=>a.isSurface(q)&&!a.soil[q]);
 assert.ok(a.move(a.ants[1],p));assert.ok(c.move(c.ants[1],p));assert.ok(d.move(d.ants[1],q));
 assert.ok(w.foreignNearby(c,p));assert.ok(w.foreignNearby(d,q));
 assert.deepEqual(new Set(w.rivals(c,p).map(v=>w.ownerOf(v))),new Set([a,d]));
 const x=d.ants[1];x.returning=true;x.trailStrength=.5;for(let i=0;i<10;i++)markTerritory(d,x,q);
 assert.ok(territoryAt(d,q)>.5);assert.equal(territoryAt(a,q),0);assert.ok(territoryWeight(a,a.ants[1],q)<1);
 w.recordRival(a,c,'encounters');w.recordRival(a,d,'encounters');w.recordRival(a,d,'retreats');assert.equal(a.rivalRecords.length,2);assert.equal(a.rivalRecords.find(r=>r.other===d.idBase).retreats,1);assert.deepEqual(restoreWorld(serializeWorld(w)).world.colonies[0].rivalRecords,a.rivalRecords);
 assert.equal(w.invariant(),true);
});
test('worker host creates three colonies and preserves selected focus on load',()=>{
 const h=new SimulationHost({depth:33,landscape:true});
 const r=h.command({type:'new',seed:42,config:{species:'lasius',scenario:'baseline'},shared:true,rivals:['rock','fire']});
 assert.equal(h.world.colonies.length,3);
 const view=renderView(h.snapshot().state);
 assert.equal(view.world.colonies.length,3);
 const saved=serializeWorld(h.world,2);h.command({type:'load',checkpoint:saved});assert.equal(h.sim.profile.id,'fire');
 assert.equal(h.world.invariant(),true);
});
