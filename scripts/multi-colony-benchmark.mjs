// Multi-colony natural growth; no forced confrontations or population subsidy.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {World} from '../src/world.mjs';
import {serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {territoryAt} from '../src/territory.mjs';
const [speciesArg='lasius,pheidole,fire,harvester',scenario='baseline',daysArg='90']=process.argv.slice(2),species=speciesArg.split(','),days=Number(daysArg);
if(!Number.isFinite(days)||days<=0||days>365)throw Error('Invalid duration');
const rows=[],samples=[];
for(const seed of [42,73]){
 const w=new World(seed,{depth:33,landscape:true,scenario,colonies:species.map(species=>({species}))}),a=w.colonies[0];
 const ticks=Math.round(days*1440/a.bioMinutes),start=performance.now(),peaks=species.map(()=>0),lost=species.map(()=>null);
 for(let i=0;i<ticks;i++){
  w.step();
  for(const [j,c] of w.colonies.entries()){peaks[j]=Math.max(peaks[j],c.ants.length);if(lost[j]==null&&!c.ants.some(a=>a.queen))lost[j]=w.tick*a.bioMinutes/1440}
  if(w.tick%3600===0||i===ticks-1){
   assert.equal(w.invariant(),true);
   const overlap=[];for(let j=0;j<w.colonies.length;j++)for(let k=j+1;k<w.colonies.length;k++){const c=w.colonies[j],d=w.colonies[k];overlap.push({pair:[j,k],cells:c.territory.filter(v=>territoryAt(c,v.p)>=.035&&territoryAt(d,v.p)>=.035).length})}
   samples.push({seed,day:w.tick*a.bioMinutes/1440,overlap,colonies:w.colonies.map(c=>c.metrics()),wildlife:a.wildlife.length,sharedFood:a.food.reduce((n,f)=>n+f.amount,0)})
  }
 }
 const elapsedMs=performance.now()-start,saved=serializeWorld(w,w.colonies.length-1);assert.equal(restoreWorld(saved).world.invariant(),true);
 rows.push({seed,species,scenario,days,peaks,queenLostDay:lost,final:w.metrics(),elapsedMs,ticksPerSecond:ticks*1000/elapsedMs,checkpointBytes:Buffer.byteLength(saved)});
}
console.log(JSON.stringify({note:'Natural starts, fixed independently seeded habitat. Shared resources are counted once; no forced winner.',rows,samples},null,2));
