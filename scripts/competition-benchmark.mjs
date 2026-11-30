import {forageDiagnostics} from '../src/forage-diagnostics.mjs';
// Shared environments are measured as ecosystems, not as two separate food maps.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {World} from '../src/world.mjs';
import {serializeWorld,restoreWorld} from '../src/checkpoint.mjs';
import {resourceInventory} from '../src/mature-ecology.mjs';
const [first='lasius',second='pheidole',daysArg='180',scenario='baseline']=process.argv.slice(2),days=Number(daysArg);
if(!Number.isFinite(days)||days<=0||days>365)throw Error('Invalid duration');
const rows=[],samples=[];
for(const seed of [42,73]){
 const w=new World(seed,{depth:33,landscape:true,scenario,colonies:[{species:first},{species:second}]});
 const ticks=Math.round(days*360),begin=performance.now(),peak=[0,0],queenLostDay=[null,null];
 for(let i=0;i<ticks;i++){
  w.step();
  for(const [j,c] of w.colonies.entries()){peak[j]=Math.max(peak[j],c.ants.length);if(queenLostDay[j]==null&&!c.ants.some(a=>a.queen))queenLostDay[j]=w.tick/360}
  if(w.tick%3600===0||i===ticks-1){
   assert.equal(w.invariant(),true);
   samples.push({seed,day:w.tick/360,inventory:resourceInventory(w.colonies[0]),wildlife:w.colonies[0].wildlife.length,colonies:w.colonies.map(c=>{const q=c.ants.find(a=>a.queen);return {...c.metrics(),forage:forageDiagnostics(c),queenEnergy:q?.energy??null,queenCrop:q?.crop??null,queenNutritionSignal:q?.nutritionSignal??null}})});
  }
 }
 const elapsedMs=performance.now()-begin,saved=serializeWorld(w);
 assert.equal(restoreWorld(saved).world.invariant(),true);
 rows.push({seed,first,second,scenario,days,peak,queenLostDay,elapsedMs,ticksPerSecond:ticks*1000/elapsedMs,final:w.metrics()});
}
console.log(JSON.stringify({note:'Shared resources and habitat, independent colonies. No forced winner or survival.',rows,samples},null,2));
