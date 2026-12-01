import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceLayout,cellId,coordinates,adjacentCells} from '../src/landscape.mjs';
import {UndergroundRegions} from '../src/underground-regions.mjs';
const layout={w:64,d:33,h:38,...surfaceLayout(64,33,38,96)};
test('allocation keeps all legacy IDs and adds bounded exterior columns',()=>{
 const r=new UndergroundRegions(layout,{maxTiles:2});const p=cellId(layout,0,4,8);
 assert.deepEqual(r.xyz(p),coordinates(layout,p));assert.deepEqual(r.neighbors(p),adjacentCells(layout,p));
 assert.equal(r.id(-1,4,8),null);assert.ok(r.allocate(-1,4));const q=r.id(-1,4,8);
 assert.ok(q>=layout.n);assert.deepEqual(r.xyz(q),[-1,4,8]);assert.equal(r.id(0,4,8),p);
 assert.ok(r.neighbors(p).includes(q));assert.ok(r.neighbors(q).includes(p));
 assert.ok(r.allocate(-9,4));assert.equal(r.allocate(-1,16),null);
 assert.equal(r.id(-1,4,8),q);
});
test('partially overlapping tile never allocates existing core columns twice',()=>{
 const r=new UndergroundRegions(layout);const t=r.allocate(4,33);
 assert.equal(t.columns.length,56);assert.equal(r.id(4,32,1),cellId(layout,4,32,1));
 assert.equal(r.n-layout.n,56*37);
 for(let p=layout.n;p<r.n;p++)assert.equal(r.id(...r.xyz(p)),p)
});
test('ordered records recreate IDs and surface links without allocating on reads',()=>{
 const a=new UndergroundRegions(layout);a.allocate(-1,4);a.allocate(4,33);
 const b=new UndergroundRegions(layout,{records:a.records()});
 assert.equal(a.n,b.n);assert.deepEqual(a.records(),b.records());
 const p=a.id(4,33,1),surface=cellId(layout,4,33,0);
 assert.ok(b.neighbors(surface).includes(p));assert.ok(b.neighbors(p).includes(surface));
 assert.equal(b.id(-15,-15,1),null);assert.equal(b.tiles.length,2);
 assert.throws(()=>new UndergroundRegions(layout,{records:[{x:-8,z:0},{x:-8,z:0}]}),/Invalid region record/)
});
