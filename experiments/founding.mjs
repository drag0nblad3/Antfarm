import {Colony} from '../src/colony.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function foundingTrial({seed=42,workers=10,aid='none',days=50,scenario='baseline',species='lasius'}={}){
 const c=new Colony(seed,{species,scenario,foundingWorkers:workers,foundingAid:aid}),samples=[];let queenLostDay=null,firstBirthDay=null,peak=c.ants.length;
 for(let i=0;i<days*360;i++){c.step();const day=c.tick/360;peak=Math.max(peak,c.ants.length);if(queenLostDay===null&&!c.ants.some(a=>a.queen))queenLostDay=day;if(firstBirthDay===null&&c.stats.births)firstBirthDay=day;if((i+1)%3600===0||i+1===days*360){if(c.invariant()!==true)throw Error(c.invariant());samples.push(c.metrics())}if(!c.ants.length)break}
 const m=c.metrics();if(c.invariant()!==true)throw Error(c.invariant());return {seed,workers,aid,scenario,species,queen:m.queen,adults:m.adults,brood:m.brood,days:m.days,peak,queenLostDay,firstBirthDay,aidUsed:m.foundingAidUsed,sugar:m.harvestSugar,protein:m.harvestProtein,births:m.births,deaths:m.deaths,samples};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const days=Number(process.argv[2]??50),seeds=Number(process.argv[3]??4);if(!Number.isInteger(days)||days<1||days>365||!Number.isInteger(seeds)||seeds<1||seeds>20)throw Error('Invalid experiment bounds');const rows=[];
 for(const workers of [6,8,10])for(const aid of ['none','reserve','cache']){const group=[];for(let i=0;i<seeds;i++){const row=foundingTrial({seed:42+i*49,workers,aid,days});rows.push(row);group.push(row)}const mean=k=>group.reduce((s,r)=>s+r[k],0)/group.length;console.log(JSON.stringify({workers,aid,seeds,queens:group.filter(r=>r.queen).length,meanAdults:mean('adults'),meanBrood:mean('brood'),meanBirths:mean('births'),meanAidUsed:mean('aidUsed')}))}
 mkdirSync('validation-artifacts',{recursive:true});writeFileSync('validation-artifacts/founding.json',JSON.stringify(rows,null,2));
}
