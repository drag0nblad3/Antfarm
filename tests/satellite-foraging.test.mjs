import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {startSatelliteForage,satelliteForageStep,satelliteHarvest,storeSatelliteSeeds,validSatelliteForage} from '../src/satellite-foraging.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(species='rock'){
 const c=new Colony(42,{species,depth:33,landscape:true});const [ex,ez]=c.xyz(c.entrance),p=c.id(ex+8,ez,0),a=c.ants[1];
 for(let x=ex+5;x<=ex+11;x++)for(let z=ez-3;z<=ez+3;z++)for(let y=1;y<=5;y++){const q=c.id(x,z,y);c.soil[q]=1;c.moisture[q]=.3}
 const path=Array.from({length:9},(_,i)=>c.id(ex+i,ez,0));
 for(const q of path){c.soil[q]=0;c.moisture[q]=.3;c.alarm[q]=0}
 c.soil[c.id(ex+8,ez,1)]=0;const s=registerSecondary(c,p);assert.ok(s);for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 assert.ok(c.move(a,s.cells.at(-1)));a.energy=.9;a.crop=.3;a.water=.9;a.injury=0;a.nestLink={p,path,tick:c.tick,source:a.id};
 const j=a.satelliteDuty={p,path,phase:'resident',since:c.tick,blocked:0,retire:false};
 return {c,a,s,j}
}
test('dependent brood prevents the last resident nurse from departing',()=>{
 const {c,a,s,j}=fixture();assert.equal(startSatelliteForage(c,a,s,j,[],[{stage:'larva',nutrition:.5}]),false);assert.equal(j.phase,'resident');
 assert.ok(startSatelliteForage(c,a,s,j,[],[{stage:'pupa'}]));assert.ok(validSatelliteForage(c,s,j.forage));
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
});
test('local harvest removes real food and returns through the secondary shaft',()=>{
 const {c,a,s,j}=fixture();assert.ok(startSatelliteForage(c,a,s,j,[],[]));
 for(let i=0;i<8&&a.p!==s.p;i++){const old=a.p;assert.ok(satelliteForageStep(c,a,s,j));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.p,s.p);const q=c.neighbors(s.p).find(q=>c.isSurface(q)&&!c.soil[q]);const f={p:q,type:'sugar',amount:1,capacity:0};c.food.push(f);
 const before=a.crop;const rng=c.rand;c.rand=()=>0;assert.ok(satelliteHarvest(c,a,f,'sugar'));c.rand=rng;
 assert.ok(Math.abs((1-f.amount)-(a.crop-before))<1e-9);j.forage.path=[s.p];j.forage.back=true;
 assert.ok(satelliteForageStep(c,a,s,j));assert.equal(a.p,s.cells[0]);assert.equal(j.phase,'deliver');
});
test('seed storage moves existing cargo into a real chamber granary',()=>{
 const {c,a,s}=fixture('harvester');a.material={type:'seeds',amount:.4};
 assert.ok(storeSatelliteSeeds(c,a,s));assert.equal(a.material,null);assert.equal(c.stats.satelliteSeedsStored,.4);
 assert.equal(c.granaries.filter(g=>s.cells.includes(g.p)).reduce((n,g)=>n+g.amount,0),.4);
});

import {collectSatelliteInoculum,depositSatelliteGarden} from '../src/satellite-garden.mjs';
test('satellite fungal inoculum is deducted from a physical donor and deposited only in a suitable chamber',()=>{
 const {c,a,s}=fixture('atta');assert.ok(c.move(a,c.queenCell));const g=c.gardens[0];assert.ok(c.move(a,g.p));g.biomass=20;g.health=.8;
 a.energy=.9;a.crop=.6;a.water=.9;a.nestStress={level:.8,tick:c.tick};
 assert.ok(collectSatelliteInoculum(c,a,s));const q=a.material.amount;assert.equal(g.biomass,20-q);
 assert.equal(depositSatelliteGarden(c,a,s),false);
 const p=s.cells.at(-1);assert.ok(c.move(a,p));c.moisture[p]=.6;c.pathogen[p]=0;c.waste[p]=0;
 assert.ok(depositSatelliteGarden(c,a,s));assert.equal(a.material,null);assert.equal(c.gardens.find(g=>g.p===p).biomass,q);
 assert.equal(c.stats.satelliteFungusDelivered,q);
});
