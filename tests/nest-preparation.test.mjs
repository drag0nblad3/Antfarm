import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {localNestQuorum,nestQuorumThreshold,nestPreparationStep,nestInspectionStep,validNestPreparation} from '../src/nest-preparation.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(species='rock'){
 const c=new Colony(42,{species,depth:33,landscape:true});
 const [x,z]=c.xyz(c.entrance),p=c.id(x+7,z,0),below=c.id(x+7,z,1);
 c.soil[p]=0;c.soil[below]=1;c.moisture[p]=c.moisture[below]=.3;c.alarm[p]=0;
 const [a,b]=c.ants.slice(1,3);
 for(const v of [a,b]){
  assert.ok(c.move(v,p));v.task='forage';v.returning=false;v.energy=.9;v.water=.9;
  v.scout={sector:0,goal:p,phase:0,started:c.tick};
  v.nestStress={level:.8,tick:c.tick};
  v.nestObservations=[{p,quality:.7,tick:c.tick,visits:1}];
 }
 return {c,p,below,a,b};
}
test('one observer and copied report cannot trigger a local quorum',()=>{
 const {c,p,below,a,b}=fixture();
 b.nestReport={...a.nestObservations[0],source:a.id};delete b.nestObservations;
 assert.equal(nestQuorumThreshold(c),2);
 assert.ok(nestPreparationStep(c,a,[b]));
 assert.equal(localNestQuorum(c,a,[b,b],p),1);assert.equal(c.soil[below],1);
 c.tick+=20;assert.equal(nestPreparationStep(c,a,[b]),false);assert.equal(c.stats.nestQuorumDigs,0);
});
test('independent nearby scouts initiate physical pilot excavation and conserve soil',()=>{
 const {c,p,below,a,b}=fixture();
 assert.ok(nestPreparationStep(c,b,[a]));assert.equal(c.soil[below],1);
 assert.ok(nestPreparationStep(c,a,[b,b]));assert.equal(c.soil[below],0);assert.equal(a.cargo,'soil');
 assert.equal(c.stats.nestPilotOpenings,1);assert.equal(c.stats.dug,1);
 const save=serializeColony(c),copy=restoreColony(save);assert.equal(serializeColony(copy),save);
 assert.ok(nestPreparationStep(c,a,[b]));assert.notEqual(a.p,p);assert.equal(c.dist(a.p,p),1);
 assert.ok(nestPreparationStep(c,a,[b]));assert.equal(a.cargo,null);assert.equal(c.stats.dumpedSoil,1);assert.equal(c.mound[a.p],1);assert.equal(c.invariant(),true);
});
test('flooding blocks a previously viable site and commitment is not a permanent authorization',()=>{
 const {c,p,below,a,b}=fixture();nestPreparationStep(c,b,[a]);c.moisture[below]=1;
 assert.equal(nestPreparationStep(c,a,[b]),false);assert.equal(c.soil[below],1);
 assert.ok(validNestPreparation(c,a));a.nestCommitment.tick=c.tick+1;assert.equal(validNestPreparation(c,a),false);
});
test('species traits change provisional quorum thresholds',()=>{
 assert.equal(nestQuorumThreshold(fixture('lasius').c),3);
 assert.equal(nestQuorumThreshold(fixture('atta').c),4);
});

test('a completed deliberate inspection returns to share information without laying a food trail',()=>{
 const {c,p,a}=fixture();a.scout.nestVisit=true;a.crop=.5;a.trailStrength=.7;
 assert.ok(nestInspectionStep(c,a));assert.equal(a.p,p);assert.equal(a.returning,true);
 assert.equal(a.trailStrength,0);assert.equal(c.stats.nestInspectionReturns,1);
});
test('deliberate inspection yields to low energy and cannot teleport a scout',()=>{
 const {c,p,a}=fixture();a.scout.nestVisit=true;a.crop=.5;
 const q=c.neighbors(p).find(v=>c.isSurface(v)&&!c.soil[v]);
 assert.ok(c.move(a,q));const before=a.p;
 assert.ok(nestInspectionStep(c,a));assert.ok(c.dist(a.p,before)<=1);
 a.energy=.1;assert.equal(nestInspectionStep(c,a),false);assert.equal(a.scout.nestVisit,undefined);
});
