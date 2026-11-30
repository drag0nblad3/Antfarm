import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {satelliteDutyStep,trackSatelliteFood,validSatellite} from '../src/satellite-duty.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true});
 const [ex,ez]=c.xyz(c.entrance),p=c.id(ex+8,ez,0),a=c.ants[1],b=c.ants[2];
 for(let x=ex+5;x<=ex+11;x++)for(let z=ez-3;z<=ez+3;z++)for(let y=1;y<=5;y++){const q=c.id(x,z,y);c.soil[q]=1;c.moisture[q]=.3}
 const path=Array.from({length:9},(_,i)=>c.id(ex+i,ez,0));
 for(const q of path){c.soil[q]=0;c.moisture[q]=.3;c.alarm[q]=0}
 c.soil[c.id(ex+8,ez,1)]=0;
 const s=registerSecondary(c,p);assert.ok(s);for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 const end=s.cells.at(-1);assert.ok(c.move(a,end));a.nestLink={p,path,tick:c.tick,source:a.id};
 a.energy=.9;a.crop=.6;a.water=.9;a.injury=0;
 const brood={id:c.nextId++,p:end,stage:'pupa',progress:.2,nutrition:.9};c.brood.push(brood);
 return {c,a,b,s,path,brood};
}
test('a route-informed worker stays only with locally encountered brood',()=>{
 const {c,a,s,brood}=fixture();assert.equal(satelliteDutyStep(c,a,[],[]),false);
 assert.ok(satelliteDutyStep(c,a,[],[brood]));assert.equal(a.satelliteDuty.phase,'resident');assert.equal(a.p,s.cells.at(-1));assert.equal(a.task,'nurse');
 assert.ok(validSatellite(c,a));const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
});
test('a hungry resident travels back along the physical shaft and learned surface path',()=>{
 const {c,a,brood}=fixture();satelliteDutyStep(c,a,[],[brood]);a.crop=.1;
 assert.ok(satelliteDutyStep(c,a,[],[brood]));assert.equal(a.satelliteDuty.phase,'home');
 for(let i=0;i<30&&a.satelliteDuty.phase==='home';i++){const old=a.p;assert.ok(satelliteDutyStep(c,a));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.satelliteDuty.phase,'resupply');assert.equal(c.isSurface(a.p),false);
 const crop=a.crop;assert.ok(satelliteDutyStep(c,a));assert.equal(a.crop,crop);
});
test('a replenished worker follows the same route to the nursery, without creating food',()=>{
 const {c,a,s,brood}=fixture();satelliteDutyStep(c,a,[],[brood]);assert.ok(c.move(a,c.entrance));
 a.satelliteDuty.phase='outbound';const crop=a.crop;
 for(let i=0;i<30&&a.satelliteDuty.phase!=='resident';i++){const old=a.p;assert.ok(satelliteDutyStep(c,a));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.p,s.cells.at(-1));assert.equal(a.crop,crop);assert.equal(c.stats.satelliteSupplyArrivals,1);
});
test('unsafe nursery causes retirement and food counters measure only real local transfers',()=>{
 const {c,a,b,s,brood}=fixture();satelliteDutyStep(c,a,[],[brood]);assert.ok(c.move(b,s.cells.at(-2)));
 const before=a.crop+b.crop;a.crop-=.1;b.crop+=.1;trackSatelliteFood(c,a,b,.1);
 assert.equal(c.stats.satelliteCropShared,.1);assert.ok(Math.abs(a.crop+b.crop-before)<1e-9);
 c.moisture[a.p]=.99;assert.ok(satelliteDutyStep(c,a,[],[brood]));assert.equal(a.satelliteDuty.phase,'home');assert.equal(a.satelliteDuty.retire,true);
});

test('satellite refuse is carried through the shaft and deposited on the surface',()=>{
 const {c,a,s,brood}=fixture();satelliteDutyStep(c,a,[],[brood]);
 a.cargo='infectedWaste';a.wasteLoad=.5;a.satelliteDuty.phase='refuse';a.satelliteDuty.cleaning=true;
 const before=c.waste.reduce((sum,v)=>sum+v,0);
 assert.ok(validSatellite(c,a));
 for(let i=0;i<30&&a.cargo;i++){const old=a.p;assert.ok(satelliteDutyStep(c,a));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.cargo,null);assert.ok(c.isSurface(a.p));assert.ok(c.dist(a.p,s.p)>=3);
 assert.equal(c.stats.satelliteWasteDumped,.5);assert.ok(Math.abs(c.waste.reduce((sum,v)=>sum+v,0)-before-.5)<1e-6);
 assert.ok(validSatellite(c,a));
});
