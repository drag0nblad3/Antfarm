import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {allNests,validRegistry} from '../src/nest-registry.mjs';
import {adoptHome,homeEntrance,homeNursery} from '../src/nest-affiliation.mjs';
import {recordHomeRoute,routesFromHome,validHomeRoutes} from '../src/nest-route-memory.mjs';
import {beginNestJourney,nestJourneyStep,queenJourneyStep,validNestJourney,considerBroodJourney} from '../src/nest-journey.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),[x,z]=c.xyz(c.entrance),a=c.ants[1],b=c.ants[2],queen=c.ants[0];
 for(let xx=x+5;xx<=x+13;xx++)for(let zz=z-3;zz<=z+3;zz++)for(let y=1;y<=6;y++){const q=c.id(xx,zz,y);c.soil[q]=1;c.moisture[q]=.5;c.pathogen[q]=0;c.alarm[q]=0}
 const path=Array.from({length:9},(_,i)=>c.id(x+i,z,0));for(const p of path){c.soil[p]=0;c.moisture[p]=.3;c.alarm[p]=0}
 const p=path.at(-1);c.soil[c.id(x+8,z,1)]=0;const s=registerSecondary(c,p);assert.ok(s);
 for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 for(const v of [a,b,queen]){v.energy=.9;v.crop=.6;v.water=.9;v.injury=0;v.cargo=null;v.material=null}
 const route={from:0,to:s.nestId,path};
 return {c,a,b,queen,s,path,route}
}
function travel(c,a,max=150){
 for(let i=0;i<max&&a.nestJourney;i++){const p=a.p;assert.ok(nestJourneyStep(c,a));assert.ok(c.dist(p,a.p)<=1);if(a.nestJourney)assert.ok(validNestJourney(c,a))}
 assert.equal(a.nestJourney,undefined)
}
test('common nest registry has stable IDs and saves both occupied homes',()=>{
 const {c,a,s}=fixture();assert.deepEqual(allNests(c).map(s=>s.nestId),[0,1]);assert.ok(validRegistry(c));
 assert.ok(c.move(a,s.nursery));assert.ok(adoptHome(c,a,s.p));assert.equal(a.homeId,s.nestId);
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 const legacy=JSON.parse(save);delete legacy.nestRegistry;for(const n of legacy.secondaryNests){delete n.nestId;delete n.nursery}for(const w of legacy.ants)delete w.homeId;
 const restored=restoreColony(JSON.stringify(legacy));assert.ok(validRegistry(restored));assert.equal(restored.ants.find(w=>w.id===a.id).homeId,1)
});
test('a real traversed route permits travel in either direction without changing colony identity',()=>{
 const {c,a,s,path,route}=fixture();assert.ok(c.move(a,c.entrance));for(const q of path.slice(1))assert.ok(c.move(a,q));assert.ok(validHomeRoutes(c,a));assert.deepEqual(routesFromHome(c,a)[0].path,path);
 assert.ok(c.move(a,c.primaryNest.cells.find(q=>c.occ[q]<3)));const crop=a.crop;
 assert.ok(beginNestJourney(c,a,route));travel(c,a);assert.equal(a.homeId,s.nestId);assert.equal(a.p,s.nursery);assert.equal(a.crop,crop);
 const back=routesFromHome(c,a)[0];assert.equal(back.to,0);assert.ok(beginNestJourney(c,a,back));travel(c,a);assert.equal(a.homeId,0);assert.equal(a.p,c.primaryNest.nursery);assert.equal(homeEntrance(c,a),c.entrance)
});
test('queen uses the same physical journey and retains her identity without converting nest ownership',()=>{
 const {c,queen,s,route}=fixture(),id=queen.id,old=c.entrance;
 assert.ok(beginNestJourney(c,queen,route));travel(c,queen);
 assert.equal(queen.id,id);assert.equal(queen.task,'queen');assert.equal(queen.p,s.nursery);assert.equal(queen.homeId,s.nestId);assert.equal(homeNursery(c,queen),s.nursery);assert.equal(c.entrance,old)
});
test('queen does not begin on one report or without local adverse conditions',()=>{
 const {c,queen,a,b,s,path}=fixture();c.tick+=(48-(c.tick+queen.id)%48)%48;
 c.moisture[queen.p]=.95;const near=c.neighbors(queen.p).filter(q=>!c.soil[q]&&c.occ[q]<3);assert.ok(near.length>=2);
 for(const [i,w] of [a,b].entries()){assert.ok(c.move(w,near[i]));w.nurseryObservation={p:s.p,tick:c.tick,cell:s.nursery,open:2,moisture:.5,pathogen:0,residents:2,brood:0,fungus:0};w.nestLink={p:s.p,path,tick:c.tick,source:w.id}}
 assert.equal(queenJourneyStep(c,queen,[a]),false);c.moisture[queen.p]=.5;assert.equal(queenJourneyStep(c,queen,[a,b]),false);
 c.moisture[queen.p]=.95;assert.ok(queenJourneyStep(c,queen,[a,b]));assert.ok(queen.nestJourney);assert.equal(queen.p,c.queenCell)
});
test('brood journey carries a real pupa and returns to the original affiliation',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,c.queenCell));a.task='nurse';a.returning=false;a.nestStress={level:.9,tick:c.tick};a.nestLink={p:s.p,path,tick:c.tick,source:a.id};c.pathogen[a.p]=.5;
 const b=c.brood[0];b.stage='pupa';assert.ok(considerBroodJourney(c,a,[b]));assert.equal(a.carryingBrood,b.id);
 travel(c,a);assert.equal(b.p,s.nursery);assert.equal(a.carryingBrood,null);assert.equal(c.stats.secondaryBroodDelivered,1);assert.equal(homeEntrance(c,a),c.entrance)
});
