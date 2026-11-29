import {Colony} from '../src/colony.mjs';
import {inheritGenome} from '../src/genetics.mjs';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
function rng(seed){let x=seed>>>0||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
export function trial(genome,seed,days,species='lasius',scenario='abundant'){const c=new Colony(seed,{species,scenario,genome});for(let i=0;i<days*360;i++){c.step();if(!c.ants.length)break}const m=c.metrics();if(c.invariant()!==true)throw Error(c.invariant());return {seed,queen:m.queen,adults:m.adults,brood:m.brood,births:m.births,days:m.days}}
export function lineageExperiment({generations=3,size=8,days=50,seed=42,species='lasius'}={}){
 if(!Number.isInteger(generations)||generations<1||generations>20||!Number.isInteger(size)||size<4||size>100||!Number.isInteger(days)||days<1||days>365)throw Error('Invalid experiment bounds');
 const random=rng(seed),rows=[];let genomes=Array.from({length:size},()=>Array.from({length:5},()=>.8+random()*.4));
 const start=performance.now();
 for(let generation=0;generation<generations;generation++){
  // Identical environmental seeds for all genomes, fixed across generations.
  const cohort=genomes.map((genome,id)=>{const trials=[seed,seed+101].map(s=>trial(genome,s,days,species));const fitness=trials.reduce((n,t)=>n+(t.queen?t.adults+Math.sqrt(t.brood):0),0)/trials.length;return {id,genome,trials,fitness}});
  const surviving=cohort.filter(c=>c.trials.some(t=>t.queen)).sort((a,b)=>b.fitness-a.fitness||a.id-b.id);
  rows.push({generation,cohort,surviving:surviving.length});
  if(surviving.length<2)break;const parents=surviving.slice(0,Math.max(2,Math.ceil(surviving.length/2)));
  genomes=Array.from({length:size},()=>{const i=Math.floor(random()*parents.length),j=(i+1+Math.floor(random()*(parents.length-1)))%parents.length;return inheritGenome(parents[i].genome,parents[j].genome,random)});
 }
 return {species,days,size,seed,mode:'externally selected isolated colonies, not in-world natural reproduction',elapsedMs:performance.now()-start,rows};
}
if(process.argv[1]?.endsWith('/lineages.mjs')){mkdirSync('validation-artifacts',{recursive:true});const result=lineageExperiment({generations:Number(process.argv[2]??3),size:Number(process.argv[3]??8),days:Number(process.argv[4]??50)});writeFileSync('validation-artifacts/lineages.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result.rows.map(r=>({generation:r.generation,surviving:r.surviving,best:Math.max(...r.cohort.map(c=>c.fitness))}))))}
