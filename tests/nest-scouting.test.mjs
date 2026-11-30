import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {observeHomeStress,rememberedStress,observeNestCandidate,exchangeNestReport,chooseNestRevisit,nestScoutMetrics,validNestScout} from '../src/nest-scouting.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{depth:33,landscape:true});
 const a=c.ants[1],b=c.ants[2];a.task='forage';b.task='forage';
 return {c,a,b};
}
test('one local adverse observation does not trigger nest revisits, repeated stress accumulates and decays',()=>{
 const {c,a}=fixture();c.moisture[a.p]=1;c.pathogen[a.p]=1;
 assert.ok(observeHomeStress(c,a));assert.ok(rememberedStress(c,a)<.2);assert.equal(chooseNestRevisit(c,a),null);
 for(let i=0;i<20;i++){c.tick+=8;observeHomeStress(c,a)}
 assert.ok(rememberedStress(c,a)>.35);c.tick+=1440;assert.ok(rememberedStress(c,a)<.2);
});
test('candidate observations require a real scout location and separated visits; reports are not independent observations',()=>{
 const {c,a,b}=fixture();const [x,z]=c.xyz(c.entrance),p=c.id(x+7,z,0);
 assert.ok(c.move(a,p));a.scout={sector:0,goal:p,phase:0,started:c.tick};a.returning=false;
 assert.ok(observeNestCandidate(c,a,true));assert.equal(observeNestCandidate(c,a,true),false);
 c.tick+=16;const q=c.neighbors(p).find(v=>c.isSurface(v)&&!c.soil[v]);assert.ok(c.move(a,q));assert.ok(c.move(a,p));if(a.nestObservations.find(v=>v.p===p).visits===1)assert.ok(observeNestCandidate(c,a,true));assert.equal(a.nestObservations.find(v=>v.p===p).visits,2);
 assert.ok(c.move(a,c.entrance));assert.ok(c.move(b,c.entrance));delete a.scout;
 b.nestStress={level:.8,tick:c.tick};c.tick+=(24-(c.tick+b.id)%24)%24;
 assert.ok(exchangeNestReport(c,b,[a]));assert.equal(b.nestReport.source,a.id);assert.equal(b.nestObservations,undefined);
 assert.equal(nestScoutMetrics(c).find(v=>v.p===p).observers,1);assert.equal(chooseNestRevisit(c,b),b.nestReport.p);
 assert.ok(validNestScout(c,b));const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
});
test('malformed site records cannot pass invariant',()=>{
 const {c,a}=fixture();a.nestObservations=[{p:c.entrance,quality:2,tick:c.tick,visits:1}];assert.notEqual(c.invariant(),true);
});
