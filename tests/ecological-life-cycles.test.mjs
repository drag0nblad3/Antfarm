import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {advanceLife,lifeStage,canReproduce,mobileStage,validLife} from '../src/insect-life.mjs';
import {hostCue,hostSignal} from '../src/parasitoids.mjs';
import {addWildlife,wildlifeStep,validWildlife} from '../src/surface-wildlife.mjs';
import {addFeature,featureAt} from '../src/surface-ecology.mjs';
import {sitePressure,assessNestSite} from '../src/nest-sites.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
test('complete metamorphosis requires egg, juvenile, pupa and adult',()=>{
 const c={effectiveTemperature:()=>24},b={kind:'beetle',stage:'egg',progress:0,energy:.8,health:1,age:0};
 assert.equal(mobileStage(b),false);assert.equal(canReproduce(b),false);
 assert.equal(advanceLife(c,b,5,1,0),'transition');assert.equal(lifeStage(b),'juvenile');
 assert.equal(advanceLife(c,b,18,1,0),'transition');assert.equal(lifeStage(b),'pupa');
 assert.equal(advanceLife(c,b,8,1,0),'transition');assert.equal(lifeStage(b),'adult');assert.equal(canReproduce(b),true);assert.ok(validLife(b));
});
test('cold delays development; inundation can kill immature insects',()=>{
 const b={kind:'grasshopper',stage:'egg',progress:0,energy:.65,health:1};
 assert.equal(advanceLife({effectiveTemperature:()=>4},b,5,0,0),'egg');assert.equal(b.progress,0);
 assert.equal(advanceLife({effectiveTemperature:()=>24},b,10,0,1),'dead');
});
test('immature insects survive checkpoint and grasshopper browsing reduces plant health',()=>{
 const c=new Colony(42,{landscape:true,depth:33});const p=c.neighbors(c.entrance).find(q=>c.isSurface(q)&&!c.protectedCell(q));
 c.features.length=0;c.food.length=0;c.wildlife.length=0;
 assert.ok(addFeature(c,'plant',p,20));assert.ok(addWildlife(c,'grasshopper',p,'egg'));assert.ok(addWildlife(c,'grasshopper',p));
 const old=featureAt(c,p).health;wildlifeStep(c,.25);assert.ok(featureAt(c,p).health<old);assert.ok(validWildlife(c));assert.equal(c.wildlife[0].p,p);
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('host cues prefer exposed active compatible workers and never detect underground hosts',()=>{
 const c=new Colony(42,{species:'fire',landscape:true,depth:33});c.tick=180;
 const a=c.ants[1],p=c.entrance;assert.ok(c.move(a,p));a.task='forage';
 assert.ok(hostSignal(c,a)>0);assert.ok(hostCue(c,p,()=>[a])>0);
 a.climbHeight=1;assert.equal(hostCue(c,p,()=>[a]),0);a.climbHeight=0;
 c.tick=0;assert.equal(hostCue(c,p,()=>[a]),0);
});
test('site assessment distinguishes local rival presence from distant sites',()=>{
 const w=new World(42,{landscape:true,depth:33}),[c,r]=w.colonies,p=r.entrance,a=r.ants[1];
 const before=sitePressure(c,p);assert.ok(r.move(a,p));assert.ok(sitePressure(c,p)>before);
 assert.equal(sitePressure(c,c.entrance),0);
 assert.equal(assessNestSite(c,p).pressure,sitePressure(c,p));
 const [x,z]=c.xyz(p);assert.equal(assessNestSite(c,c.id(x,z,1)),null);
});
