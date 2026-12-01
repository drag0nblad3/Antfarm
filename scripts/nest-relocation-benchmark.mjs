// Matched natural founding runs. Stress affects environment only: never
// assign workers, scout memories, commitments, or construction progress.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Colony} from '../src/colony.mjs';
import {serializeColony,restoreColony} from '../src/checkpoint.mjs';
const [species='rock',daysArg='60',seedArg='42',stressArg]=process.argv.slice(2);
const days=Number(daysArg),seed=Number(seedArg),stressDay=Number(stressArg??Math.min(30,Math.floor(days/2)));
if(!Number.isFinite(days)||days<7||days>90||!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!Number.isFinite(stressDay)||stressDay<0||stressDay+4>days)throw Error('Invalid experiment options');
const stageKeys=['nestVacancies','nestAbandonments','nestReoccupations','nestDecaySettles','nestReopenDigs','nestSiteVisits','nestSiteRevisits','nestSiteReports','nestCommitments','nestQuorumDigs','secondaryProjects','secondaryChambers','secondaryRouteLearns','secondaryBroodDelivered','satelliteResidents','satelliteSettlementTrips','satelliteSettled','satelliteExtensions','satelliteCellsOpened','satelliteMaintenanceDumps','satelliteLocalRouteReports','nurseryObservations','nurseryReports','satelliteSupplyArrivals','satelliteForageReturns','satelliteGardensFounded'];
const rows=[];
for(const stress of [false,true]){
 const c=new Colony(seed,{species,depth:33,landscape:true,scenario:'baseline'}),ticks=Math.round(days*1440/c.bioMinutes),samples=[],start=performance.now();
 const [x,z,y]=c.xyz(c.queenCell),[ex,ez]=c.xyz(c.entrance),first=Object.fromEntries(stageKeys.map(k=>[k,null]));
 let firstQueenLoss=null,peakWorkers=0,peakResidents=0,peakOccupiedSites=0,waterPulses=0,peakStress=0; // peaks sampled daily, not continuous
 for(let i=0;i<ticks;i++){
  const day=c.tick*c.bioMinutes/1440;
  if(stress&&day>=stressDay&&day<stressDay+4&&i%Math.max(1,Math.round(120/c.bioMinutes))===0){
   assert.ok(c.add('water',x,z,y,5));assert.ok(c.add('water',ex,ez,1,5));waterPulses++;
  }
  c.step();
  const now=c.tick*c.bioMinutes/1440;
  for(const k of stageKeys)if(first[k]===null&&c.stats[k]>0)first[k]=now;
  if(firstQueenLoss===null&&!c.ants.some(a=>a.queen))firstQueenLoss=now;
  if(c.tick%Math.max(1,Math.round(1440/c.bioMinutes))===0||i===ticks-1){
   assert.equal(c.invariant(),true);const m=c.metrics();
   const residents=m.secondarySites.reduce((n,s)=>n+s.residents,0),occupied=m.secondarySites.filter(s=>s.residents>0||s.brood>0||s.fungus>0).length;
   const localStress=c.ants.reduce((v,a)=>Math.max(v,(a.nestStress?.level??0)*Math.exp(-(c.tick-(a.nestStress?.tick??c.tick))*c.bioMinutes/2880)),0);
   peakStress=Math.max(peakStress,localStress);peakWorkers=Math.max(peakWorkers,m.adults-Number(m.queen));peakResidents=Math.max(peakResidents,residents);peakOccupiedSites=Math.max(peakOccupiedSites,occupied);
   samples.push({day:m.days,workers:m.adults-Number(m.queen),queen:m.queen,brood:m.brood,localStress,homeMoisture:c.moisture[c.queenCell],visits:m.nestSiteVisits,revisits:m.nestSiteRevisits,reports:m.nestSiteReports,commitments:m.nestCommitments,pilotDigs:m.nestQuorumDigs,projects:m.secondaryProjects,secondaryDigs:m.secondaryDigs,completed:m.secondaryChambers,routeLearns:m.secondaryRouteLearns,routeReports:m.secondaryRouteReports,broodDelivered:m.secondaryBroodDelivered,broodAborted:m.secondaryBroodAborted,residents,everResidentAssignments:m.satelliteResidents,settlementTrips:m.satelliteSettlementTrips,settled:m.satelliteSettled,extensions:m.satelliteExtensions,expansionDigs:m.satelliteExpansionDigs,repairDigs:m.satelliteRepairDigs,maintenanceDumps:m.satelliteMaintenanceDumps,localRouteReports:m.satelliteLocalRouteReports,nurseryObservations:m.nurseryObservations,nurseryReports:m.nurseryReports,careDelays:m.satelliteCareDelays,supplyTrips:m.satelliteSupplyTrips,supplyArrivals:m.satelliteSupplyArrivals,cropShared:m.satelliteCropShared,proteinShared:m.satelliteProteinShared,localTrips:m.satelliteForageTrips,localReturns:m.satelliteForageReturns,localHarvest:m.satelliteFoodHarvested,seedsStored:m.satelliteSeedsStored,eggsDelivered:m.secondaryEggsDelivered,larvaeDelivered:m.secondaryLarvaeDelivered,fungusDelivered:m.satelliteFungusDelivered,leafDelivered:m.satelliteLeafDelivered,sites:m.secondarySites,nests:m.nests,vacancies:m.nestVacancies,abandonments:m.nestAbandonments,reoccupations:m.nestReoccupations,decaySettles:m.nestDecaySettles,reopenDigs:m.nestReopenDigs});
  }
 }
 const elapsedMs=performance.now()-start,save=serializeColony(c);
 assert.equal(serializeColony(restoreColony(save)),save);
 rows.push({stress,waterPulses,peakSampling:'daily and final',elapsedMs,ticksPerSecond:ticks*1000/elapsedMs,checkpointBytes:Buffer.byteLength(save),first,firstQueenLoss,peakWorkers,peakResidents,peakOccupiedSites,peakStress,samples});
}
console.log(JSON.stringify({species,seed,days,stressDay,stressDuration:4,rows},null,2));
