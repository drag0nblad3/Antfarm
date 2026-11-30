// Matched natural founding runs. Stress affects environment only: never
// assign workers, scout memories, commitments, or construction progress.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Colony} from '../src/colony.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
const [species='rock',daysArg='14',seedArg='42']=process.argv.slice(2);
const days=Number(daysArg),seed=Number(seedArg);
if(!Number.isFinite(days)||days<1||days>90||!Number.isSafeInteger(seed)||seed<0)throw Error('Invalid experiment options');
const rows=[];
for(const stress of [false,true]){
 const c=new Colony(seed,{species,depth:33,landscape:true,scenario:'baseline'}),ticks=Math.round(days*1440/c.bioMinutes),samples=[],start=performance.now();
 const [x,z,y]=c.xyz(c.queenCell),[ex,ez]=c.xyz(c.entrance);
 for(let i=0;i<ticks;i++){
  const day=c.tick*c.bioMinutes/1440;
  // Persistent but localized wet weather, then recovery. Matched control
  // receives no interventions; failure and zero relocations are valid data.
  if(stress&&day>=2&&day<6&&i%Math.max(1,Math.round(120/c.bioMinutes))===0){
   c.add('water',x,z,y,5);c.add('water',ex,ez,1,5);
  }
  c.step();
  if(c.tick%Math.max(1,Math.round(1440/c.bioMinutes))===0||i===ticks-1){
   assert.equal(c.invariant(),true);const m=c.metrics();
   samples.push({day:m.days,workers:m.adults-Number(m.queen),queen:m.queen,brood:m.brood,visits:m.nestSiteVisits,reports:m.nestSiteReports,commitments:m.nestCommitments,pilotDigs:m.nestQuorumDigs,projects:m.secondaryProjects,secondaryDigs:m.secondaryDigs,completed:m.secondaryChambers,routeLearns:m.secondaryRouteLearns,routeReports:m.secondaryRouteReports,broodDelivered:m.secondaryBroodDelivered,broodAborted:m.secondaryBroodAborted,residents:m.satelliteResidents,supplyTrips:m.satelliteSupplyTrips,supplyArrivals:m.satelliteSupplyArrivals,cropShared:m.satelliteCropShared,proteinShared:m.satelliteProteinShared,localTrips:m.satelliteForageTrips,localReturns:m.satelliteForageReturns,localHarvest:m.satelliteFoodHarvested,seedsStored:m.satelliteSeedsStored,eggsDelivered:m.secondaryEggsDelivered,larvaeDelivered:m.secondaryLarvaeDelivered,sites:m.secondarySites});
  }
 }
 const save=serializeColony(c);assert.equal(serializeColony(restoreColony(save)),save);
 rows.push({stress,elapsedMs:performance.now()-start,samples});
}
console.log(JSON.stringify({species,seed,days,rows},null,2));
