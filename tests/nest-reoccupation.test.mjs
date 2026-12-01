import test from 'node:test';
import assert from 'node:assert/strict';
import {reclaimNest,vacantEntrance} from '../src/nest-reoccupation.mjs';
import {validHomeRoutes} from '../src/nest-route-memory.mjs';
function fixture(){
 const p=4,site={nestId:1,p,nursery:24,cells:[14,24,34,35,36],created:0,lastWork:0,completed:0,abandonedAt:90,vacantSince:10};
 const source={idBase:0,primaryNest:{nestId:0,p:1,cells:[11],nursery:11},secondaryNests:[site],ants:[],brood:[],granaries:[{p:24,amount:2}],gardens:[{p:34,biomass:3,substrate:2,health:.8}]};
 const a={id:1000001,p,homeId:0,homeRouteTrace:{from:0,path:[7,6,5,4]}};
 const c={idBase:1000000,primaryNest:{nestId:0,p:7,cells:[17],nursery:17},secondaryNests:[],nextNestId:4,ants:[a],brood:[],granaries:[],gardens:[],tick:120,bioMinutes:60,n:100,surfaceCount:10,soil:new Uint8Array(100),moisture:new Float32Array(100).fill(.5),pathogen:new Float32Array(100),occ:new Uint8Array(100),isSurface:p=>Number.isInteger(p)&&p>=0&&p<10,xyz:p=>[p%10,0,Math.floor(p/10)],valid:()=>true,id:(x,z,y)=>x+10*y,neighbors:p=>[p-1,p+1,p-10,p+10].filter(q=>q>=0&&q<100),dist:(a,b)=>Math.abs(a%10-b%10)+Math.abs(Math.floor(a/10)-Math.floor(b/10)),note:()=>{}};
 c.world={colonies:[source,c]};
 source.ants.push({id:1,p:11,homeId:0,homeRoutes:[{from:0,to:1,path:[1,2,3,4],source:1,tick:10}],nestLink:{p},nurseryObservation:{p},nurseryReport:{p},homeRouteTrace:{from:1}});
 return {c,a,site,source,p}
}
test('foreign claim preserves physical geometry and resources, clears invalid references and records a real route',()=>{
 const {c,a,site,source,p}=fixture(),cells=[...site.cells],seeds=source.granaries[0],garden=source.gardens[0];
 assert.ok(reclaimNest(c,a,p));assert.equal(site.nestId,4);assert.equal(site.previousOwner,0);assert.deepEqual(site.cells,cells);
 assert.equal(source.secondaryNests.length,0);assert.equal(c.secondaryNests[0],site);
 assert.equal(source.granaries.length,0);assert.equal(source.gardens.length,0);assert.equal(c.granaries[0],seeds);assert.equal(c.gardens[0],garden);
 assert.equal(source.ants[0].homeRoutes.length,0);assert.equal(source.ants[0].nestLink,undefined);assert.equal(source.ants[0].nurseryObservation,undefined);
 assert.ok(validHomeRoutes(c,a));assert.equal(a.homeRoutes[0].to,4);assert.equal(a.homeId,0);assert.equal(a.p,p);
 assert.equal(site.abandonedAt,90);assert.equal(vacantEntrance(c,p),null);
});
test('claim refuses a living resident, blocked connection, or contaminated entrance without changing ownership',()=>{
 for(const block of ['resident','soil','pathogen']){
  const {c,a,site,source,p}=fixture();if(block==='resident')source.ants.push({homeId:1,p:24});if(block==='soil')c.soil[14]=1;if(block==='pathogen')c.pathogen[14]=.8;
  assert.equal(reclaimNest(c,a,p),false);assert.equal(source.secondaryNests[0],site);assert.equal(c.secondaryNests.length,0)
 }
});
