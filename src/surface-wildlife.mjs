// Small independent outdoor arthropods, with their own energy, position and
// local decisions. No resource appears merely because an ant colony needs it.
import {featureAt,shelterAt} from './surface-ecology.mjs';
import {floodAt} from './surface-hydrology.mjs';
import {daylight} from './landscape-networks.mjs';
const TYPES={springtail:{energy:1,life:24,food:.18,period:3},beetle:{energy:1,life:70,food:.65,period:8},cricket:{energy:1,life:45,food:.9,period:6},ladybird:{energy:1,life:50,food:.45,period:5},spider:{energy:1,life:90,food:.7,period:6}};
const localIndex=new WeakMap();
function localWildlife(c,p){let cache=localIndex.get(c.wildlife);if(!cache||cache.tick!==c.tick||cache.length!==c.wildlife.length){const map=new Map();for(const b of c.wildlife){let bucket=map.get(b.p);if(!bucket)map.set(b.p,bucket=[]);bucket.push(b)}cache={tick:c.tick,length:c.wildlife.length,map};localIndex.set(c.wildlife,cache)}return [p,...c.neighbors(p)].flatMap(q=>cache.map.get(q)??[])}
const rand=(c,b,s=0)=>{let n=Math.imul(c.terrainSeed+31,73856093)^Math.imul(b.id+17,19349663)^Math.imul(c.tick+s+113,83492791);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967295};
export function addWildlife(c,kind,p){if(!c.landscape||!Object.hasOwn(TYPES,kind)||!c.isSurface(p)||c.soil[p]||c.wildlife.length>=160)return false;
 const id=c.wildlife.reduce((n,b)=>Math.max(n,b.id+1),0);c.wildlife.push({id,p,kind,age:0,energy:1});return true}
export function seedWildlife(c){if(!c.landscape)return;for(const f of c.features){if(c.wildlife.length>=28)break;if(f.kind==='log')addWildlife(c,'springtail',f.p);else if(f.kind==='plant'&&f.p%3===0)addWildlife(c,'cricket',f.p);if(f.kind==='log'&&f.p%2===0)addWildlife(c,'beetle',f.p);if(f.kind==='log'&&f.p%7===0)addWildlife(c,'spider',f.p)}}
function carcass(c,b){const q=TYPES[b.kind].food;let f=c.food.find(f=>f.p===b.p&&f.type==='insects'&&!f.elevated);if(!f){f={p:b.p,type:'insects',amount:0,capacity:0,aphids:0};c.food.push(f)}f.amount+=q}
export function wildlifeStep(c,dt){
 if(!c.landscape)return;
 const day=daylight(c),ants=c.world?.ants??c.ants;localIndex.delete(c.wildlife);
 for(let i=c.wildlife.length-1;i>=0;i--){const b=c.wildlife[i],t=TYPES[b.kind];b.age+=dt;b.energy-=dt*(.05+.04*floodAt(c,b.p));const habitat=featureAt(c,b.p);
  if(habitat?.kind==='log'&&['springtail','beetle'].includes(b.kind))b.energy=Math.min(1,b.energy+dt*.12*(1-habitat.decay));
  if(habitat?.kind==='plant'&&['cricket','beetle'].includes(b.kind)){const q=Math.min(habitat.health,dt*.006);habitat.health-=q;b.energy=Math.min(1,b.energy+q*14)}
  if(b.kind==='ladybird'){const aph=c.food.find(f=>f.p===b.p&&f.type==='aphids'&&!f.elevated&&f.aphids>0);if(aph){const eaten=Math.min(aph.aphids,dt*.8);aph.aphids-=eaten;aph.amount=Math.min(aph.amount,aph.aphids*1.5);b.energy=Math.min(1,b.energy+eaten*.2)}}
  if(b.kind==='spider'&&(c.tick+b.id)%6===0){const a=ants.find(a=>c.isSurface(a.p)&&!(a.climbHeight>.4)&&a.injury<1&&c.dist(a.p,b.p)<=1);if(a&&rand(c,b,88)<.12*(1-shelterAt(c,a.p))){const owner=c.world?.ownerOf(a)??c;a.injury+=.18;owner.alarm[a.p]=Math.min(10,owner.alarm[a.p]+.7);owner.stats.attacks++;owner.observeInteraction?.('injured',a);b.energy=Math.min(1,b.energy+.10)}}
  if(b.energy<=0||b.age>=t.life){carcass(c,b);c.wildlife.splice(i,1);continue}
  if((c.tick+b.id)%t.period!==0||rand(c,b)>(b.kind==='cricket'?.9-.55*day:.8))continue;
  const ns=c.neighbors(b.p).filter(p=>c.isSurface(p)&&!c.soil[p]);if(!ns.length)continue;
  const weights=ns.map(p=>{const f=featureAt(c,p);const food=b.kind==='ladybird'?c.food.some(v=>v.p===p&&v.type==='aphids'&&!v.elevated&&v.aphids>0)?3:0:b.kind==='spider'?c.occ[p]*1.4:b.kind==='cricket'?f?.kind==='plant'?2:0:shelterAt(c,p)*2;return (.3+food)/(1+3*floodAt(c,p)+(b.kind==='spider'?0:2*c.occ[p]))});
  let r=rand(c,b,17)*weights.reduce((a,v)=>a+v,0);for(let k=0;k<ns.length;k++){r-=weights[k];if(r<=0){b.p=ns[k];break}}
 }
 // Limited reproduction in healthy shelter; finite population ceiling.
 if(c.tick%360===0&&c.wildlife.length<80)for(const b of [...c.wildlife])if(b.energy>.7&&b.age>2&&shelterAt(c,b.p)>.2&&rand(c,b,33)<.12){if(addWildlife(c,b.kind,b.p))b.energy-=.22}
}
export function huntWildlife(c,a){
 if(!c.landscape||!c.isSurface(a.p)||a.climbHeight>0||a.returning||a.foodGoal!=='protein'||a.protein>.6)return false;
 const b=localWildlife(c,a.p).find(b=>b.kind!=='spider');if(!b||c.rand()>(b.kind==='springtail'?.5:b.kind==='beetle'?.12:.20)*Math.min(1.5,a.size))return false;
 const q=Math.min(1-a.protein,TYPES[b.kind].food);a.protein+=q;a.returning=true;a.memory=[...a.route,a.p];a.memoryFood='protein';a.trailStrength=.2+.55*q;c.stats.wildPreyCaught++;c.stats.harvestProtein+=q;c.wildlife.splice(c.wildlife.indexOf(b),1);localIndex.delete(c.wildlife);c.observeInteraction?.('harvest',a,{p:b.p,type:'insects'},q);return true
}
export function validWildlife(c){const seen=new Set();return Array.isArray(c.wildlife)&&c.wildlife.length<=160&&(c.landscape||!c.wildlife.length)&&c.wildlife.every(b=>b&&Object.hasOwn(TYPES,b.kind)&&Number.isSafeInteger(b.id)&&b.id>=0&&!seen.has(b.id)&&!!seen.add(b.id)&&Number.isInteger(b.p)&&c.isSurface(b.p)&&!c.soil[b.p]&&Number.isFinite(b.age)&&b.age>=0&&Number.isFinite(b.energy)&&b.energy>=0&&b.energy<=1)}
