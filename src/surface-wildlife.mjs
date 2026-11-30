import {lifeStage,canReproduce,mobileStage,sizeFactor,advanceLife,validLife} from './insect-life.mjs';
import {hostCue} from './parasitoids.mjs';
import {aphidAt,ladybirdLayer,matchingGuard,validWildlifeLayer} from './canopy-insects.mjs';
import {phoridContact,isHost,developmentRate,pupalSuitability} from './parasitoids.mjs';
import {interactionProfile,rememberDanger} from './contextual-interactions.mjs';
// Small independent outdoor arthropods, with their own energy, position and
// local decisions. No resource appears merely because an ant colony needs it.
import {featureAt,shelterAt} from './surface-ecology.mjs';
import {floodAt} from './surface-hydrology.mjs';
import {daylight,seasonalGrowth} from './landscape-networks.mjs';
const TYPES={springtail:{energy:1,life:24,food:.18,period:3},beetle:{energy:1,life:70,food:.65,period:8},cricket:{energy:1,life:45,food:.9,period:6},grasshopper:{energy:1,life:65,food:1.1,period:5},ladybird:{energy:1,life:50,food:.45,period:5},spider:{energy:1,life:90,food:.7,period:6},phorid:{energy:1,life:5,food:.025,period:2},phoridPupa:{energy:1,life:70,food:.02,period:1}};
const localIndex=new WeakMap();
const pupalOwner=(c,b)=>c.world?.colonies.find(v=>v.idBase===b.hostBase)??c;
function localWildlife(c,p){let cache=localIndex.get(c.wildlife);if(!cache||cache.tick!==c.tick||cache.length!==c.wildlife.length){const map=new Map();for(const b of c.wildlife){let bucket=map.get(b.p);if(!bucket)map.set(b.p,bucket=[]);bucket.push(b)}cache={tick:c.tick,length:c.wildlife.length,map};localIndex.set(c.wildlife,cache)}return [p,...c.neighbors(p)].flatMap(q=>cache.map.get(q)??[])}
const rand=(c,b,s=0)=>{let n=Math.imul(c.terrainSeed+31,73856093)^Math.imul(b.id+17,19349663)^Math.imul(c.tick+s+113,83492791);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967295};
export function addWildlife(c,kind,p,stage='adult'){if(!c.landscape||!Object.hasOwn(TYPES,kind)||!c.isSurface(p)||c.soil[p]||c.wildlife.length>=160)return false;
 const id=c.wildlife.reduce((n,b)=>Math.max(n,b.id+1),c.tick*256);c.wildlife.push({id,p,kind,age:0,energy:1,offspringCredit:0,health:1,...(kind==='phorid'?{eggs:4}:kind==='phoridPupa'?{development:0}:stage==='egg'?{stage:'egg',progress:0,energy:.65}:{})});return true}
