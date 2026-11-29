import test from 'node:test';
import assert from 'node:assert/strict';
import {nestTopology} from '../experiments/nest-topology.mjs';
import {architecturalTrial} from '../experiments/architectural-immunity.mjs';
import {Colony} from '../src/colony.mjs';
test('graph topology distinguishes loop and bridge',()=>{const edges=[[1],[0,2,3],[1,3],[1,2]],c={entrance:0,queenCell:2,soil:[0,0,0,0],pathogen:[0,0,.5,0],brood:[{p:2}],neighbors:p=>edges[p],isSurface:p=>p===0};const m=nestTopology(c);assert.equal(m.reachableCells,3);assert.equal(m.cycles,1);assert.equal(m.bridges,1);assert.equal(m.articulationCells,1);assert.equal(m.queenDepth,2);assert.equal(m.broodPathogen,.5)});
test('real nest topology is observational',()=>{const c=new Colony(42),before=c.rng,m=nestTopology(c);assert.equal(c.rng,before);assert.ok(m.reachableCells>0);assert.ok(m.queenDepth>0);assert.ok(m.cycles>=0)});
test('challenge only applied to exposed cohort',()=>{const a=architecturalTrial({days:1,challengeDay:0}),b=architecturalTrial({days:1,challengeDay:0,exposure:false});assert.equal(a.challengeApplied,true);assert.equal(b.challengeApplied,false);assert.ok(a.final.meanNestPathogen>b.final.meanNestPathogen);assert.equal(a.final.tick,360)});
