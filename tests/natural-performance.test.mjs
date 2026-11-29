import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalPerformance} from '../experiments/natural-performance.mjs';
test('natural performance records actual population, tick costs and snapshot transfer',()=>{const r=naturalPerformance({days:1});assert.equal(r.final.tick,360);assert.ok(r.peakTotal>=15);assert.ok(r.performanceByPopulation[0].tickSamples>0);assert.ok(r.performanceByPopulation[0].snapshotSamples>0);assert.ok(r.performanceByPopulation[0].transferBytesP95>0);assert.ok(r.ticksPerSecond>0);assert.ok(r.performanceByPopulation.every(b=>b.p99ms>=b.p50ms))});
