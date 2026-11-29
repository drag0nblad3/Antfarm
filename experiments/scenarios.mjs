import {Colony} from '../src/colony.mjs';
import {performance} from 'node:perf_hooks';
export const scenarios={
 baseline:()=>{},
 food_shift:(c,t)=>{if(t===0){c.add('removeFood',13,4,0);c.add('sugar',9,7,0,50);c.add('sugar',55,7,0,50)}if(t===1200){c.add('removeFood',9,7,0);c.add('removeFood',55,7,0);c.add('sugar',48,13,0,100)}},
 rain:(c,t)=>{if(t===600)c.add('rain',0,0,0,20);if(t===900)c.add('water',...c.xyz(c.queenCell),20)},
 pathogen:(c,t)=>{if(t===600)c.add('pathogen',...c.xyz(c.queenCell),20)},
 predator:(c,t)=>{if(t===600){c.add('predator',32,7,0);c.add('predator',39,11,0)}},
 settling:(c,t)=>{if(t===600)c.add('settle',30,7,6,20)}
};
export function runScenario(name,seed,ticks=2500){const action=scenarios[name];if(!action)throw Error('Unknown scenario');const c=new Colony(seed),start=performance.now();for(let i=0;i<ticks;i++){action(c,i);c.step();if(i%120===0){const ok=c.invariant();if(ok!==true)throw Error(name+' seed '+seed+' tick '+i+': '+ok)}}const ok=c.invariant();if(ok!==true)throw Error(ok);const m=c.metrics();let trail=0,open=0;for(let i=0;i<c.n;i++){trail+=c.trail[i];if(!c.isSurface(i)&&c.soil[i]===0)open++}return {scenario:name,seed,...m,queen:Number(m.queen),trail,open,ms:Math.round(performance.now()-start)}}
export function summarize(rows){const metrics=['adults','brood','births','deaths','broodLosses','harvestSugar','harvestProtein','proteinDelivered','shared','dug','settled','broodMoves','infectiousContacts','grooming','attacks','trail','open','ms'];return Object.fromEntries(metrics.map(k=>{const x=rows.map(r=>r[k]||0).sort((a,b)=>a-b),n=x.length;return [k,{mean:x.reduce((a,b)=>a+b,0)/n,min:x[0],median:(x[Math.floor((n-1)/2)]+x[Math.floor(n/2)])/2,max:x.at(-1)}]}))}
