import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony,HABITAT_DEPTH} from '../src/colony.mjs';
import {World} from '../src/world.mjs';
import {surfaceChunks,landscapeProfile,SurfaceFoodIndex} from '../src/landscape.mjs';
import {buildExteriorChunk} from '../src/terrain-mesh.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {SimulationHost,renderView} from '../src/simulation-host.mjs';
import {planeCell} from '../src/render-math.mjs';
test('species-scaled surface is independently allocated and every cell round trips',()=>{
 for(const species of ['lasius','harvester','atta','rock','fire','honeypot','pheidole']){
  const c=new Colony(42,{species,depth:HABITAT_DEPTH,landscape:true}),profile=landscapeProfile(species);
  assert.equal(c.surfaceW,profile.side);assert.equal(c.surfaceD,profile.side);assert.equal(c.rangeM,profile.radiusM);
  assert.equal(c.n,c.surfaceCount+c.w*c.d*(c.h-1));assert.ok(c.n<profile.side**2*c.h);
  assert.equal(c.mound.length,c.surfaceCount);
  for(let p=0;p<c.n;p++){const xyz=c.xyz(p);assert.ok(c.valid(...xyz));assert.equal(c.id(...xyz),p)}
  const p=c.id(c.minX,c.minZ,0);assert.ok(c.isSurface(p));assert.equal(c.neighbors(p).length,2);
  assert.ok(c.neighbors(c.entrance).some(p=>!c.isSurface(p)));
  assert.ok(c.neighbors(c.id(c.minX,c.minZ,0)).every(p=>c.isSurface(p)));
 }
});
test('outer surface accepts resources and obstacles, preserves saves and advances safely',()=>{
 const c=new Colony(42,{depth:33,landscape:true});const x=c.minX+2,z=c.minZ+2,p=c.id(x,z,0);
 assert.ok(c.add('sugar',x,z,0,10));assert.ok(!c.add('rock',x,z,1,1));assert.ok(c.add('rock',x+1,z,0,1));
 const a=c.ants[1];assert.ok(c.move(a,p));a.task='forage';a.returning=true;
 for(let i=0;i<25;i++)c.step();assert.equal(c.invariant(),true);
 const saved=serializeColony(c);assert.equal(serializeColony(restoreColony(saved)),saved);
 const old=new Colony(42),legacy=JSON.parse(serializeColony(old));delete legacy.landscape;delete legacy.surfaceSide;
 assert.equal(restoreColony(JSON.stringify(legacy)).surfaceCount,64*15);
});
test('surface travel yields multiple adjacent observations without extra biological aging',()=>{
 const c=new Colony(42,{depth:33,landscape:true});const a=c.ants[1];c.move(a,c.id(c.minX+5,c.minZ+5,0));
 a.returning=true;const start=a.age,events=[];c.observeMotion=(id,from,to)=>{if(id===a.id)events.push([from,to])};
 c.worker=(worker)=>{if(worker===a){const [x,z]=c.xyz(a.p);c.move(a,c.id(x+1,z,0))}};
 c.step();assert.equal(events.length,c.surfaceTravel);assert.ok(events.every(([from,to])=>c.dist(from,to)===1));
 assert.ok(Math.abs(a.age-start-c.bioMinutes/1440)<1e-9);
});
test('shared ecosystem uses common geometry and survives checkpoint round trip',()=>{
 const w=new World(42,{depth:33,landscape:true,colonies:[{species:'lasius'},{species:'atta'}]});
 assert.ok(w.colonies.every(c=>c.surfaceW===160));w.step();assert.equal(w.invariant(),true);
 const loaded=restoreWorld(serializeWorld(w,1));assert.equal(loaded.active,1);assert.equal(loaded.world.invariant(),true);
 const host=new SimulationHost({depth:33,landscape:true}),snapshot=host.command({type:'init'}).result.state;
 const c=renderView(snapshot).sim;assert.equal(c.surfaceW,96);assert.equal(c.xyz(c.entrance)[2],0);
});
test('exterior meshes cover the surface margins and picking resolves exact outer cells',()=>{
 const c=new Colony(42,{depth:33,landscape:true}),chunks=surfaceChunks(c);let cells=0,verts=0;
 for(const ch of chunks){cells+=ch.w*ch.d;const m=buildExteriorChunk(c,ch);assert.ok(m.every(Number.isFinite));verts+=m.length/54}
 assert.equal(cells,c.surfaceCount);assert.equal(verts,c.surfaceCount-c.w*c.d);
 const x=c.minX+2,z=c.minZ+2,camera={eye:[x,10,z],right:[1,0,0],up:[0,0,1],direction:[0,-1,0],halfW:10,halfH:10};
 assert.equal(planeCell(c,camera,0,0,'surface',16),c.id(x,z,0));
});

test('chunk food queries agree with exact local sensing including negative coordinates',()=>{
 const c=new Colony(42,{depth:33,landscape:true});const x=c.minX+5,z=c.minZ+5;
 c.add('sugar',x,z,0,10);c.add('sugar',x+2,z+2,0,10);c.add('sugar',x+5,z,0,10);
 const p=c.id(x,z,0),index=new SurfaceFoodIndex(c);
 for(const radius of [0,1,4,8])assert.deepEqual(index.near(p,radius),c.food.filter(f=>c.dist(p,f.p)<=radius));
 assert.deepEqual(index.near(c.queenCell,4),[]);
});
