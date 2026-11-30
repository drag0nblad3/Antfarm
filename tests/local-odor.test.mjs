import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {SurfaceFoodIndex} from '../src/landscape.mjs';
import {foodOdor,LocalOdorSampler,odorCue,odorMask,surfaceWind} from '../src/local-odor.mjs';
import {statusInfo,eventInfo} from '../src/ant-annotations.mjs';
function fixture(){
 const c=new Colony(42,{landscape:true,depth:33}),a=c.ants[1],[x,z]=c.xyz(c.entrance);
 c.food.length=0;a.task='forage';a.foodGoal='sugar';a.crop=.1;a.returning=false;a.memory=[];
 const p=c.id(x+8,z,0),f={p,type:'sugar',amount:20,capacity:0,aphids:0};c.food.push(f);
 assert.ok(c.move(a,c.entrance));a.scout={sector:0,goal:p,phase:0,started:c.tick};
 c.foodIndex=new SurfaceFoodIndex(c);
 return {c,a,f,x,z}
}
test('airborne odor has finite range and depends on wind and available food',()=>{
 const {c,f,x,z}=fixture(),down=c.id(x+11,z,0),up=c.id(x+5,z,0),far=c.id(x-8,z,0);
 const wind={x:1,z:0,speed:.6};
 assert.ok(foodOdor(c,down,f,wind)>foodOdor(c,up,f,wind));
 assert.equal(foodOdor(c,far,f,wind),0);
 const old=foodOdor(c,down,f,wind);f.amount=.1;
 assert.ok(foodOdor(c,down,f,wind)<old);f.amount=0;assert.equal(foodOdor(c,down,f,wind),0);
});
test('odor cue provides only an adjacent sensed direction, and a single-step sampler caches it',()=>{
 const {c,a,f,x,z}=fixture();const sampler=new LocalOdorSampler(c);
 sampler.wind={x:-1,z:0,speed:.6};
 const mask=odorMask(c,a),before=sampler.at(a.p,mask);
 assert.ok(before>0);assert.equal(sampler.at(a.p,mask),before);
 const next=odorCue(c,a,sampler);assert.notEqual(next,null);assert.equal(c.dist(a.p,next),1);
 assert.ok(sampler.at(next,mask)>before);
 a.returning=true;assert.equal(odorCue(c,a,sampler),null);
 a.returning=false;a.foodGoal='protein';assert.equal(odorCue(c,a,sampler),null);
});
test('wind is shared, deterministic and changes without consuming the ant RNG',()=>{
 const w=new World(42,{landscape:true,depth:33}),[a,b]=w.colonies;
 const rng=a.rng,wind=surfaceWind(a);assert.deepEqual(surfaceWind(b),wind);assert.equal(a.rng,rng);
 a.tick+=360;assert.notDeepEqual(surfaceWind(a),wind);
});
test('scout event and status have a distinct visual identity',()=>{
 assert.equal(statusInfo({scout:{},task:'forage',energy:.8,water:.8}).label,'Scouting');
 assert.equal(eventInfo('scout')[0],'Exploring new area');
 assert.equal(statusInfo({scout:{},task:'forage',returning:true,energy:.8,water:.8}).label,'Returning');
});

test('ablation switch is persistent and disables odor cues',()=>{
 const c=new Colony(42,{landscape:true,depth:33,odorCues:false});assert.equal(c.odorCues,false);assert.equal(odorCue(c,c.ants[1]),null);
 assert.equal(restoreColony(serializeColony(c)).odorCues,false);
});
