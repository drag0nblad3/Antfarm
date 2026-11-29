import {Colony} from '../src/colony.mjs';
import {SPECIES} from '../src/species.mjs';
import {serializeColony} from '../src/checkpoint.mjs';
import {nestTopology} from './nest-topology.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function architecturalTrial({seed=42,days=100,exposure=true,hygiene=true,challengeDay=30,species='lasius'}={}){
 if(!Number.isInteger(days)||days<1||days>365||!Number.isInteger(challengeDay)||challengeDay<0||challengeDay>=days)throw Error('Invalid horizon');
 const traits=SPECIES[species].traits.filter(t=>hygiene||t!=='hygiene');
 const c=new Colony(seed,{species:'custom',traits,scenario:'productive'}),samples=[];
 let challengeApplied=false,queenLost=null;
 for(let i=0;i<days*360;i++){
  if(i===challengeDay*360&&exposure){challengeApplied=c.add('pathogen',...c.xyz(c.queenCell),20)}
  c.step();if(queenLost===null&&!c.ants.some(a=>a.queen))queenLost=c.tick/360;
  if(i===0||(i+1)%1800===0||i+1===days*360||!c.ants.length){
   const ok=c.invariant();if(ok!==true)throw Error(ok);
   samples.push({...c.metrics(),...nestTopology(c),queenInfection:c.ants.find(a=>a.queen)?.infection??null});
   if(!c.ants.length)break;
  }
 }
 return {species,seed,exposure,hygiene,challengeDay,challengeApplied,queenLost,final:samples.at(-1),samples,checkpoint:serializeColony(c)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const species=process.argv[2]??'lasius',days=Number(process.argv[3]??100),seeds=Number(process.argv[4]??4);
 if(!['lasius','atta','harvester'].includes(species)||!Number.isInteger(seeds)||seeds<1||seeds>12)throw Error('Invalid inputs');
 mkdirSync('validation-artifacts',{recursive:true});const rows=[];
 for(let i=0;i<seeds;i++)for(const hygiene of [true,false])for(const exposure of [true,false]){
  const seed=42+i*49,r=architecturalTrial({species,seed,days,exposure,hygiene,challengeDay:Math.min(30,days-1)});
  const {checkpoint,samples,...summary}=r;rows.push({...summary,samples});console.log(JSON.stringify(summary));
  writeFileSync('validation-artifacts/immunity-'+species+'-'+seed+'-'+hygiene+'-'+exposure+'.json',checkpoint);
 }
 writeFileSync('validation-artifacts/architectural-immunity.json',JSON.stringify(rows,null,2));
}
