import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {updateNestLifecycle,deteriorateVacantNests,nestStatus,ABANDONMENT_MINUTES} from '../src/nest-lifecycle.mjs';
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
 updateNestLifecycle(c);assert.equal(nestStatus(s),'vacant');
 const cadence=Math.max(1,Math.round(60/c.bioMinutes));
 c.tick+=Math.ceil(ABANDONMENT_MINUTES/c.bioMinutes/cadence)*cadence;
 updateNestLifecycle(c);assert.equal(nestStatus(s),'abandoned')
}
test('vacancy and abandonment preserve nest ID, cells and physical stores across checkpoint',()=>{
 const {c,s}=fixture();const id=s.nestId,cells=[...s.cells];abandon(c,s);
 assert.equal(c.stats.nestVacancies,1);assert.equal(c.stats.nestAbandonments,1);assert.equal(s.nestId,id);assert.deepEqual(s.cells,cells);assert.ok(cells.every(p=>!c.soil[p]));
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save)
});
test('absent foragers and actual brood prevent abandonment',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,s.nursery));assert.ok(adoptHome(c,a,s.p));assert.ok(c.move(a,path[2]));
 updateNestLifecycle(c);assert.equal(nestStatus(s),'occupied');
 assert.ok(c.move(a,c.queenCell));assert.ok(adoptHome(c,a,c.entrance));
 const b=c.brood[0];c.moveBrood(b,s.nursery);updateNestLifecycle(c);assert.equal(nestStatus(s),'occupied')
});
test('physical settling conserves soil and does not affect occupied cavities',()=>{
 const {c,s}=fixture();abandon(c,s);
 const q=s.nursery,[x,z,y]=c.xyz(q),ceiling=c.id(x,z,y-1);
 assert.ok(!s.cells.includes(ceiling));c.soil[ceiling]=2;c.moisture[ceiling]=.99;
 // Keep other possible ceiling samples dry to isolate this fixture.
 for(const v of s.cells){const [xx,zz,yy]=c.xyz(v);if(yy>1){const p=c.id(xx,zz,yy-1);if(p!==ceiling)c.moisture[p]=.3}}
 const cadence=Math.max(1,Math.round(360/c.bioMinutes));c.tick=Math.ceil(c.tick/cadence)*cadence;
 for(let i=0;i<40&&!c.soil[q];i++){deteriorateVacantNests(c);c.tick+=cadence}
 assert.equal(c.soil[q],1);assert.equal(c.soil[ceiling],1);assert.ok(c.stats.nestDecaySettles>0);
});
test('learned reoccupation reopens a blocked shaft without free excavation or teleporting',()=>{
 const {c,a,s,route}=fixture();abandon(c,s);c.soil[s.cells[0]]=2;
 assert.ok(c.move(a,c.queenCell));assert.ok(beginNestJourney(c,a,route));
 for(let i=0;i<160&&a.nestJourney;i++){const old=a.p;assert.ok(nestJourneyStep(c,a));assert.ok(c.dist(old,a.p)<=1);if(a.nestJourney)assert.ok(validNestJourney(c,a))}
 assert.equal(a.nestJourney,undefined);assert.equal(a.homeId,s.nestId);assert.equal(c.soil[s.cells[0]],0);assert.equal(c.stats.nestReopenDigs,2);assert.equal(c.stats.dumpedSoil,2);assert.equal(a.cargo,null);
 updateNestLifecycle(c);assert.equal(nestStatus(s),'occupied');assert.equal(c.stats.nestReoccupations,1)
});
test('reoccupying a collapsed nursery allows ordinary local repair, not instant reopening',()=>{
 const {c,a,s,route}=fixture();abandon(c,s);c.soil[s.nursery]=2;
 assert.ok(c.move(a,c.queenCell));assert.ok(beginNestJourney(c,a,route));
 for(let i=0;i<160&&a.nestJourney;i++){const old=a.p;assert.ok(nestJourneyStep(c,a));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.nestJourney,undefined);assert.equal(a.homeId,s.nestId);assert.notEqual(a.p,s.nursery);assert.equal(c.soil[s.nursery],2);assert.equal(a.task,'dig')
});
