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
