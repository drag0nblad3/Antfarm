import test from 'node:test';
import assert from 'node:assert/strict';
import {updateNestSuccession,validSuccession} from '../src/nest-succession.mjs';
test('vacancy is persistent, does not remove cells, and ends on actual return',()=>{
 const s={nestId:0,p:1,cells:[11,12],completed:0},events=[];
 const c={landscape:true,primaryNest:s,secondaryNests:[],tick:24,bioMinutes:60,ants:[],brood:[],soil:new Uint8Array(20),occ:new Uint8Array(20),moisture:new Float32Array(20),note:m=>events.push(m)};
 updateNestSuccession(c);assert.equal(s.vacantSince,24);
 c.tick=96;updateNestSuccession(c);assert.equal(s.abandonedAt,96);assert.deepEqual(s.cells,[11,12]);assert.ok(validSuccession(c,s));
 c.ants.push({homeId:0,p:11});c.tick=120;updateNestSuccession(c);assert.equal(s.abandonedAt,undefined);assert.equal(s.reoccupations,1);assert.deepEqual(events,['nest abandoned','nest reoccupied']);
});
test('brood and travelling residents prevent abandonment',()=>{
 const s={nestId:0,p:1,cells:[11],completed:0},c={landscape:true,primaryNest:s,secondaryNests:[],tick:96,bioMinutes:60,ants:[],brood:[{p:11}]};
 updateNestSuccession(c);assert.equal(s.vacantSince,undefined);c.brood=[];c.ants=[{homeId:1,p:2,nestJourney:{from:0}}];updateNestSuccession(c);assert.equal(s.vacantSince,undefined)
});

test('wet vacant chamber settling is bounded and foreign inhabitants suppress extra collapse',()=>{
 const s={nestId:0,p:1,cells:[21],completed:0,vacantSince:0,abandonedAt:72},soil=new Uint8Array(40),moisture=new Float32Array(40),occ=new Uint8Array(40);soil[11]=2;moisture[21]=.8;
 const c={landscape:true,primaryNest:s,secondaryNests:[],tick:96,bioMinutes:60,ants:[],brood:[],soil,moisture,occ,xyz:p=>[p%10,0,Math.floor(p/10)],id:(x,z,y)=>x+10*y,settleGranule:p=>{soil[p]--;soil[p+10]++;return true}};
 const rival={ants:[{p:21}],brood:[]};c.world={colonies:[c,rival]};updateNestSuccession(c);assert.equal(soil[11],2);assert.equal(s.decayGranules,undefined);
 rival.ants=[];updateNestSuccession(c);assert.equal(soil[11],1);assert.equal(soil[21],1);assert.equal(s.decayGranules,1);assert.ok(validSuccession(c,s));
});
