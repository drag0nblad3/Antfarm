import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {nestHomes,homeEntrance,homeNursery,adoptHome,validAffiliation,allowedHomeDig,excavateHome} from '../src/nest-affiliation.mjs';
import {registerSecondary,validSecondary} from '../src/secondary-nests.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(species='rock'){
 const c=new Colony(42,{species,depth:33,landscape:true}),[x,z]=c.xyz(c.entrance),p=c.id(x+8,z,0),a=c.ants[1],b=c.ants[2];
 for(let xx=x+5;xx<=x+13;xx++)for(let zz=z-3;zz<=z+3;zz++)for(let y=1;y<=6;y++){const q=c.id(xx,zz,y);c.soil[q]=1;c.moisture[q]=.5;c.pathogen[q]=0;c.alarm[q]=0}
 c.soil[p]=0;c.alarm[p]=0;c.moisture[p]=.3;c.soil[c.id(x+8,z,1)]=0;
 const s=registerSecondary(c,p);assert.ok(s);for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 for(const v of [a,b]){v.energy=.9;v.crop=.5;v.water=.9;v.injury=0;v.cargo=null;v.material=null}
 return {c,a,b,s}
}
test('common home view and physically local adoption preserve identity and physiology',()=>{
 const {c,a,b,s}=fixture();assert.equal(nestHomes(c).length,2);assert.equal(homeEntrance(c,b),c.entrance);
 assert.equal(adoptHome(c,a,s.p),false);assert.ok(c.move(a,s.cells[4]));const crop=a.crop,id=a.id;
 assert.ok(adoptHome(c,a,s.p));assert.equal(a.crop,crop);assert.equal(a.id,id);assert.equal(homeEntrance(c,a),s.p);assert.equal(homeNursery(c,a),s.cells[4]);assert.ok(validAffiliation(c,a));
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save)
});
test('ordinary worker return enters the affiliated shaft, not the original nest',()=>{
 const {c,a,s}=fixture();assert.ok(c.move(a,s.cells[4]));assert.ok(adoptHome(c,a,s.p));
 assert.ok(c.move(a,s.p));a.returning=true;a.task='forage';a.route=[];
 c.worker(a,[],[]);assert.equal(a.p,s.cells[0]);assert.ok(a.delivery);assert.equal(a.satelliteDuty,undefined)
});
test('ordinary excavation and spoil unloading work at a second home',()=>{
 const {c,a,s}=fixture();assert.ok(c.move(a,s.cells[4]));assert.ok(adoptHome(c,a,s.p));
 const q=c.neighbors(a.p).find(q=>!s.cells.includes(q)&&allowedHomeDig(c,a,q));assert.notEqual(q,undefined);
 const before=c.stats.dug,soil=c.soil[q];assert.ok(excavateHome(c,a,q));assert.equal(c.soil[q],soil-1);assert.equal(c.stats.dug,before+1);assert.ok(s.cells.includes(q));assert.ok(validSecondary(c));
 const [x,z]=c.xyz(s.p),dump=c.id(x,z+4,0);c.soil[dump]=0;assert.ok(c.move(a,dump));c.worker(a,[],[]);
 assert.equal(a.cargo,null);assert.equal(c.mound[dump],1);assert.equal(c.stats.dumpedSoil,1);assert.equal(homeEntrance(c,a),s.p)
});
test('settled legacy resident migrates without a separate task loop',()=>{
 const {c,a,s}=fixture(),[x,z]=c.xyz(c.entrance);
 assert.ok(c.move(a,s.cells[4]));a.satelliteDuty={p:s.p,path:Array.from({length:9},(_,i)=>c.id(x+i,z,0)),phase:'resident',since:c.tick,blocked:0,retire:false};
 c.worker(a,[],[]);assert.equal(a.homeNest,s.p);assert.equal(a.satelliteDuty,undefined)
});
