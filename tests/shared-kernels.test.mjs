import test from 'node:test';
import assert from 'node:assert/strict';
import {harvestQuantity,applyHarvest} from '../src/resource-harvest.mjs';
import {validSurfacePath,appendRouteCell} from '../src/nest-routes.mjs';
import {Colony} from '../src/colony.mjs';
test('shared harvest is conservative, capacity-limited and refuses overwritten cargo',()=>{
 const c=new Colony(42,{species:'harvester',depth:33,landscape:true}),a=c.ants[1];
 a.crop=.2;a.protein=.1;a.material=null;
 const sugar={p:c.entrance,type:'sugar',amount:1},before=sugar.amount+a.crop,q=harvestQuantity(c,a,sugar);
 assert.ok(applyHarvest(c,a,sugar,q));assert.ok(Math.abs(sugar.amount+a.crop-before)<1e-9);
 assert.equal(applyHarvest(c,a,sugar,10),false);
 const seeds={p:c.entrance,type:'seeds',amount:1},r=harvestQuantity(c,a,seeds);
 assert.ok(applyHarvest(c,a,seeds,r));assert.equal(a.material.amount,r);assert.equal(harvestQuantity(c,a,seeds),0);
 assert.equal(applyHarvest(c,a,seeds,.1),false);
});
test('route memory rejects out-of-bounds cells, jumps and loops without forgetting blocked cells',()=>{
 const c={surfaceCount:16,isSurface:p=>p<16,dist:(a,b)=>Math.abs(a%4-b%4)+Math.abs(Math.floor(a/4)-Math.floor(b/4))};
 assert.equal(validSurfacePath(c,[-1,0]),false);assert.equal(validSurfacePath(c,[15,16]),false);
 assert.equal(validSurfacePath(c,[0,2]),false);assert.equal(validSurfacePath(c,[0,1,0]),false);
 const path=[0,1,2];appendRouteCell(path,1);appendRouteCell(path,5);assert.deepEqual(path,[0,1,5]);assert.ok(validSurfacePath(c,path,{from:0,to:5}));
});

test('every supported resource type is debited against actual carried food or material',()=>{
 const c=new Colony(42,{species:'atta',depth:33,landscape:true}),a=c.ants[1];
 for(const type of ['sugar','aphids','protein','insects','seeds','leaves']){
  a.crop=.2;a.protein=.1;a.water=.6;a.material=null;
  const f={p:c.entrance,type,amount:1,carrion:type==='insects'},q=harvestQuantity(c,a,f);
  assert.ok(applyHarvest(c,a,f,q));
  assert.ok(Math.abs((a.crop-.2)+(a.protein-.1)+(a.material?.amount??0)-q)<1e-9,type);
  assert.ok(Math.abs(f.amount+q-1)<1e-9,type);
 }
 assert.equal(harvestQuantity(c,a,{p:c.entrance,type:'unknown',amount:1}),0);
});
