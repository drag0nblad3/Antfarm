import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {registerSecondary} from '../src/secondary-nests.mjs';
import {recordNestLink,shareNestLink,secondaryTransportStep,secondaryExitStep,validNestTransport} from '../src/nest-transport.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
function fixture(species='rock'){
 const c=new Colony(42,{species,depth:33,landscape:true});
 const [ex,ez]=c.xyz(c.entrance),p=c.id(ex+8,ez,0),a=c.ants[1],b=c.ants[2];
 for(let x=ex+5;x<=ex+11;x++)for(let z=ez-3;z<=ez+3;z++)for(let y=1;y<=5;y++){let q=c.id(x,z,y);c.soil[q]=1;c.moisture[q]=.3}
 const path=Array.from({length:9},(_,i)=>c.id(ex+i,ez,0));
 for(const q of path){c.soil[q]=0;c.moisture[q]=.3;c.alarm[q]=0}
 c.soil[c.id(ex+8,ez,1)]=0;
 const s=registerSecondary(c,p);assert.ok(s);for(const q of s.cells)c.soil[q]=0;s.completed=c.tick;
 return {c,a,b,s,path};
}
test('routes are learned by adjacent movement, not an unobserved destination',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,c.entrance));
 for(const p of path.slice(1))assert.ok(c.move(a,p));
 assert.deepEqual(a.nestLink.path,path);assert.equal(a.nestLink.p,s.p);assert.equal(a.nestLink.source,a.id);
 assert.ok(validNestTransport(c,a));const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
});
test('copying a firsthand route preserves attribution and cannot multiply into hearsay',()=>{
 const {c,a,b,s,path}=fixture();
 a.nestLink={p:s.p,path,tick:c.tick,source:a.id};
 assert.ok(c.move(a,c.queenCell));const q=c.neighbors(a.p).find(q=>!c.soil[q]&&!c.isSurface(q)&&c.occ[q]<3);assert.ok(c.move(b,q));
 b.nestStress={level:.8,tick:c.tick};c.tick+=(24-(c.tick+b.id)%24)%24;
 assert.ok(shareNestLink(c,b,[a]));assert.equal(b.nestLink.source,a.id);
 const d=c.ants[3],near=c.neighbors(b.p).find(q=>!c.soil[q]&&!c.isSurface(q)&&c.occ[q]<3&&q!==a.p);assert.ok(c.move(d,near));d.nestStress={level:.8,tick:c.tick};c.tick+=(24-(c.tick+d.id)%24)%24;
 assert.equal(shareNestLink(c,d,[b]),false);
});
test('a carried pupa follows each physical step to the secondary chamber',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,c.entrance));
 a.nestTransfer={p:s.p,path,started:c.tick,back:false,blocked:0};
 const b={id:99999,p:a.p,stage:'pupa',progress:.2,nutrition:.9};c.brood.push(b);a.carryingBrood=b.id;
 a.energy=.9;a.water=.9;a.crop=.5;a.injury=0;
 for(let i=0;i<30&&a.nestTransfer;i++){const old=a.p;assert.ok(secondaryTransportStep(c,a,[],true));assert.ok(c.dist(old,a.p)<=1);assert.equal(b.p,a.p)}
 assert.equal(b.p,s.cells.at(-1));assert.equal(a.carryingBrood,null);assert.equal(c.stats.secondaryBroodDelivered,1);assert.ok(secondaryExitStep(c,a));
});
test('blocked destination reverses transport without moving the pupa remotely',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,path[1]));
 a.nestTransfer={p:s.p,path,started:c.tick,back:false,blocked:0};const b={id:99999,p:a.p,stage:'pupa',progress:.2,nutrition:.9};c.brood.push(b);a.carryingBrood=b.id;a.energy=.9;a.water=.9;a.crop=.5;
 c.soil[path[2]]=255;const old=a.p;assert.ok(secondaryTransportStep(c,a,[],true));assert.equal(a.p,old);assert.equal(b.p,old);assert.ok(a.nestTransfer.back);
 assert.ok(secondaryTransportStep(c,a,[],true));assert.equal(a.p,c.entrance);assert.equal(b.p,a.p);
});

test('dependent brood requires a present nurse at the secondary destination',()=>{
 const {c,a,s,path}=fixture();assert.ok(c.move(a,s.cells.at(-1)));
 const b={id:c.nextId++,p:a.p,stage:'larva',progress:.2,nutrition:.8};c.brood.push(b);a.carryingBrood=b.id;
 a.nestTransfer={p:s.p,path,started:c.tick,back:false,blocked:0};a.energy=.9;a.water=.9;a.crop=.5;a.injury=0;
 assert.ok(secondaryTransportStep(c,a,[],true));assert.equal(c.stats.secondaryBroodDelivered,0);assert.ok(a.nestTransfer.back);
});
test('a healthy resident with protein accepts a carried larva',()=>{
 const {c,a,b:nurse,s,path}=fixture();const p=s.cells.at(-1);
 assert.ok(c.move(a,p));assert.ok(c.move(nurse,s.cells.at(-2)));
 nurse.satelliteDuty={p:s.p,path,phase:'resident',since:c.tick,blocked:0,retire:false};nurse.energy=.9;nurse.protein=.4;nurse.injury=0;
 const b={id:c.nextId++,p,stage:'larva',progress:.2,nutrition:.8};c.brood.push(b);a.carryingBrood=b.id;
 a.nestTransfer={p:s.p,path,started:c.tick,back:false,blocked:0};a.energy=.9;a.water=.9;a.crop=.5;a.injury=0;
 assert.ok(secondaryTransportStep(c,a,[],true));assert.equal(a.carryingBrood,null);assert.equal(c.stats.secondaryLarvaeDelivered,1);assert.equal(b.p,p);
});

for(const viable of [false,true])test('fungus-dependent pupa delivery requires viable local fungus: '+viable,()=>{
 const {c,a,s,path}=fixture('atta'),p=s.cells.at(-1);assert.ok(c.move(a,p));
 if(viable)c.gardens.push({p,biomass:1,substrate:.5,health:.8});
 const b={id:c.nextId++,p,stage:'pupa',progress:.2,nutrition:.8};c.brood.push(b);a.carryingBrood=b.id;
 a.nestTransfer={p:s.p,path,started:c.tick,back:false,blocked:0};a.energy=.9;a.water=.9;a.crop=.5;a.injury=0;
 assert.ok(secondaryTransportStep(c,a,[],true));assert.equal(c.stats.secondaryBroodDelivered,Number(viable));
 if(viable){assert.equal(a.carryingBrood,null);assert.equal(b.p,p)}else assert.ok(a.nestTransfer.back)
});
