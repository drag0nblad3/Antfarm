import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {shareNestLink,secondaryExitStep} from '../src/nest-transport.mjs';
import {satelliteDutyStep,validSatellite} from '../src/satellite-duty.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),[ex,ez]=c.xyz(c.entrance),p=c.id(ex+8,ez,0);
 for(let x=ex+5;x<=ex+11;x++)for(let z=ez-3;z<=ez+3;z++)for(let y=1;y<=5;y++){const q=c.id(x,z,y);c.soil[q]=1;c.moisture[q]=.3}
 const path=Array.from({length:9},(_,i)=>c.id(ex+i,ez,0));for(const q of path){c.soil[q]=0;c.alarm[q]=0;c.moisture[q]=.3}
 c.soil[c.id(ex+8,ez,1)]=0;const s=registerSecondary(c,p);assert.ok(s);for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 const [a,b,d,e]=c.ants.slice(1,5);for(const w of [a,b,d,e]){w.energy=.9;w.water=.9;w.crop=.6;w.injury=0;w.returning=false;w.task='nurse'}
 a.nestLink={p,path,tick:c.tick,source:a.id};return {c,s,path,a,b,d,e};
}
test('newly emerged satellite workers learn a local route and retain attribution',()=>{
 const {c,s,path,a,b}=fixture();assert.ok(c.move(a,s.cells.at(-1)));assert.ok(c.move(b,s.cells.at(-2)));
 assert.ok(shareNestLink(c,b,[a]));assert.equal(b.nestLink.source,a.id);assert.deepEqual(b.nestLink.path,path);
 const brood={id:c.nextId++,p:a.p,stage:'pupa',progress:.1,nutrition:.9};c.brood.push(brood);
 assert.ok(satelliteDutyStep(c,b,[a],[brood]));assert.equal(b.satelliteDuty.phase,'resident');
 assert.ok(validSatellite(c,b));const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save)
});
test('voluntary staffing moves physically along a learned link without granting supplies',()=>{
 const {c,s,a,b,d}=fixture();a.nestStress={level:.9,tick:c.tick};c.tick+=(48-(c.tick+a.id)%48)%48;
 // Controlled nearby healthy-worker fixture; never an automatic transport.
 assert.ok(c.move(a,c.queenCell));
 const ns=c.neighbors(a.p).filter(q=>!c.soil[q]&&c.occ[q]<3);assert.ok(ns.length>=2);assert.ok(c.move(b,ns[0]));assert.ok(c.move(d,ns[1]));
 assert.ok(satelliteDutyStep(c,a,[b,d],[]));assert.equal(a.satelliteDuty.settler,true);
 const crop=a.crop;for(let i=0;i<120&&a.satelliteDuty?.phase!=='resident';i++){const p=a.p;assert.ok(satelliteDutyStep(c,a));assert.ok(c.dist(a.p,p)<=1)}
 assert.equal(a.satelliteDuty?.phase,'resident');assert.equal(a.p,s.cells.at(-1));assert.equal(a.crop,crop);assert.equal(c.stats.satelliteSettled,1)
});
test('routine resupply does not abandon dependent brood while critical danger still permits retreat',()=>{
 const {c,s,a}=fixture();assert.ok(c.move(a,s.cells.at(-1)));const brood={id:c.nextId++,p:a.p,stage:'larva',progress:.2,nutrition:.8};c.brood.push(brood);
 assert.ok(satelliteDutyStep(c,a,[],[brood]));a.crop=.1;assert.ok(satelliteDutyStep(c,a,[],[brood]));assert.equal(a.satelliteDuty.phase,'resident');assert.equal(c.stats.satelliteCareDelays,1);
 a.water=.1;assert.ok(satelliteDutyStep(c,a,[],[brood]));assert.equal(a.satelliteDuty.phase,'home')
});
test('departing route-informed worker retains a physical return route',()=>{
 const {c,s,path,a}=fixture();assert.ok(c.move(a,s.cells[0]));assert.ok(secondaryExitStep(c,a));assert.equal(a.p,s.p);assert.deepEqual(a.route,path.slice(0,-1))
});

import {observeNursery,exchangeNurseryObservation,validNurseryObservation} from '../src/nursery-observation.mjs';
test('nursery evidence is firsthand, local, and reported only by contact at home',()=>{
 const {c,s,a,b}=fixture();assert.ok(c.move(a,s.cells.at(-1)));assert.ok(observeNursery(c,a,s,[],[]));assert.equal(observeNursery(c,a,s,[],[]),false);
 assert.equal(a.nurseryObservation.cell,a.p);assert.equal(a.nurseryObservation.residents,1);
 assert.equal(exchangeNurseryObservation(c,b,[a]),false);assert.ok(c.move(a,c.queenCell));
 const near=c.neighbors(a.p).find(p=>!c.soil[p]&&c.occ[p]<3);assert.ok(c.move(b,near));
 c.tick+=(24-(c.tick+b.id)%24)%24;assert.ok(exchangeNurseryObservation(c,b,[a]));assert.equal(b.nurseryReport.source,a.id);assert.ok(validNurseryObservation(c,b));
 assert.equal(b.nurseryReport.cell,s.cells.at(-1));const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save)
});
