import {forageDiagnostics} from '../src/forage-diagnostics.mjs';
import {resourceInventory} from '../src/mature-ecology.mjs';
// Run natural founding and synthetic stress separately. No population rescue.
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {Colony} from '../src/colony.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
const [species='lasius',daysArg='90',scenario='baseline',challenge='none',seedArg='42,73',odorArg='on']=process.argv.slice(2),days=Number(daysArg);
if(!Number.isFinite(days)||days<=0||days>365)throw Error('Invalid duration');
if(!['none','pathogen','combined'].includes(challenge))throw Error('Invalid challenge');const seeds=seedArg.split(',').map(Number);if(!seeds.length||seeds.some(v=>!Number.isInteger(v)||v<0||v>4294967295))throw Error('Invalid seed');
if(!['on','off'].includes(odorArg))throw Error('Invalid odor switch');const odorCues=odorArg==='on';
const rows=[],samples=[],interventions=[];
for(const seed of seeds){
 const c=new Colony(seed,{species,scenario,depth:33,landscape:true,odorCues,cap:999});
 const ticks=Math.round(days*1440/c.bioMinutes),begin=performance.now();let peak=0,peakTick=0,queenLostDay=null,deathDiagnostics=null,peakInfection=0;
 for(let t=0;t<ticks;t++){
  const day=t*c.bioMinutes/1440;if(challenge!=='none'&&[30,120].includes(day)){const p=c.id(c.nestX,Math.floor(c.d/2),5),[x,z,y]=c.xyz(p);assert.ok(c.add('pathogen',x,z,y,12));const worker=c.ants.find(a=>!a.queen&&a.injury<1);if(worker)worker.infection=Math.max(worker.infection,.45);interventions.push({seed,day,type:'pathogen',p,worker:worker?.id??null})}if(challenge==='combined'&&day===60){c.rain=1;const [x,z]=c.xyz(c.entrance);c.add('flood',x+1,z,0,40);interventions.push({seed,day,type:'rain and runoff'})}
  c.step();if(c.ants.length>peak){peak=c.ants.length;peakTick=c.tick}
  if(queenLostDay==null&&!c.ants.some(a=>a.queen)){queenLostDay=c.tick*c.bioMinutes/1440;deathDiagnostics=forageDiagnostics(c)}if(c.tick%Math.round(10*1440/c.bioMinutes)===0||t===ticks-1){assert.equal(c.invariant(),true);const q=c.ants.find(a=>a.queen),m=c.metrics();peakInfection=Math.max(peakInfection,m.meanInfection);samples.push({seed,forage:forageDiagnostics(c),inventory:resourceInventory(c),queenNutritionSignal:q?.nutritionSignal??null,regrowth:c.stats.resourceRegrowth,odorSteps:c.stats.odorSteps,odorDetections:c.stats.odorDetections,scoutTrips:c.stats.scoutTrips,scoutSuccess:c.stats.scoutSuccess,scoutFarthestM:c.stats.scoutFarthestM,inboundCrop:c.stats.inboundCrop,deliveredCrop:c.stats.deliveredCrop,deliveredQueenCrop:c.stats.deliveredQueenCrop,deliveryRuns:c.stats.deliveryRuns,deliveryTicks:c.stats.deliveryTicks,tunnelMemorySteps:c.stats.tunnelMemorySteps,eggSuppression:c.stats.eggSuppression,queenEnergy:q?.energy??null,queenCrop:q?.crop??null,queenInfection:q?.infection??null,meanInfection:m.meanInfection,meanCrop:c.ants.reduce((n,a)=>n+a.crop,0)/Math.max(1,c.ants.length),routeRecoveries:c.stats.routeRecoveries,returnSearches:c.stats.returnSearches,nestSearches:c.stats.nestSearches,nestDetours:c.stats.nestDetours,queenFeeds:c.stats.queenFeeds,immuneRecoveries:c.stats.immuneRecoveries,wildBirths:c.stats.wildBirths,wildImmigrants:c.stats.wildImmigrants,day:c.metrics().days,workers:c.ants.length-Number(c.ants.some(a=>a.queen)),brood:c.brood.length,queen:c.ants.some(a=>a.queen),wildlife:c.wildlife.length,phoridAdults:c.wildlife.filter(b=>b.kind==='phorid').length,phoridPupaeAlive:c.wildlife.filter(b=>b.kind==='phoridPupa').length,parasitizedWorkers:c.ants.filter(a=>a.parasite).length,phoridInfections:c.stats.phoridInfections,phoridEmergences:c.stats.phoridEmergences,aphidDispersals:c.stats.aphidDispersals,aphidPopulation:c.food.reduce((n,f)=>n+(f.aphids??0),0),canopyLadybirds:c.wildlife.filter(b=>b.kind==='ladybird'&&b.elevated).length,food:c.food.reduce((n,f)=>n+f.amount,0),climbs:c.stats.climbs,crossings:c.stats.canopyCrossings,prey:c.stats.wildPreyCaught});}
 }
 const elapsedMs=performance.now()-begin,save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 rows.push({seed,species,scenario,challenge,odorCues,days,elapsedMs,ticksPerSecond:ticks*1000/elapsedMs,peakAdults:peak,queenLostDay,deathDiagnostics,peakInfection,peakDay:peakTick*c.bioMinutes/1440,final:c.metrics(),checkpointBytes:Buffer.byteLength(save),surfaceCells:c.surfaceCount,nestCells:c.n-c.surfaceCount});
}
const stress=[];
for(const adults of challenge==='none'?[100,400,993]:[]){
 const c=new Colony(17,{species,scenario:'productive',depth:33,landscape:true,odorCues,cap:999});
 for(let p=0;p<c.surfaceCount&&c.ants.length<adults;p++){if(c.soil[p]||c.occ[p]||c.protectedCell(p))continue;const a=c.spawn(p);a.task='forage';a.foodGoal=a.id%2?'protein':'sugar';}
 assert.equal(c.ants.length,adults);assert.equal(c.invariant(),true);
 for(let t=0;t<30;t++)c.step();
 const before=performance.now(),ticks=180;for(let t=0;t<ticks;t++)c.step();const ms=performance.now()-before;assert.equal(c.invariant(),true);
 stress.push({initialAdults:adults,finalAdults:c.ants.length,ticks,elapsedMs:ms,ticksPerSecond:ticks*1000/ms,meanMsPerTick:ms/ticks});
}
console.log(JSON.stringify({note:'Natural starts with 8 workers and queen reserves. Synthetic stress measures headless simulation only, not phone FPS. No minimum survival asserted.',rows,samples,stress,interventions},null,2));
