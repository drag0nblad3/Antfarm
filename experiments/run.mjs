import {scenarios,runScenario,summarize} from './scenarios.mjs';
const count=Number(process.argv[2]??4),ticks=Number(process.argv[3]??2500),selected=process.argv[4]?process.argv[4].split(','):Object.keys(scenarios);
if(!Number.isInteger(count)||count<1||count>256||!Number.isInteger(ticks)||ticks<1||ticks>250000||selected.some(s=>!scenarios[s]))throw Error('Usage: node experiments/run.mjs [seeds 1-256] [ticks 1-250000] [comma separated scenario names]');
const out={count,ticks,scenarios:{}};let failed=false;
for(const name of selected){const rows=[],failures=[];for(let i=1;i<=count;i++){try{rows.push(runScenario(name,i,ticks))}catch(e){failures.push({seed:i,error:e.message});failed=true}}out.scenarios[name]={completed:rows.length,failures,metrics:rows.length?summarize(rows):null,rows}}
console.log(JSON.stringify(out,null,2));if(failed)process.exitCode=1;
