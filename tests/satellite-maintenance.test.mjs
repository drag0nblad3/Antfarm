import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary,secondaryReady,secondaryNurseryCell,secondaryBroodCapacity,validSecondary} from '../src/secondary-nests.mjs';
import {startSatelliteMaintenance,satelliteMaintenanceStep,validSatelliteMaintenance} from '../src/satellite-maintenance.mjs';
import {validSatellite} from '../src/satellite-duty.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(){
 const c=new Colony(42,{species:'rock',depth:33,landscape:true}),[x,z]=c.xyz(c.entrance),p=c.id(x+8,z,0),a=c.ants[1],b=c.ants[2];
 for(let xx=x+5;xx<=x+12;xx++)for(let zz=z-3;zz<=z+3;zz++)for(let y=1;y<=6;y++){const q=c.id(xx,zz,y);c.soil[q]=1;c.moisture[q]=.55;c.pathogen[q]=0;c.alarm[q]=0}
 const path=Array.from({length:9},(_,i)=>c.id(x+i,z,0));for(const q of path)c.soil[q]=0;
 c.soil[c.id(x+8,z,1)]=0;const s=registerSecondary(c,p);assert.ok(s);
 for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 assert.ok(c.move(a,secondaryNurseryCell(s)));assert.ok(c.move(b,s.cells[3]));
 for(const w of [a,b]){w.energy=.9;w.water=.9;w.crop=.8;w.injury=0;w.task='nurse';w.returning=false;w.satelliteDuty={p,path,phase:'resident',since:c.tick,blocked:0,retire:false}}
 c.tick+=(24-(c.tick+a.id)%24)%24;
 // A real local population of four brood supplies the expansion cue.
 const brood=Array.from({length:4},()=>({id:c.nextId++,p:a.p,stage:'pupa',progress:.2,nutrition:.9}));c.brood.push(...brood);
 return {c,a,b,s,brood}
}
test('local need adds one cell and transports each granule to a surface dump',()=>{
 const {c,a,b,s,brood}=fixture(),anchor=secondaryNurseryCell(s),j=a.satelliteDuty;
 const before=c.stats.dumpedSoil;assert.ok(startSatelliteMaintenance(c,a,s,j,[b],brood));
 assert.equal(s.cells.length,6);assert.equal(secondaryNurseryCell(s),anchor);assert.equal(c.stats.satelliteExtensions,1);assert.equal(c.stats.dug,1);assert.equal(a.cargo,'soil');
 assert.ok(secondaryReady(c,s));assert.equal(secondaryBroodCapacity(c,s),6);assert.ok(validSatellite(c,a));assert.ok(validSecondary(c));
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 for(let i=0;i<50&&j.phase==='maintenance';i++){const old=a.p;assert.ok(satelliteMaintenanceStep(c,a,s,j));assert.ok(c.dist(old,a.p)<=1)}
 assert.equal(a.cargo,null);assert.equal(c.stats.dumpedSoil,before+1);assert.equal(c.stats.satelliteMaintenanceDumps,1);assert.equal(j.phase,'deliver');assert.equal(a.p,anchor);assert.ok(validSatellite(c,a));
});
test('no local need means no extension; dependent brood needs another caregiver',()=>{
 const {c,a,s,brood}=fixture(),j=a.satelliteDuty;
 assert.equal(startSatelliteMaintenance(c,a,s,j,[],[]),false);assert.equal(s.cells.length,5);
 brood[0].stage='larva';assert.equal(startSatelliteMaintenance(c,a,s,j,[],brood),false);assert.equal(s.cells.length,5)
});
test('a damaged reserved cell is repaired before opening new space',()=>{
 const {c,a,b,s,brood}=fixture(),anchor=a.p,q=c.neighbors(anchor).find(q=>!s.cells.includes(q)&&!c.isSurface(q)&&c.soil[q]!==255);
 assert.notEqual(q,undefined);s.cells.push(q);c.soil[q]=1;c.moisture[q]=.5;
 assert.equal(secondaryBroodCapacity(c,s),4);assert.ok(secondaryReady(c,s));
 assert.ok(startSatelliteMaintenance(c,a,s,a.satelliteDuty,[b],[]));assert.equal(s.cells.length,6);assert.equal(c.stats.satelliteRepairDigs,1);assert.equal(c.soil[q],0);assert.equal(secondaryBroodCapacity(c,s),6);assert.ok(validSatelliteMaintenance(c,s,a.satelliteDuty,a))
});
test('blocked shaft and disconnected or excessive reserved cells are rejected safely',()=>{
 const {c,a,b,s,brood}=fixture();c.soil[s.cells[0]]=1;
 assert.equal(startSatelliteMaintenance(c,a,s,a.satelliteDuty,[b],brood),false);assert.equal(a.cargo,null);
 const old=s.cells.slice();s.cells.push(c.queenCell);assert.equal(validSecondary(c),false);s.cells=old;assert.ok(validSecondary(c))
});

test('isolated excavated extensions do not count as usable brood capacity',()=>{
 const {c,a,s}=fixture(),q=c.neighbors(a.p).find(q=>!s.cells.includes(q)&&!c.isSurface(q)&&c.soil[q]!==255);
 assert.notEqual(q,undefined);s.cells.push(q);c.soil[q]=0;c.moisture[q]=.5;
 assert.equal(secondaryBroodCapacity(c,s),6);
 c.soil[q]=1;assert.equal(secondaryBroodCapacity(c,s),4);
 c.soil[s.cells[0]]=1;assert.equal(secondaryBroodCapacity(c,s),0)
});
