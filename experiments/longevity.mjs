import {Colony} from '../src/colony.mjs';
import {serializeColony} from '../src/checkpoint.mjs';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
const days=Number(process.argv[2]??180),seeds=Number(process.argv[3]??3);
if(!Number.isInteger(days)||days<10||days>730||!Number.isInteger(seeds)||seeds<1||seeds>20)throw Error('Usage: node experiments/longevity.mjs [days 10-730] [seeds 1-20]');
mkdirSync('validation-artifacts',{recursive:true});
const out=[];
for(let seed=1;seed<=seeds;seed++){const c=new Colony(seed),samples=[];let peak=c.ants.length,ms=0,steps=0;
 for(let i=0;i<days*360;i++){const start=performance.now();c.step();ms+=performance.now()-start;steps++;peak=Math.max(peak,c.ants.length);if(steps%3600===0||!c.ants.length||steps===days*360){const ok=c.invariant();if(ok!==true)throw Error(ok);samples.push({...c.metrics(),ticksPerSecond:steps*1000/ms});if(!c.ants.length)break}}
 const m=c.metrics();const row={seed,peak,final:m,samples,ticksPerSecond:steps*1000/ms};out.push(row);console.log(JSON.stringify({seed,peak,days:m.days,adults:m.adults,brood:m.brood,queen:m.queen,ticksPerSecond:row.ticksPerSecond}));if(m.queen&&m.adults>11)writeFileSync('validation-artifacts/colony-'+seed+'.json',serializeColony(c));
}
writeFileSync('validation-artifacts/longevity.json',JSON.stringify(out,null,2));
