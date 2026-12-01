import test from 'node:test';
import assert from 'node:assert/strict';
import {intrusionStep,validIntrusion,validForeignNestObservation} from '../src/nest-intrusion.mjs';
function fixture(){
 const other={idBase:1000000,primaryNest:{p:1,cells:[11,21],nestId:0},secondaryNests:[],granaries:[],stats:{foreignSeedsLost:0}};
 const c={landscape:true,idBase:0,tick:12,bioMinutes:1,n:30,soil:new Uint8Array(30),alarm:new Float32Array(30),moisture:new Float32Array(30).fill(.4),pathogen:new Float32Array(30),occ:new Uint8Array(30),profile:{settings:{aggression:0,seed:true}},stats:{foreignNestInspections:0,foreignNestReports:0,foreignSeedsRecovered:0,nestProbes:0,nestProbeReturns:0},isSurface:p=>p<10,xyz:p=>[p%10,0,Math.floor(p/10)],id:(x,z,y)=>x+10*y,dist:(p,q)=>Math.abs(p%10-q%10)+Math.abs(Math.floor(p/10)-Math.floor(q/10)),neighbors:p=>p===1?[11]:p===11?[1,21]:[11],rand:()=>0,weighted:ns=>ns[0],move:(a,q)=>{a.p=q;return true}};
 c.world={colonies:[c,other],rivals:()=>[]};
 const a={p:1,task:'forage',returning:false,foodGoal:'sugar',energy:.9,water:.9,crop:.5,injury:0,scout:{},nestStress:{level:.9,tick:12},route:[]};
 return {c,a,other}
}
test('quiet foreign shaft inspection requires local movement and does not depend on abandonment metadata',()=>{
 const {c,a}=fixture();assert.ok(intrusionStep(c,a));assert.equal(a.intrusion.inspection,true);
 for(let i=0;i<12&&a.intrusion;i++){const old=a.p;assert.ok(intrusionStep(c,a));assert.ok(c.dist(old,a.p)<=1);assert.ok(validIntrusion(c,a))}
 assert.equal(a.p,1);assert.equal(a.intrusion,undefined);assert.equal(a.foreignNestObservation.visited,2);assert.ok(validForeignNestObservation(c,a))
});
test('seed recovery deducts real foreign stock and retains material on physical exit',()=>{
 const {c,a,other}=fixture();other.granaries.push({p:11,amount:.7});
 for(let i=0;i<12;i++){assert.ok(intrusionStep(c,a));if(!a.intrusion)break}
 assert.equal(a.p,1);assert.equal(a.material.type,'seeds');assert.equal(a.material.amount,.4);assert.ok(Math.abs(other.granaries[0].amount-.3)<1e-10);assert.equal(c.stats.foreignSeedsRecovered,.4);assert.equal(other.stats.foreignSeedsLost,.4)
});
