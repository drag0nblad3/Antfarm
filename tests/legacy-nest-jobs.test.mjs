import test from 'node:test';
import assert from 'node:assert/strict';
import {removeSoilGranule} from '../src/cargo-logistics.mjs';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {migrateLegacyNestJob} from '../src/legacy-nest-jobs.mjs';
import {validNestJourney,nestJourneyStep} from '../src/nest-journey.mjs';
import {homeEntrance,validAffiliation} from '../src/nest-affiliation.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),[x,z]=c.xyz(c.entrance),a=c.ants[1];
 for(let xx=x+5;xx<=x+13;xx++)for(let zz=z-3;zz<=z+3;zz++)for(let y=1;y<=6;y++){const q=c.id(xx,zz,y);c.soil[q]=1;c.moisture[q]=.5;c.pathogen[q]=0;c.alarm[q]=0}
 const path=Array.from({length:9},(_,i)=>c.id(x+i,z,0));for(const q of path){c.soil[q]=0;c.moisture[q]=.3;c.alarm[q]=0}
 const p=path.at(-1);c.soil[c.id(x+8,z,1)]=0;const s=registerSecondary(c,p);assert.ok(s);
 for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;a.energy=.9;a.crop=.6;a.water=.9;a.injury=0;
 return {c,a,s,path}
}
test('old resident maintenance load becomes ordinary home-affiliated cargo',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,s.nursery));const soil=c.neighbors(a.p).find(q=>!c.isSurface(q)&&c.soil[q]>0&&c.soil[q]<255&&!c.protectedCell(q));assert.ok(removeSoilGranule(c,a,soil));
 a.satelliteDuty={p:s.p,path,phase:'maintenance',since:c.tick,blocked:0,retire:false,maintenance:{target:s.cells[3],origin:s.nursery,started:c.tick,stage:'haul',repair:true}};
 const pos=a.p,crop=a.crop;assert.ok(migrateLegacyNestJob(c,a));assert.equal(a.p,pos);assert.equal(a.crop,crop);assert.equal(a.cargo,'soil');assert.equal(a.homeId,s.nestId);assert.equal(a.satelliteDuty,undefined);assert.ok(validAffiliation(c,a));
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save)
});
test('old in-flight brood transfer becomes a generic journey without losing its load',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,path[1]));const b=c.brood[0];c.moveBrood(b,a.p);b.stage='pupa';a.carryingBrood=b.id;
 a.nestTransfer={p:s.p,path,started:c.tick,back:false,blocked:0};const pos=a.p;
 assert.ok(migrateLegacyNestJob(c,a));assert.equal(a.p,pos);assert.equal(a.carryingBrood,b.id);assert.equal(a.nestTransfer,undefined);assert.ok(validNestJourney(c,a));
 for(let i=0;i<80&&a.nestJourney;i++){const old=a.p;assert.ok(nestJourneyStep(c,a));assert.ok(c.dist(a.p,old)<=1)}
 assert.equal(a.nestJourney,undefined);assert.equal(b.p,s.nursery);assert.equal(a.carryingBrood,null);assert.equal(homeEntrance(c,a),c.entrance);assert.equal(c.stats.secondaryBroodDelivered,1);
});
test('old local forage route becomes ordinary return to the actual home',()=>{
 const {c,a,s,path}=fixture(),q=c.neighbors(s.p).find(q=>c.isSurface(q)&&!c.soil[q]);assert.ok(c.move(a,q));
 a.material={type:'seeds',amount:.4};a.satelliteDuty={p:s.p,path,phase:'localForage',since:c.tick,blocked:0,retire:false,forage:{path:[s.p,q],started:c.tick,back:true,blocked:0,goal:'sugar'}};
 assert.ok(migrateLegacyNestJob(c,a));assert.equal(a.homeId,s.nestId);assert.equal(a.material.amount,.4);assert.deepEqual(a.route,[s.p]);assert.equal(a.returning,true)
});
