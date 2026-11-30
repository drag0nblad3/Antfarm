import {Colony} from '../src/colony.mjs';
import {SPECIES} from '../src/species.mjs';
import {serializeColony} from '../src/checkpoint.mjs';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function viabilityTrial(species,seed,days=90,scenario='baseline'){
 const c=new Colony(seed,{species,scenario}),samples=[];let queenLost=null,firstBirth=null,elapsed=0,peakAdults=c.ants.length,peakBrood=c.brood.length,first50=null,first100=null,gardenLost=null;
 for(let i=0;i<days*360;i++){
  const start=performance.now();c.step();elapsed+=performance.now()-start;
  if(!c.ants.some(a=>a.queen)&&queenLost===null)queenLost=c.tick/360;
  if(c.stats.births&&firstBirth===null)firstBirth=c.tick/360;
  peakAdults=Math.max(peakAdults,c.ants.length);peakBrood=Math.max(peakBrood,c.brood.length);if(first50===null&&c.ants.length>=51)first50=c.tick/360;if(first100===null&&c.ants.length>=101)first100=c.tick/360;if(gardenLost===null&&c.gardens.length&&c.gardens.every(g=>g.biomass<=.01))gardenLost=c.tick/360;
  if((i+1)%3600===0||i+1===days*360||!c.ants.length){
   const q=c.ants.find(a=>a.queen),m=c.metrics();const ok=c.invariant();if(ok!==true)throw Error(ok);
   samples.push({...m,queenEnergy:q?.energy??0,queenCrop:q?.crop??0,reserves:c.foundingRemaining,
     cachedSeeds:c.granaries.reduce((s,g)=>s+g.amount,0),fungus:c.gardens.reduce((s,g)=>s+g.biomass,0),
     storedCarbohydrate:c.ants.reduce((s,a)=>s+a.crop,0),storedProtein:c.ants.reduce((s,a)=>s+a.protein,0),
     starvingAdults:c.ants.filter(a=>a.energy<.2).length,ticksPerSecond:c.tick*1000/elapsed});
   if(!c.ants.length)break;
  }
 }
 const final=samples.at(-1);return {species,seed,scenario,firstBirth,queenLost,peakAdults,peakBrood,first50,first100,gardenLost,final,samples,checkpoint:final.queen&&final.adults>c.foundingWorkers+1?serializeColony(c):null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const days=Number(process.argv[2]??90),seeds=Number(process.argv[3]??2);if(!Number.isInteger(days)||days<1||days>730||!Number.isInteger(seeds)||seeds<1||seeds>20)throw Error('Invalid experiment bounds');
 mkdirSync('validation-artifacts',{recursive:true});const rows=[];const habitats=process.argv[4]==='both'?['baseline','common']:[process.argv[4]??'baseline'];if(habitats.some(s=>!['baseline','common','distant','poor_habitat','climate_stress','productive'].includes(s)))throw Error('Invalid habitat');
 const selected=process.argv[5]??'all';if(selected!=='all'&&(!Object.hasOwn(SPECIES,selected)||selected==='custom'))throw Error('Invalid species');
 for(const scenario of habitats)for(const species of Object.keys(SPECIES).filter(id=>id!=='custom'&&(selected==='all'||id===selected)))for(let i=0;i<seeds;i++){
  const r=viabilityTrial(species,42+i*49,days,scenario),{checkpoint,...row}=r;rows.push(row);
  if(checkpoint)writeFileSync('validation-artifacts/species-'+scenario+'-'+species+'-'+r.seed+'.json',checkpoint);
  const f=r.final;console.log(JSON.stringify({species,scenario,seed:r.seed,queen:f.queen,queenLost:r.queenLost,firstBirth:r.firstBirth,peakAdults:r.peakAdults,first50:r.first50,first100:r.first100,gardenLost:r.gardenLost,deathStarvation:f.deathStarvation,deathInjury:f.deathInjury,deathNatural:f.deathNatural,deathInfected:f.deathInfected,meanInfection:f.meanInfection,repletes:f.repletes,storedReplete:f.storedReplete,majorBirths:f.majorBirths,fungusGrowth:f.fungusGrowth,adults:f.adults,brood:f.brood,births:f.births,harvestSugar:f.harvestSugar,seedProcessed:f.seedProcessed,leafHarvest:f.leafHarvest,fungus:f.fungus,fungusConsumed:f.fungusConsumed,tandemStarts:f.tandemStarts,tandemSuccess:f.tandemSuccess,ticksPerSecond:f.ticksPerSecond}));
 }
 writeFileSync('validation-artifacts/species-viability.json',JSON.stringify(rows,null,2));
}
