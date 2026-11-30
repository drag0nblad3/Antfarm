import test from 'node:test';
import assert from 'node:assert/strict';
import {MotionTracker,watchDuration} from '../src/playback-motion.mjs';
import {AnnotationTracker,eventInfo,statusInfo,EVENT_LIFETIME} from '../src/ant-annotations.mjs';
const ant={id:1,p:0,prev:0,task:'forage',energy:.8,water:.8,infection:0,injury:0};
const c={tick:0,profile:{id:'lasius'},ants:[ant],xyz:p=>[p,0,0],dist:(a,b)=>Math.abs(a-b)};
test('walking is linear, fills the normal observation interval and preserves continuity across early snapshots',()=>{
 const m=new MotionTracker();c.tick=0;ant.p=0;m.update(c,null,0);
 c.tick=1;ant.p=1;m.update(c,null,1000,{duration:watchDuration(1)});
 assert.equal(m.sample(1,1250).grid[0],.25);
 assert.equal(m.sample(1,1750).grid[0],.75);
 c.tick=2;ant.p=2;m.update(c,null,1900,{duration:watchDuration(1)});
 assert.ok(Math.abs(m.sample(1,1900).grid[0]-.9)<1e-9);
 assert.equal(m.sample(1,2900).grid[0],2);
 c.tick=3;m.update(c,null,3000);assert.equal(m.sample(1,3100).moving,false);
});
test('event priority, duplicate coalescing and expiry keep health changes readable',()=>{
 const t=new AnnotationTracker();t.receive([{kind:'harvest',actor:1,resource:'leaves'}],0);
 assert.equal(t.active(0).get(1).label,'Leaf collected');
 t.receive([{kind:'infection',actor:1}],100);
 t.receive([{kind:'groom',actor:1}],200);
 assert.equal(t.active(200).get(1).label,'Infected');
 t.receive([{kind:'infection',actor:1}],300);
 assert.equal(t.active(300).get(1).start,100);
 assert.equal(t.active(100+EVENT_LIFETIME).size,0);
 assert.equal(eventInfo('unrecognized'),null);
});
test('status dots prioritize health over ordinary activity',()=>{
 assert.equal(statusInfo({...ant,infection:.2,task:'dig'}).label,'Infected');
 assert.equal(statusInfo({...ant,injury:.2}).label,'Injured');
 assert.equal(statusInfo({...ant,carryingBrood:0}).label,'Carrying brood');
 assert.equal(statusInfo({...ant,task:'dig'}).label,'Excavating');
});
