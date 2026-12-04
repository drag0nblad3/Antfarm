import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {updateNestSuccession} from '../src/nest-succession.mjs';
import {adoptHome} from '../src/nest-affiliation.mjs';
import {beginNestJourney,nestJourneyStep,validNestJourney} from '../src/nest-journey.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),[x,z]=c.xyz(c.entrance),a=c.ants[1];
 for(let xx=x+5;xx<=x+13;xx++)for(let zz=z-3;zz<=z+3;zz++)for(let y=1;y<=6;y++){const q=c.id(xx,zz,y);c.soil[q]=1;c.moisture[q]=.5;c.pathogen[q]=0;c.alarm[q]=0}
 const path=Array.from({length:9},(_,i)=>c.id(x+i,z,0));for(const q of path){c.soil[q]=0;c.moisture[q]=.3;c.alarm[q]=0}
 const p=path.at(-1);c.soil[c.id(x+8,z,1)]=0;const s=registerSecondary(c,p);assert.ok(s);
 for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;a.energy=.9;a.crop=.6;a.water=.9;a.injury=0;
 return {c,a,s,path,route:{from:0,to:s.nestId,path}}
}
function abandon(c,s){
 updateNestSuccession(c);assert.equal(s.vacantSince,c.tick);
 c.tick+=Math.ceil(3*1440/c.bioMinutes/24)*24;updateNestSuccession(c);assert.equal(s.abandonedAt,c.tick)
}
test('learned reoccupation reopens a blocked shaft without free excavation or teleporting',()=>{
 const {c,a,s,route}=fixture();abandon(c,s);c.soil[s.cells[0]]=2;
 assert.ok(c.move(a,c.queenCell));assert.ok(beginNestJourney(c,a,route));
 for(let i=0;i<160&&a.nestJourney;i++){const old=a.p;assert.ok(nestJourneyStep(c,a));assert.ok(c.dist(old,a.p)<=1);if(a.nestJourney)assert.ok(validNestJourney(c,a))}
 assert.equal(a.nestJourney,undefined);assert.equal(a.homeId,s.nestId);assert.equal(c.soil[s.cells[0]],0);assert.equal(c.stats.nestReopenDigs,2);assert.equal(c.stats.dumpedSoil,2);assert.equal(a.cargo,null);
 updateNestSuccession(c);assert.equal(s.abandonedAt,undefined);assert.equal(s.reoccupations,1)
});
test('reoccupying a collapsed nursery allows ordinary local repair, not instant reopening',()=>{
 const {c,a,s,route}=fixture();abandon(c,s);c.soil[s.nursery]=2;
 assert.ok(c.move(a,c.queenCell));assert.ok(beginNestJourney(c,a,route));
 for(let i=0;i<160&&a.nestJourney;i++){const old=a.p;assert.ok(nestJourneyStep(c,a));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.nestJourney,undefined);assert.equal(a.homeId,s.nestId);assert.notEqual(a.p,s.nursery);assert.equal(c.soil[s.nursery],2);assert.equal(a.task,'dig')
});
