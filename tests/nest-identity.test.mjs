import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {homeRecord,foundingEntrance,validHome,restoreHome,entranceOwner} from '../src/nest-identity.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
test('legacy saves infer original anchors while current saves explicitly retain them',()=>{
 const c=new Colony(42,{landscape:true,depth:33});
 const original=serializeColony(c),v=JSON.parse(original);assert.deepEqual(v.home,homeRecord(c));delete v.home;
 assert.equal(serializeColony(restoreColony(JSON.stringify(v))),original);
 assert.equal(foundingEntrance(c),c.entrance);
 assert.equal(entranceOwner(c,c.entrance).colony,c);
});
test('home metadata is independent of stable identity and cannot designate an exterior cell',()=>{
 const c=new Colony(42,{landscape:true,depth:33}),id=c.idBase,founding=foundingEntrance(c),[x,z]=c.xyz(founding);
 const p=c.id(x+1,z,0);c.soil[p]=0;
 restoreHome(c,{entrance:p,nursery:c.queenCell});
 assert.equal(c.idBase,id);assert.equal(foundingEntrance(c),founding);assert.equal(c.entrance,p);
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 assert.equal(validHome(c,{entrance:c.id(c.minX,c.minZ,0),nursery:c.queenCell}),false);
 const bad=JSON.parse(save);bad.home.entrance=-1;assert.throws(()=>restoreColony(JSON.stringify(bad)),/Invalid primary home/);
});
test('shared checkpoints reject conflicting active entrances and divergent current metadata',()=>{
 const w=new World(42,{depth:33,landscape:true}),[a,b]=w.colonies,save=serializeWorld(w);
 assert.equal(serializeWorld(restoreWorld(save).world),save);
 const bad=JSON.parse(save);bad.records[1].home.entrance=a.entrance;
 assert.throws(()=>restoreWorld(JSON.stringify(bad)),/overlapping or invalid homes|nest registry/);
 const climate=JSON.parse(save);climate.records[1].temperature+=1;
 assert.throws(()=>restoreWorld(JSON.stringify(climate)),/Inconsistent shared world metadata/);
 for(let i=0;i<12;i++)w.step();const continued=restoreWorld(serializeWorld(w)).world;
 for(let i=0;i<12;i++){w.step();continued.step()}
 assert.equal(serializeWorld(w),serializeWorld(continued))
});
