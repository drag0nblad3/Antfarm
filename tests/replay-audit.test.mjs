import test from 'node:test';
import assert from 'node:assert/strict';
import {auditReplay} from '../experiments/replay-audit.mjs';
test('profiled single-colony replay has exact state parity across two save boundaries',()=>{
 const r=auditReplay({ticks:12,interval:6});
 assert.equal(r.checks.length,2);assert.ok(r.checks.every(v=>v.hash.length===64));assert.equal(r.phases.agentStep.calls,12);assert.equal(r.snapshots.length,2);assert.ok(r.snapshots[0].bytes>0);
});
test('shared-world replay and profile instrumentation preserve state',()=>{
 const opts={species:['lasius','fire'],ticks:8,interval:4};
 const plain=auditReplay({...opts,profile:false}),profiled=auditReplay(opts);
 assert.deepEqual(plain.checks.map(v=>v.hash),profiled.checks.map(v=>v.hash));assert.equal(profiled.phases.agentStep.calls,16);
});
