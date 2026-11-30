import test from 'node:test';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {buildChunk,dirtyChunks} from '../src/terrain-mesh.mjs';
import {lookAt,ortho,mul,project,sphere,planeCell,occludedBySoil} from '../src/render-math.mjs';
import {antInstances,worldPosition} from '../src/render-ants.mjs';
import {SimulationHost,mergeRenderState,renderView} from '../src/simulation-host.mjs';
test('chunk dirtiness tracks changed cells and neighbors without changing simulation',()=>{const c=new Colony(42),prior=c.soil.slice();assert.equal(dirtyChunks(c,prior).size,0);const p=c.id(8,8,8);c.soil[p]=c.soil[p]?0:1;const d=dirtyChunks(c,prior);assert.ok(d.has('1,1,1'));assert.ok(d.has('0,1,1'));assert.ok(d.has('1,0,1'));assert.ok(d.has('1,1,0'));const mesh=buildChunk(c,1,1,1,7,'cutaway');assert.equal(mesh.length%27,0);assert.ok(mesh.every(Number.isFinite))});
test('camera projection and instanced ant geometry are finite',()=>{const vp=mul(ortho(10,10),lookAt([0,0,-10],[0,0,0]));const p=project(vp,[0,0,0]);assert.ok(Math.abs(p[0])<1e-6&&Math.abs(p[1])<1e-6);assert.equal(sphere().length%18,0);const c=new Colony(42),a=c.ants[0],out=[];antInstances(out,a,{pos:worldPosition(c,a.p),angle:0,moving:true},c.profile.id,10,'medium',true);assert.equal(out.length%10,0);assert.ok(out.length>=100);assert.ok(out.every(Number.isFinite))});
test('selective rendering fields cut transfer size and can be restored on demand',()=>{const h=new SimulationHost(),full=h.command({type:'init'}),partial=h.command({type:'advance',steps:1,viewFields:['soil','mound']});assert.ok(partial.transfer.reduce((s,b)=>s+b.byteLength,0)<full.transfer.reduce((s,b)=>s+b.byteLength,0)*.25);assert.ok(!Object.hasOwn(partial.result.state.colonies[0],'pathogen'));const merged=mergeRenderState(full.result.state,partial.result.state);assert.equal(renderView(merged).sim.tick,1);assert.equal(merged.colonies[0].pathogen,full.result.state.colonies[0].pathogen);assert.ok(h.command({type:'observe'}).result.state.colonies[0].pathogen)});

test('orthographic cell picking respects exposed planes',()=>{const c=new Colony(42),camera={eye:[20,10,7],right:[1,0,0],up:[0,0,1],direction:[0,-1,0],halfW:10,halfH:10};assert.equal(planeCell(c,camera,0,0,'surface',7),c.id(20,7,0));assert.equal(planeCell(c,camera,0,0,'network',7),null);const front={eye:[20,-8,-20],right:[1,0,0],up:[0,1,0],direction:[0,0,1],halfW:10,halfH:10};assert.equal(planeCell(c,front,0,0,'cutaway',7),c.id(20,7,8));assert.equal(planeCell(c,front,100,0,'cutaway',7),null)});

import {overlayInstances} from '../src/render-overlays.mjs';
test('3D chemical overlays are bounded, exact-field derived and mode clipped',()=>{const c=new Colony(42),p=c.entrance,q=c.queenCell;c.trail[p]=2;c.trail[q]=5;assert.equal(overlayInstances(c,'none','network',0).length,0);assert.equal(overlayInstances(c,'trail','surface',0).length,10);assert.equal(overlayInstances(c,'trail','network',0).length,10);assert.equal(overlayInstances(c,'trail','cutaway',0,1).length,10);assert.ok(overlayInstances(c,'trail','cutaway',0).every(Number.isFinite))});

import {terrainCorner} from '../src/terrain-mesh.mjs';
test('rounded corners are deterministic, bounded and preserve the exact cut plane',()=>{const c=new Colony(42),p=[20.5,-8.5,7.5];const a=terrainCorner(c,p,8,'cutaway');assert.deepEqual(a.pos,p);const q=[20.5,-8.5,9.5],b=terrainCorner(c,q,5,'cutaway'),d=terrainCorner(c,q,5,'cutaway');assert.deepEqual(b,d);assert.ok(b.pos.every((v,i)=>Math.abs(v-q[i])<.3));assert.ok(b.normal.every(Number.isFinite));const low=terrainCorner(c,q,5,'cutaway',false);assert.deepEqual(low.pos,q)});

test('opaque soil blocks ant picking while network mode reveals ants',()=>{const c=new Colony(42),[x,z,y]=c.xyz(c.queenCell),p=[x,-y,z],cam={direction:[0,0,1]};const q=c.id(x,z-1,y);c.soil[q]=2;assert.equal(occludedBySoil(c,cam,p,'cutaway',0),true);assert.equal(occludedBySoil(c,cam,p,'network',0),false);assert.equal(occludedBySoil(c,cam,p,'cutaway',z),false)});
