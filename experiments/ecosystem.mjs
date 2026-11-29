import {World} from '../src/world.mjs';
import {Colony} from '../src/colony.mjs';
import {serializeWorld,serializeColony} from '../src/checkpoint.mjs';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function runEcosystem({seed=42,scenario='baseline',species=['lasius','harvester'],days=60,cap=500,checkpoint=false}={}){
 if(!Number.isInteger(days)||days<1||days>730)throw Error('Invalid day count');
 const w=new World(seed,{scenario,cap,colonies:species.map(species=>({species}))}),samples=[];
 const peaks=w.colonies.map(c=>c.ants.length);
 let ms=0,windowMs=0,windowTicks=0;
 for(let i=0;i<days*360;i++){const start=performance.now();w.step();const elapsed=performance.now()-start;ms+=elapsed;windowMs+=elapsed;windowTicks++;for(let j=0;j<2;j++)peaks[j]=Math.max(peaks[j],w.colonies[j].ants.length);if((i+1)%3600===0||i+1===days*360){const ok=w.invariant();if(ok!==true)throw Error(ok);const row={...w.metrics(),ticksPerSecond:windowTicks*1000/windowMs,days:(i+1)/360};samples.push(row);windowMs=0;windowTicks=0}if(!w.ants.length)break}
 return {seed,scenario,species,peaks,samples,final:w.metrics(),ticksPerSecond:w.tick*1000/ms,checkpoint:checkpoint?serializeWorld(w):undefined};
}
export function stressPopulation(target,shared=true,seed=42,ticks=400){
 const w=shared?new World(seed,{cap:999,colonies:[{species:'lasius'},{species:'harvester'}]}):null,colonies=w?.colonies??[new Colony(seed,{cap:999})];
 const expected=colonies.map((c,i)=>Math.floor(target/colonies.length)+(i<target%colonies.length?1:0));
 for(const [i,c] of colonies.entries()){
  if(expected[i]+c.brood.length>c.cap)throw Error('Stress population exceeds cap');
  // Synthetic crowded adults and brood, not natural colony growth.
  const cells=[];for(let p=c.w*c.d;p<c.n;p++)if(!c.soil[p]&&Math.abs(c.xyz(p)[0]-c.nestX)<=11)cells.push(p);
  cells.sort((a,b)=>c.dist(a,c.queenCell)-c.dist(b,c.queenCell)||a-b);
  for(const p of cells){while(c.occ[p]<3&&c.ants.length<expected[i])c.spawn(p);if(c.ants.length===expected[i])break}
  if(c.ants.length!==expected[i])throw Error('Insufficient synthetic nest capacity');
  for(let n=c.brood.length;n<Math.min(Math.floor(expected[i]*.35),c.cap-expected[i]);n++){const p=cells[n%Math.min(cells.length,40)];c.brood.push({id:c.nextId++,p,stage:'larva',progress:.3,nutrition:.6})}
 }
 const sim=w??colonies[0],initial=colonies.reduce((s,c)=>s+c.brood.length,0),before=sim.invariant();if(before!==true)throw Error(before);
 for(let i=0;i<60;i++)sim.step();
 const ms=[];for(let i=0;i<ticks;i++){const start=performance.now();sim.step();ms.push(performance.now()-start)}
 const ok=sim.invariant();if(ok!==true)throw Error(ok);ms.sort((a,b)=>a-b);const total=ms.reduce((s,v)=>s+v,0);
 return {shared,seed,targetAdults:target,initialBrood:initial,finalAdults:colonies.reduce((s,c)=>s+c.ants.length,0),ticks,ticksPerSecond:ticks*1000/total,p50ms:ms[Math.floor(ms.length*.5)],p95ms:ms[Math.floor(ms.length*.95)],p99ms:ms[Math.floor(ms.length*.99)]};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 mkdirSync('validation-artifacts',{recursive:true});
 const days=Number(process.argv[2]??50),rows=[];
 for(const scenario of ['abundant','scarcity'])for(const seed of [42,91]){
  const row=runEcosystem({seed,scenario,days,checkpoint:true});const {checkpoint,...summary}=row;rows.push(summary);
  console.log(JSON.stringify({scenario,seed,peaks:row.peaks,final:row.final.colonies.map(({species,adults,brood,queen,rivalEncounters,rivalAttacks,seedStored,seedProcessed})=>({species,adults,brood,queen,rivalEncounters,rivalAttacks,seedStored,seedProcessed})),ticksPerSecond:row.ticksPerSecond,lastWindowTicksPerSecond:row.samples.at(-1)?.ticksPerSecond}));
  if(row.final.colonies.some(c=>c.queen&&c.adults>c.foundingWorkers+1))writeFileSync('validation-artifacts/ecosystem-'+scenario+'-'+seed+'.json',checkpoint);
 }
 writeFileSync('validation-artifacts/ecosystem-trials.json',JSON.stringify(rows,null,2));
 const perf=[];for(const target of [280,500,900,1400,1800]){const row=stressPopulation(target,true);perf.push(row);console.log(JSON.stringify(row))}
 for(const target of [280,500,900]){const row=stressPopulation(target,false);perf.push(row);console.log(JSON.stringify(row))}
 writeFileSync('validation-artifacts/ecosystem-performance.json',JSON.stringify(perf,null,2));
}