export function seedWildlife(c){if(!c.landscape)return;for(const f of c.features){if(c.wildlife.length>=28)break;if(f.kind==='log')addWildlife(c,'springtail',f.p);else if(f.kind==='plant'&&f.p%3===0)addWildlife(c,'cricket',f.p);if(f.kind==='plant'&&f.p%7===0)addWildlife(c,'grasshopper',f.p);if(f.kind==='log'&&f.p%2===0)addWildlife(c,'beetle',f.p);if(f.kind==='log'&&f.p%7===0)addWildlife(c,'spider',f.p)}
 if(['aphid_meadow','canopy_meadow'].includes(c.scenario))for(const f of c.food.filter(f=>f.type==='aphids')){addWildlife(c,'ladybird',f.p);if(f.p%2===0)addWildlife(c,'cricket',f.p)}
 if(c.scenario==='parasitoid_habitat'&&c.profile.id==='fire'){const [x,z]=c.xyz(c.entrance);for(const [dx,dz] of [[2,1],[-2,-1],[3,0],[-3,0],[0,3],[0,-3]]){const p=c.id(x+dx,z+dz,0);addWildlife(c,'phorid',p)}}
 if(c.scenario==='insect_meadow')for(const f of c.food.filter(f=>f.type==='insects'&&c.dist(f.p,c.entrance)<20)){addWildlife(c,'cricket',f.p);addWildlife(c,'beetle',f.p);if(f.p%3===0)addWildlife(c,'spider',f.p)}
}
export function depositCarcass(c,b,remaining=(TYPES[b.kind]?.food??0)*sizeFactor(b)){const q=remaining;if(q<=0)return;let f=c.food.find(f=>f.p===b.p&&f.type==='insects'&&!f.elevated&&f.capacity===0&&f.carrion===true);if(!f){f={p:b.p,type:'insects',amount:0,capacity:0,aphids:0,carrion:true};c.food.push(f)}f.amount+=q}
// Habitat quality is local and independent of ant demand. Moist leaf litter
// provides a small background diet even outside the handful of visible logs.
export function dietQuality(c,b,p){
 const f=featureAt(c,p),wet=c.moisture[p]??.18,shade=shelterAt(c,p),flood=floodAt(c,p);
 let quality=0;
 if(b.kind==='springtail')quality=.16+.8*wet+(f?.kind==='log'?.7*(1-f.decay):0);
 else if(b.kind==='beetle')quality=.10+.36*wet+(f?.kind==='log'?.75*(1-f.decay):f?.kind==='plant'?.35*f.health:0);
 else if(b.kind==='cricket')quality=.16+.25*wet+(f?.kind==='plant'?.8*f.health:0)+shade*.15;
 else if(b.kind==='grasshopper')quality=.03+(f?.kind==='plant'?1.20*f.health:0);
 else if(b.kind==='ladybird')quality=.08+(c.food.some(v=>v.p===p&&v.type==='aphids'&&!!v.elevated===!!b.elevated&&v.aphids>.1)?.9:0);
 else if(b.kind==='phorid')quality=.18+(f?.kind==='plant'?.3:0);
 else quality=.09+Math.min(1,c.occ[p]*.3)+shade*.18;
 return Math.max(0,Math.min(1.5,quality))/(1+flood*2);
}
function localHabitat(c,b,p){
 let q=dietQuality(c,b,p);for(const n of c.neighbors(p))if(c.isSurface(n)&&!c.soil[n])q=Math.max(q,dietQuality(c,b,n)*.72);return q;
}
function boundaryArrival(c){
 // Open landscape, not a sealed terrarium: occasional migrants enter only
 // via suitable boundary cells. Arrival probability never uses colony count.
 const day=Math.floor(c.tick*c.bioMinutes/1440),r=rand(c,{id:day+900},91);
 if(r>.42||c.wildlife.length>=100)return;
 const side=Math.floor(rand(c,{id:day+903},13)*4),offset=Math.floor(rand(c,{id:day+911},18)*(side<2?c.surfaceD:c.surfaceW));
 const x=side===0?c.minX:side===1?c.minX+c.surfaceW-1:c.minX+offset,z=side===2?c.minZ:side===3?c.minZ+c.surfaceD-1:c.minZ+offset,p=c.id(x,z,0);
 const kinds=['springtail','beetle','cricket','grasshopper','ladybird','spider'],kind=kinds[Math.floor(rand(c,{id:day+917},6)*kinds.length)];
 if(dietQuality(c,{kind},p)>.20&&addWildlife(c,kind,p))c.stats.wildImmigrants++;
}
export function wildlifeStep(c,dt){
 if(!c.landscape)return;
 const day=daylight(c),ants=c.world?.ants??c.ants,positions=new Map();for(const a of ants){if(!c.isSurface(a.p)||a.injury>=1)continue;let bucket=positions.get(a.p);if(!bucket)positions.set(a.p,bucket=[]);bucket.push(a)}const nearbyAnts=p=>[p,...c.neighbors(p)].flatMap(q=>positions.get(q)??[]);localIndex.delete(c.wildlife);
 for(let i=c.wildlife.length-1;i>=0;i--){const b=c.wildlife[i],t=TYPES[b.kind];b.age+=dt;
  if(b.kind==='phoridPupa'){
   const suitable=pupalSuitability(c,b.p);b.health=Math.max(0,(b.health??1)-dt*(.003+.14*floodAt(c,b.p)+.08*(1-suitable)));b.development=Math.min(1,(b.development??0)+dt*developmentRate(c)*suitable/24);
   if(b.health<=0||b.age>=t.life){depositCarcass(c,b);c.wildlife.splice(i,1);pupalOwner(c,b).stats.phoridPupaLosses++;c.stats.wildDeaths++;continue}
   if(b.development>=1){b.kind='phorid';b.age=0;b.energy=.85;b.eggs=4;delete b.development;pupalOwner(c,b).stats.phoridEmergences++;delete b.hostBase}continue;
  }const diet=dietQuality(c,b,b.p);
  const stage=lifeStage(b),life=advanceLife(c,b,dt,diet,floodAt(c,b.p));
  if(life==='dead'){depositCarcass(c,b);c.wildlife.splice(i,1);c.stats.wildDeaths++;continue}
  if(life==='transition'||!mobileStage(b))continue;
  if(stage==='adult')b.energy=Math.max(0,Math.min(1,b.energy+dt*(diet*.09-.033-.04*floodAt(c,b.p))));const habitat=featureAt(c,b.p);
  if(b.kind==='phorid'&&(c.tick+b.id)%4===0)phoridContact(c,b,nearbyAnts(b.p),(()=>{let n=110;return ()=>rand(c,b,n++)})());
  if(['beetle','springtail'].includes(b.kind)){const f=c.food.find(f=>f.p===b.p&&f.carrion&&f.amount>0);if(f){const q=Math.min(f.amount,dt*(b.kind==='beetle'?.3:.10));f.amount-=q;b.energy=Math.min(1,b.energy+q*.8);c.stats.wildScavenged+=q}}
  if(habitat?.kind==='log'&&['springtail','beetle'].includes(b.kind))b.energy=Math.min(1,b.energy+dt*.12*(1-habitat.decay));
  if(habitat?.kind==='plant'&&['cricket','beetle','grasshopper'].includes(b.kind)){const q=Math.min(habitat.health,dt*(b.kind==='grasshopper'?.035:.006)*sizeFactor(b));habitat.health-=q;b.energy=Math.min(1,b.energy+q*14)}
  if(b.kind==='ladybird'){
   if((c.tick+b.id)%5===0)ladybirdLayer(c,b,()=>rand(c,b,55));
   const aph=aphidAt(c,b);
   if(aph){
    const guards=nearbyAnts(b.p).filter(a=>matchingGuard(c,a,b)&&(c.world?.ownerOf(a)??c).profile.settings.aphids);
    const defense=guards.reduce((n,a)=>n+a.size*(1-a.injury),0);
    if(defense>0&&(c.tick+b.id)%6===0&&rand(c,b,46)<Math.min(.9,.2*defense)){
     const guard=guards[0],owner=c.world?.ownerOf(guard)??c;
     b.health=Math.max(0,(b.health??1)-.12*guard.size);owner.stats.aphidDefenses++;
     owner.observeInteraction?.('aphidDefense',guard,{p:b.p});const safe=c.neighbors(b.p).filter(p=>c.isSurface(p)&&!c.soil[p]).sort((p,q)=>c.occ[p]-c.occ[q]||c.dist(q,guard.p)-c.dist(p,guard.p));
     if(safe.length){b.p=safe[0];delete b.elevated}
    }else{
     const eaten=Math.min(aph.aphids,dt*.8*sizeFactor(b)/(1+defense*2));aph.aphids-=eaten;aph.amount=Math.min(aph.amount,aph.aphids*1.5);b.energy=Math.min(1,b.energy+eaten*.2);
    }
   }
  }
  if(b.kind==='spider'&&(c.tick+b.id)%6===0){
   const nearby=nearbyAnts(b.p).filter(a=>!a.queen&&c.isSurface(a.p)&&!(a.climbHeight>.4)&&a.injury<1&&c.dist(a.p,b.p)<=1);
   const a=nearby[0];
   if(a){
    const owner=c.world?.ownerOf(a)??c,allies=nearby.filter(v=>(c.world?.ownerOf(v)??c)===owner);
    const strength=allies.reduce((n,v)=>n+v.size*(1-v.injury),0),profile=interactionProfile(owner);
    const response=strength*profile.defense;
    if(response>2.6&&rand(c,b,89)<Math.min(.8,response*.12)){
     b.health=Math.max(0,(b.health??1)-.10*response);owner.stats.predatorRepulses++;owner.alarm[a.p]=Math.min(10,owner.alarm[a.p]+.6);owner.observeInteraction?.('guard',a,{p:b.p});
     const safe=c.neighbors(b.p).filter(p=>c.isSurface(p)&&!c.soil[p]).sort((p,q)=>c.occ[p]-c.occ[q]);if(safe.length)b.p=safe[0];
    }else if(rand(c,b,88)<.12*(1-shelterAt(c,a.p))){
     a.injury=Math.min(1,a.injury+.18*sizeFactor(b));owner.alarm[a.p]=Math.min(10,owner.alarm[a.p]+.7);owner.stats.attacks++;owner.stats.wildPredatorAttacks++;rememberDanger(owner,a,b.p,'retreat',.9);owner.observeInteraction?.('injured',a);b.energy=Math.min(1,b.energy+.10);
    }
   }
  }
  if(b.energy<=0||canReproduce(b)&&b.age>=t.life||(b.health??1)<=0){depositCarcass(c,b);c.wildlife.splice(i,1);c.stats.wildDeaths++;continue}
  if(b.kind!=='phorid'&&canReproduce(b)&&b.age>2&&b.energy>.55&&diet>.25)b.offspringCredit=Math.min(1.5,(b.offspringCredit??0)+dt*diet*.24*seasonalGrowth(c));
  if((c.tick+b.id)%t.period!==0||rand(c,b)>(b.kind==='cricket'?.9-.55*day:.8))continue;
  if(b.elevated)continue;
  const ns=c.neighbors(b.p).filter(p=>c.isSurface(p)&&!c.soil[p]);if(!ns.length)continue;if(b.kind!=='phorid'&&diet>.45&&b.energy>.45&&rand(c,b,43)<.68)continue;
  const weights=ns.map(p=>{const f=featureAt(c,p);const food=b.kind==='phorid'?hostCue(c,p,nearbyAnts)*4:b.kind==='ladybird'?c.food.some(v=>v.p===p&&v.type==='aphids'&&v.aphids>0)?3:0:b.kind==='spider'?c.occ[p]*1.4:['cricket','grasshopper'].includes(b.kind)?f?.kind==='plant'?2*f.health:0:shelterAt(c,p)*2;return (.15+food+4*localHabitat(c,b,p))/(1+3*floodAt(c,p)+(b.kind==='spider'?0:2*c.occ[p]))});
  let r=rand(c,b,17)*weights.reduce((a,v)=>a+v,0);for(let k=0;k<ns.length;k++){r-=weights[k];if(r<=0){b.p=ns[k];break}}
 }
 // Births depend on individual energy and accumulated reproductive credit.
 if(c.tick%Math.max(1,Math.round(1440/c.bioMinutes))===0){
  const counts=new Map();for(const b of c.wildlife)counts.set(b.p,(counts.get(b.p)??0)+1);
  for(const b of [...c.wildlife])if(c.wildlife.length<120&&canReproduce(b)&&b.kind!=='phorid'&&b.kind!=='phoridPupa'&&b.energy>.55&&(b.offspringCredit??0)>=1&&(counts.get(b.p)??0)<4&&dietQuality(c,b,b.p)>.25){
   if(addWildlife(c,b.kind,b.p,'egg')){b.energy-=.18;b.offspringCredit-=1;counts.set(b.p,(counts.get(b.p)??0)+1);c.stats.wildBirths++}
  }
  boundaryArrival(c);
 }
}
export function huntWildlife(c,a){
 if(!c.landscape||!c.isSurface(a.p)||a.climbHeight>0||a.returning||a.foodGoal!=='protein'||a.protein>.6)return false;
 const profile=interactionProfile(c),b=localWildlife(c,a.p).find(b=>b.kind!=='spider'&&b.kind!=='phorid'&&!b.elevated&&!(b.kind==='ladybird'&&profile.protect&&c.food.some(f=>f.type==='aphids'&&f.p===b.p&&f.aphids>0)));
 if(!b)return false;
 const near=[a.p,...c.neighbors(a.p)].flatMap(p=>c.buckets?.[p]??[]).filter(v=>v!==a&&!v.queen&&!v.returning&&!v.cargo&&!v.material&&v.foodGoal==='protein'&&!(v.climbHeight>0));
 const allies=profile.groupHunt?near.reduce((n,v)=>n+v.size*(1-v.injury),0):0;
 const base=b.kind==='springtail'?.5:b.kind==='beetle'?.12:.20;
 const cover=shelterAt(c,b.p),vulnerability=(1+.5*(1-(b.health??1)))/(1+.8*cover);
 c.stats.huntAttempts++;
 if(c.rand()>Math.min(.9,base*profile.hunt*Math.min(1.5,a.size)*(1+.30*allies)*vulnerability)){
  if(profile.groupHunt&&b.kind!=='springtail'&&allies<1&&c.rand()<.18){a.preySignal={p:b.p,until:c.tick+12};c.stats.huntRecruitments++;c.observeInteraction?.('huntCall',a,{p:b.p})}
  return false;
 }
 const available=TYPES[b.kind].food*sizeFactor(b),q=Math.min(1-a.protein,available);
 if(q<=0)return false;
 a.protein+=q;a.returning=true;a.memory=[...a.route,a.p];a.memoryFood='protein';a.trailStrength=.025+.72*q;c.stats.wildPreyCaught++;c.stats.harvestProtein+=q;
 if(allies>0)c.stats.groupHunts++;if(b.kind==='phoridPupa')pupalOwner(c,b).stats.phoridPupaeEaten++;delete a.preySignal;
 c.wildlife.splice(c.wildlife.indexOf(b),1);localIndex.delete(c.wildlife);depositCarcass(c,b,available-q);
 c.observeInteraction?.('harvest',a,{p:b.p,type:'insects'},q);return true
}
export function validWildlife(c){const seen=new Set();return Array.isArray(c.wildlife)&&c.wildlife.length<=160&&(c.landscape||!c.wildlife.length)&&c.wildlife.every(b=>b&&Object.hasOwn(TYPES,b.kind)&&validLife(b)&&validWildlifeLayer(c,b)&&Number.isSafeInteger(b.id)&&b.id>=0&&!seen.has(b.id)&&!!seen.add(b.id)&&Number.isInteger(b.p)&&c.isSurface(b.p)&&!c.soil[b.p]&&(b.health==null||Number.isFinite(b.health)&&b.health>=0&&b.health<=1)&&(b.hostBase==null||b.kind==='phoridPupa'&&Number.isSafeInteger(b.hostBase)&&b.hostBase>=0)&&(b.kind!=='phoridPupa'||Number.isFinite(b.development)&&b.development>=0&&b.development<=1)&&(b.eggs==null||b.kind==='phorid'&&Number.isInteger(b.eggs)&&b.eggs>=0&&b.eggs<=4)&&Number.isFinite(b.age)&&b.age>=0&&Number.isFinite(b.energy)&&b.energy>=0&&b.energy<=1&&(b.offspringCredit==null||Number.isFinite(b.offspringCredit)&&b.offspringCredit>=0&&b.offspringCredit<=1.5))}

export function preyAssist(c,a,near){
 if(!c.landscape||!interactionProfile(c).groupHunt||!c.isSurface(a.p)||a.returning||a.foodGoal!=='protein'||a.cargo||a.material||a.climbHeight>0)return false;
 const caller=near.find(b=>b.preySignal?.until>c.tick&&c.dist(a.p,b.preySignal.p)<=2&&b.foodGoal==='protein');
 if(!caller)return false;
 const p=caller.preySignal.p;
 if(!localWildlife(c,p).some(b=>b.kind!=='spider'&&b.kind!=='phorid'))return false;
 if(c.dist(a.p,p)>0&&c.rand()<.45){const old=a.p;c.walk(a,p);if(a.p!==old){const i=a.route.lastIndexOf(a.p);if(i>=0)a.route.length=i;else a.route.push(old);if(a.route.length>220)a.route.shift();c.stats.huntAssists++;return true}}
 return false;
}
export function validPreySignal(c,a){const s=a.preySignal;return s==null||Number.isInteger(s.p)&&c.isSurface(s.p)&&Number.isSafeInteger(s.until)&&s.until>=0&&s.until<=c.tick+12}
