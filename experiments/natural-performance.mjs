import {Colony} from '../src/colony.mjs';
import {serializeColony} from '../src/checkpoint.mjs';
import {SimulationHost} from '../src/simulation-host.mjs';
import {SPECIES} from '../src/species.mjs';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const bins=[0,25,50,100,200,400,600,800,950];
const percentile=(values,p)=>{const s=values.slice().sort((a,b)=>a-b);return s[Math.floor((s.length-1)*p)]??null};
export function naturalPerformance({species='lasius',seed=42,scenario='productive',days=270,cap=999,landscape=false,save=()=>{}}={}){
 if(!Number.isInteger(days)||days<1||days>730)throw Error('Invalid duration');
 const c=new Colony(seed,{species,scenario,cap,landscape,depth:landscape?33:15}),host=new SimulationHost({landscape,depth:landscape?33:15});host.sim=c;
 let peakAdults=c.ants.length,peakTotal=c.ants.length+c.brood.length,queenLost=null,elapsed=0;
 const buckets=new Map(),milestones=[],samples=[];
 for(let i=0;i<days*360;i++){
  const adults=c.ants.length,total=adults+c.brood.length,key=bins.filter(b=>b<=total).at(-1);
  const before=performance.now();c.step();const cost=performance.now()-before;elapsed+=cost;
  if(i%31===0){
   if(!buckets.has(key))buckets.set(key,{ticks:[],snapshots:[],transferBytes:[],minAdults:adults,maxAdults:adults});
   const b=buckets.get(key);b.ticks.push(cost);b.minAdults=Math.min(b.minAdults,adults);b.maxAdults=Math.max(b.maxAdults,adults);
   if(i%961===0){const t=performance.now(),v=host.snapshot(),bytes=v.transfer.reduce((s,v)=>s+v.byteLength,0);structuredClone(v.state,{transfer:v.transfer});b.snapshots.push(performance.now()-t);b.transferBytes.push(bytes)}
  }
  peakAdults=Math.max(peakAdults,c.ants.length);peakTotal=Math.max(peakTotal,c.ants.length+c.brood.length);
  if(queenLost===null&&!c.ants.some(a=>a.queen))queenLost=c.tick/360;
  for(const threshold of [100,200,400,600,800,950,999])if(c.ants.length+c.brood.length>=threshold&&!milestones.some(m=>m.threshold===threshold)){
   const m={threshold,day:c.tick/360,adults:c.ants.length,brood:c.brood.length};milestones.push(m);save('population-'+threshold,serializeColony(c));
  }
  if((i+1)%3600===0||i+1===days*360||!c.ants.length){
   const ok=c.invariant();if(ok!==true)throw Error(ok);
   samples.push({...c.metrics(),availableSugar:c.food.filter(f=>f.type==='sugar'||f.type==='aphids').reduce((s,f)=>s+f.amount,0),fungus:c.gardens.reduce((s,g)=>s+g.biomass,0),gardenSites:c.gardens.filter(g=>g.biomass>.01).length,queenEnergy:c.ants.find(a=>a.queen)?.energy??0});
   if(!c.ants.length)break;
  }
 }
 const performanceByPopulation=[...buckets.entries()].sort((a,b)=>a[0]-b[0]).map(([minPopulation,b])=>({minPopulation,minAdults:b.minAdults,maxAdults:b.maxAdults,tickSamples:b.ticks.length,p50ms:percentile(b.ticks,.5),p95ms:percentile(b.ticks,.95),p99ms:percentile(b.ticks,.99),snapshotSamples:b.snapshots.length,snapshotP95ms:percentile(b.snapshots,.95),transferBytesP95:percentile(b.transferBytes,.95)}));
 const final=samples.at(-1);if(final.queen)save('final',serializeColony(c));
 return {species,seed,scenario,landscape,depth:c.d,peakAdults,peakTotal,queenLost,final,milestones,performanceByPopulation,samples,ticksPerSecond:c.tick*1000/elapsed};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [species='lasius',scenario='productive',d='270',n='2',mode='landscape']=process.argv.slice(2),days=Number(d),seeds=Number(n);
 if(!['landscape','legacy'].includes(mode)||!Object.hasOwn(SPECIES,species)||species==='custom'||!['baseline','productive'].includes(scenario)||!Number.isInteger(seeds)||seeds<1||seeds>10)throw Error('Invalid arguments');
 mkdirSync('validation-artifacts',{recursive:true});const rows=[];
 for(let i=0;i<seeds;i++){const seed=42+i*49,prefix='validation-artifacts/'+species+'-'+scenario+'-'+seed;const r=naturalPerformance({species,scenario,days,seed,landscape:mode==='landscape',save:(name,data)=>writeFileSync(prefix+'-'+name+'.json',data)});rows.push(r);const {samples,...summary}=r;console.log(JSON.stringify(summary))}
 writeFileSync('validation-artifacts/natural-performance.json',JSON.stringify(rows,null,2));
}
