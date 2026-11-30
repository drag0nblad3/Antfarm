// Run natural founding and synthetic stress separately. No population rescue.
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
const [species='lasius',daysArg='90',scenario='baseline']=process.argv.slice(2),days=Number(daysArg);
if(!Number.isFinite(days)||days<=0||days>365)throw Error('Invalid duration');
const rows=[],samples=[];
for(const seed of [42,73]){
 const c=new Colony(seed,{species,scenario,depth:33,landscape:true,cap:999});
 const ticks=Math.round(days*1440/c.bioMinutes),begin=performance.now();let peak=0,peakTick=0,queenLostDay=null,peakInfection=0;
 for(let t=0;t<ticks;t++){
  c.step();if(c.ants.length>peak){peak=c.ants.length;peakTick=c.tick}
  if(queenLostDay==null&&!c.ants.some(a=>a.queen))queenLostDay=c.tick*c.bioMinutes/1440;if(c.tick%Math.round(10*1440/c.bioMinutes)===0||t===ticks-1){assert.equal(c.invariant(),true);const q=c.ants.find(a=>a.queen),m=c.metrics();peakInfection=Math.max(peakInfection,m.meanInfection);samples.push({seed,queenEnergy:q?.energy??null,queenCrop:q?.crop??null,queenInfection:q?.infection??null,meanInfection:m.meanInfection,meanCrop:c.ants.reduce((n,a)=>n+a.crop,0)/Math.max(1,c.ants.length),routeRecoveries:c.stats.routeRecoveries,queenFeeds:c.stats.queenFeeds,immuneRecoveries:c.stats.immuneRecoveries,wildBirths:c.stats.wildBirths,wildImmigrants:c.stats.wildImmigrants,day:c.metrics().days,workers:c.ants.length-Number(c.ants.some(a=>a.queen)),brood:c.brood.length,queen:c.ants.some(a=>a.queen),wildlife:c.wildlife.length,food:c.food.reduce((n,f)=>n+f.amount,0),climbs:c.stats.climbs,crossings:c.stats.canopyCrossings,prey:c.stats.wildPreyCaught});}
 }
 const elapsedMs=performance.now()-begin,save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 rows.push({seed,species,scenario,days,elapsedMs,ticksPerSecond:ticks*1000/elapsedMs,peakAdults:peak,queenLostDay,peakInfection,peakDay:peakTick*c.bioMinutes/1440,final:c.metrics(),checkpointBytes:Buffer.byteLength(save),surfaceCells:c.surfaceCount,nestCells:c.n-c.surfaceCount});
}
const stress=[];
for(const adults of [100,400,993]){
 const c=new Colony(17,{species,scenario:'productive',depth:33,landscape:true,cap:999});
 for(let p=0;p<c.surfaceCount&&c.ants.length<adults;p++){if(c.soil[p]||c.occ[p]||c.protectedCell(p))continue;const a=c.spawn(p);a.task='forage';a.foodGoal=a.id%2?'protein':'sugar';}
 assert.equal(c.ants.length,adults);assert.equal(c.invariant(),true);
 for(let t=0;t<30;t++)c.step();
 const before=performance.now(),ticks=180;for(let t=0;t<ticks;t++)c.step();const ms=performance.now()-before;assert.equal(c.invariant(),true);
 stress.push({initialAdults:adults,finalAdults:c.ants.length,ticks,elapsedMs:ms,ticksPerSecond:ticks*1000/ms,meanMsPerTick:ms/ticks});
}
console.log(JSON.stringify({note:'Natural starts with 8 workers and queen reserves. Synthetic stress measures headless simulation only, not phone FPS. No minimum survival asserted.',rows,samples,stress},null,2));
