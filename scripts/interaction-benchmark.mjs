import {daylight} from '../src/landscape-networks.mjs';
import {territoryAt} from '../src/territory.mjs';
// Fixed contact-zone interventions make overlap possible without moving workers
// or revealing resources to them. The shared world still evolves autonomously.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {World} from '../src/world.mjs';
import {serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {nestDistanceM} from '../src/landscape.mjs';
const [first='lasius',second='fire',condition='shared_food',daysArg='90']=process.argv.slice(2),days=Number(daysArg);
if(!['shared_food','scarce','predator','heat','corridor','phorid','carrion'].includes(condition)||!Number.isFinite(days)||days<1||days>365)throw Error('Invalid experiment');
const rows=[],samples=[];
function contactSite(w){
 const [a,b]=w.colonies,[ax,z]=a.xyz(a.entrance),[bx]=b.xyz(b.entrance);
 const choices=[];
 for(let x=ax+3;x<=bx-3;x++)for(let dz=-2;dz<=2;dz++){
  const p=a.id(x,z+dz,0);
  if(a.soil[p]||a.features.some(f=>f.p===p)||a.food.some(f=>f.p===p))continue;
  const u=nestDistanceM(a,p)/a.rangeM,v=nestDistanceM(b,p)/b.rangeM;
  if(u<=.94&&v<=.94)choices.push({p,score:Math.max(u,v)+.1*Math.abs(u-v)});
 }
 choices.sort((a,b)=>a.score-b.score||a.p-b.p);
 if(!choices.length)throw Error('No overlapping nominal foraging area for selected pair');
 return choices[0].p;
}
for(const seed of [42,73]){
 const w=new World(seed,{landscape:true,depth:33,scenario:'baseline',colonies:[{species:first},{species:second}]}),[a,b]=w.colonies;
 const p=contactSite(w),[x,z]=a.xyz(p),corridor=['corridor','phorid','carrion'].includes(condition),factor=condition==='scarce'?.35:1;
 if(corridor)for(const f of a.food){if(a.dist(f.p,p)>6){f.amount*=.40;f.capacity*=.40;f.aphids*=.40}}
 if(condition==='scarce')for(const f of a.food){f.amount*=factor;f.capacity*=factor;f.aphids*=factor}
 assert.ok(w.add('sugar',x,z,0,(corridor?85:40)*factor));const sugar=a.food.at(-1);sugar.capacity=sugar.amount;
 assert.ok(w.add('aphids',x,z,0,12*factor));assert.ok(w.add('insects',x,z+1,0,16*factor));
 for(const kind of ['ladybird','cricket','beetle'])assert.ok(w.add(kind,x,z,0,1));
 if(condition==='predator')for(let i=0;i<4;i++)assert.ok(w.add('spider',x,z,0,1));
 if(condition==='heat')w.setTemperature(34);
 if(condition==='carrion')assert.ok(w.add('carrion',x,z+1,0,5));
 const begin=performance.now(),ticks=Math.round(days*360),activity={day:{samples:0,workers:[0,0],visitors:[0,0],overlap:0},night:{samples:0,workers:[0,0],visitors:[0,0],overlap:0}};
 for(let i=0;i<ticks;i++){
  if(condition==='phorid'&&[0,30*360,60*360,90*360,120*360,150*360].includes(i))for(let j=0;j<5;j++)w.add('phorid',x,z,0,1);
  if(condition==='carrion'&&i>0&&i%(30*360)===0)w.add('carrion',x,z+1,0,5);
  w.step();
  if(w.tick%15===0){const rec=daylight(a)>.15?activity.day:activity.night;rec.samples++;const visits=[];for(const [j,c] of w.colonies.entries()){const surface=c.ants.filter(v=>c.isSurface(v.p));rec.workers[j]+=surface.length;visits[j]=surface.filter(v=>c.dist(v.p,p)<=4).length;rec.visitors[j]+=visits[j]}if(visits.every(n=>n>0))rec.overlap++}
  if(w.tick%3600===0||i===ticks-1){
   assert.equal(w.invariant(),true);
   const colonies=w.colonies.map(c=>{const m=c.metrics();return {species:c.profile.id,adults:m.adults,queen:m.queen,brood:m.brood,encounters:m.rivalEncounters,tolerance:m.rivalTolerance,retreats:m.rivalRetreats,attacks:m.rivalAttacks,defense:m.defenseRecruitments,aphidVisits:m.aphidVisits,aphidAttendance:m.aphidAttendance,aphidPredation:m.aphidPredation,aphidDefenses:m.aphidDefenses,aphidDispersals:m.aphidDispersals,predatorRepulses:m.predatorRepulses,wildPredatorAttacks:m.wildPredatorAttacks,hunts:m.huntAttempts,groupHunts:m.groupHunts,assists:m.huntAssists,contestedHarvests:m.contestedHarvests,territoryCells:c.territory.filter(v=>territoryAt(c,v.p)>=.035).length,scavenged:m.antScavenged,phoridDisturbances:m.phoridDisturbances,phoridInfections:m.phoridInfections,phoridDeaths:m.phoridDeaths,phoridPupae:m.phoridPupae,phoridEmergences:m.phoridEmergences,phoridLost:m.phoridLost,nestProbes:m.nestProbes,broodRaids:m.broodRaids,broodRaided:m.broodRaided,siteVisitors:c.ants.filter(a=>c.isSurface(a.p)&&c.dist(a.p,p)<=4).length}});
   samples.push({seed,day:w.tick/360,colonies,territorialOverlap:a.territory.filter(v=>territoryAt(a,v.p)>=.035&&territoryAt(b,v.p)>=.035).length,carrion:a.food.filter(f=>f.carrion).reduce((n,f)=>n+f.amount,0),aphids:a.food.filter(f=>f.type==='aphids').reduce((n,f)=>n+f.aphids,0),wildlife:Object.fromEntries(['springtail','beetle','cricket','ladybird','spider','phorid','phoridPupa'].map(k=>[k,a.wildlife.filter(b=>b.kind===k).length]))});
  }
 }
 const save=serializeWorld(w);assert.equal(restoreWorld(save).world.invariant(),true);
 rows.push({seed,condition,first,second,days,site:[x,z],distancesM:w.colonies.map(c=>nestDistanceM(c,p)),elapsedMs:performance.now()-begin,activity,final:w.metrics()});
}
console.log(JSON.stringify({note:'Fixed shared resource patch in nominal overlapping ranges, no forced contact or winner. Scarcity modifies initial resource stock and renewal; predator and heat treatments modify environment only. Corridor conditions concentrate renewable stock around a shared site; phorid and carrion treatments repeat fixed environmental pulses.',rows,samples},null,2));
