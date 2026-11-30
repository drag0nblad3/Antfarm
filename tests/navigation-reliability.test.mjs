import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {addFeature,featureAt,climbStep} from '../src/surface-ecology.mjs';
import {canopyNeighbors,rootStrength,surfaceAdjacent} from '../src/landscape-networks.mjs';
import {returnDetourStep,adaptFoodGoal,rejoinMemory,validNavigation} from '../src/foraging-navigation.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function spot(c){
 for(let z=2;z<c.d-3;z++)for(let x=2;x<c.nestX-4;x++){
  const cells=[c.id(x,z,0),c.id(x+1,z,0),c.id(x+2,z,0),c.id(x,z+1,0),c.id(x+1,z+1,0),c.id(x+2,z+1,0)];
  if(cells.every(p=>!c.soil[p]&&!c.occ[p]&&!featureAt(c,p)&&!c.protectedCell(p)&&!c.food.some(f=>f.p===p)))return cells
 }throw Error('No vacant patch')
}
test('explicit branch anchor and root reach follow actual coordinates',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),[p,q]=spot(c),[x,z,y]=c.xyz(p);
 assert.equal(y,0);assert.equal(c.id(x,z,y),p);assert.ok(surfaceAdjacent(c,p).includes(q));assert.ok(addFeature(c,'plant',p,20));assert.ok(addFeature(c,'branch',q,20,p));
 const plant=featureAt(c,p),branch=featureAt(c,q);assert.equal(plant.kind,'plant');assert.equal(branch.anchor,p);assert.equal(plant.size,branch.size);
 assert.ok(canopyNeighbors(c,p).includes(q));assert.ok(canopyNeighbors(c,q).includes(p));assert.ok(canopyNeighbors(c,p,k=>featureAt(c,k)).includes(q));
 const soil=c.id(x,z,1);assert.deepEqual(c.xyz(soil),[x,z,1]);assert.ok(soil>=c.surfaceCount);assert.ok(rootStrength(c,soil)>0);assert.ok(rootStrength(c,soil,k=>featureAt(c,k))>0);
});
test('detour survives save and resumes without another search',()=>{
 const c=new Colony(73,{landscape:true,depth:33}),[p,blocked,end]=spot(c),a=c.ants[1];c.move(a,p);a.returning=true;a.route=[end,blocked];c.soil[blocked]=255;
 assert.ok(returnDetourStep(c,a));assert.equal(c.stats.returnSearches,1);assert.ok(a.navPlan?.path.length);assert.ok(validNavigation(c,a));
 const copy=restoreColony(serializeColony(c)),b=copy.ants.find(b=>b.id===a.id);assert.deepEqual(b.navPlan,a.navPlan);
 for(let i=0;i<12&&b.navPlan;i++){assert.ok(returnDetourStep(copy,b));}
 assert.equal(b.p,end);assert.equal(copy.stats.returnSearches,1);assert.equal(copy.stats.routeRecoveries,1);assert.equal(copy.invariant(),true);
});
test('hungry individual changes food goal and only rejoins nearby known trail',()=>{
 const c=new Colony(17,{landscape:true,depth:33,species:'pheidole'}),[p,q,r]=spot(c),a=c.ants[1];c.move(a,q);a.foodGoal='protein';a.crop=.1;a.energy=.8;a.returning=false;
 assert.ok(adaptFoodGoal(c,a,[]));assert.equal(a.foodGoal,'sugar');assert.equal(c.stats.foodGoalSwitches,1);
 assert.ok(c.add('sugar',...c.xyz(r),20));a.memory=[p,q,r];a.memoryFood='sugar';a.memoryIndex=0;assert.equal(rejoinMemory(c,a),r);assert.equal(a.memoryIndex,2);
});
