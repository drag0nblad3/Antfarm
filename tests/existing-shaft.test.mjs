import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectExistingShaft} from '../src/nest-sites.mjs';
test('shaft assessment is local and reflects actual deterioration',()=>{
 const c={isSurface:p=>p<10,soil:new Uint8Array(40),moisture:new Float32Array(40),pathogen:new Float32Array(40),occ:new Uint8Array(40),xyz:()=>[1,0,0],valid:()=>true,id:()=>11,neighbors:()=>[1,12,21]};
 c.soil[21]=2;c.pathogen[12]=.5;c.occ[12]=2;
 assert.deepEqual(inspectExistingShaft(c,1),{open:2,wet:0,pathogen:.5,occupied:2});
 c.soil[11]=1;assert.equal(inspectExistingShaft(c,1),null);
});
