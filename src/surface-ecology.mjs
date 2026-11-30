import {canEnterLayer} from './layer-occupancy.mjs';
// Authoritative outdoor microhabitats. State is shared by rival colonies;
// generation is independent of agent RNG and of renderer quality.
import {support,canopyPath,surfaceAdjacent,seasonalGrowth} from './landscape-networks.mjs';
import {addRunoff,floodAt} from './surface-hydrology.mjs';
import {groundElevation} from './surface-relief.mjs';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const hash=(p,seed)=>{let n=Math.imul(p+137,73856093)^Math.imul(seed+719,19349663);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967295};
const indexes=new WeakMap();
export function featureAt(c,p){const list=c.features;if(!list)return null;let cached=indexes.get(list);if(!cached||cached.length!==list.length){cached={length:list.length,map:new Map(list.map(f=>[f.p,f]))};indexes.set(list,cached)}return cached.map.get(p)??null}
export function addFeature(c,kind,p,amount=20,anchor=null){
 if(!c.landscape||!Number.isInteger(p)||!c.isSurface(p)||c.soil[p]||c.protectedCell(p)||featureAt(c,p)||!['plant','branch','log','pool'].includes(kind)||!Number.isFinite(amount)||amount<=0)return false;
 const adjacent=kind==='branch'?surfaceAdjacent(c,p).map(q=>featureAt(c,q)).filter(support):[];
 const neighbor=kind==='branch'?(anchor==null?adjacent.sort((a,b)=>Number(b.kind==='plant')-Number(a.kind==='plant')||Math.abs(a.size-(.8+amount/30))-Math.abs(b.size-(.8+amount/30))||a.p-b.p)[0]:adjacent.find(f=>f.p===anchor)):null;if(kind==='branch'&&!neighbor)return false;
 const size=kind==='branch'?neighbor.size:clamp(.8+amount/30,.9,3.2);
 const f={p,kind,size,health:1,water:kind==='pool'?clamp(amount/20,0,4):0,decay:0};
 if(neighbor)f.anchor=neighbor.p;c.features.push(f);indexes.delete(c.features);return true;
}
export function removeFeature(c,p){
 const f=featureAt(c,p);if(!f||c.occ[p])return false;if(support(f)&&(c.world?.colonies??[c]).some(col=>col.ants.some(a=>a.climbHeight>0&&canopyPath(c,a.p,q=>featureAt(c,q),q=>q===p,c.surfaceCount))))return false;
 c.features.splice(c.features.indexOf(f),1);for(const g of c.features)if(g.anchor===p)delete g.anchor;indexes.delete(c.features);
 // Food remains where it was; removing a plant drops remaining food to ground.
 for(const food of c.food)if(food.p===p)delete food.elevated;
 for(const b of c.wildlife??[])if(b.p===p)delete b.elevated;
 return true;
}
export function seedFeatures(c){
 if(!c.landscape)return;
 // A subset of existing remote plant resources gains height, without changing
 // starting quantities or access to the founding colony's nearest supplies.
 if(['baseline','common','distant','poor_habitat','climate_stress','productive','insect_meadow','aphid_meadow','canopy_meadow','parasitoid_habitat'].includes(c.scenario)){
  for(const f of c.food){if(c.scenario==='aphid_meadow'&&f.type==='aphids')continue;if(!['sugar','leaves','aphids'].includes(f.type)||c.dist(f.p,c.entrance)<13||hash(f.p,c.terrainSeed)>.65)continue;
   if(!featureAt(c,f.p))addFeature(c,'plant',f.p,20+30*hash(f.p,c.terrainSeed+7));
   if(featureAt(c,f.p)?.kind==='plant')f.elevated=true;
  }
  if(c.scenario==='canopy_meadow')for(const f of c.food){if(f.type!=='aphids'||c.protectedCell(f.p))continue;if(!featureAt(c,f.p))addFeature(c,'plant',f.p,35);if(support(featureAt(c,f.p)))f.elevated=true}
  for(const f of [...c.features])if(f.kind==='plant'&&hash(f.p,c.terrainSeed+66)<.5){const q=surfaceAdjacent(c,f.p).find(q=>c.isSurface(q)&&!featureAt(c,q)&&!c.food.some(v=>v.p===q)&&!c.protectedCell(q));if(q!=null&&addFeature(c,'branch',q,20,f.p)&&hash(q,c.terrainSeed+37)<.7){const source=c.food.find(v=>v.p===f.p&&v.elevated);if(source){source.p=q;source.elevated=true}}}
  for(let z=c.minZ+4;z<c.minZ+c.surfaceD-4;z+=12)for(let x=c.minX+4;x<c.minX+c.surfaceW-4;x+=12){
   const p=c.id(x,z,0),r=hash(p,c.terrainSeed+31);
   if(c.dist(p,c.entrance)<9||c.food.some(f=>f.p===p)||r>.32)continue;
   const kind=r<.11?'log':r<.19?'pool':'plant';
   addFeature(c,kind,p,kind==='pool'?2:20+15*hash(p,c.terrainSeed+43));
  }
 }
}
export function shelterAt(c,p){if(!c.landscape||!c.isSurface(p))return 0;const f=featureAt(c,p);return f?.kind==='log'?.65*(1-f.decay):f?.kind==='plant'?.25*f.health:0}
export function poolAt(c,p){const f=featureAt(c,p);return f?.kind==='pool'?f:null}
export function habitatWeight(c,p,a){
 if(!c.landscape||!c.isSurface(p))return 1;
 const shelter=shelterAt(c,p),pool=poolAt(c,p);
 return (1+shelter*(c.rain*1.5+Math.max(0,c.temperature-28)*.06))/(1+(pool?.water??0)*.9+floodAt(c,p)*4);
}
export function drinkPool(c,a){if(!c.landscape||!c.isSurface(a.p)||(a.climbHeight??0)>0||a.water>.82)return false;
 let f=poolAt(c,a.p);if(!f||f.water<=.001)f=c.neighbors(a.p).filter(p=>c.isSurface(p)).map(p=>poolAt(c,p)).find(v=>v&&v.water>.001);
 if(!f)return false;const q=Math.min(f.water,1-a.water,.12);if(q<=.015)return false;f.water-=q;a.water+=q;c.stats.waterDrunk+=q;c.stats.poolDrinks++;c.observeInteraction?.('drink',a,{p:f.p},q);return true;
}
export function foodAccessible(c,a,f){if(!f.elevated)return !(a.climbHeight>0);const plant=featureAt(c,f.p);return support(plant)&&a.p===f.p&&(a.climbHeight??0)>=plant.size-.001}
export function climbStep(c,a){
 if(!c.landscape||!c.isSurface(a.p))return false;
 const h=a.climbHeight??0,at=p=>featureAt(c,p),plant=at(a.p);
 if(!support(plant))return false;
 const localFood=p=>c.nearbyFood(p,0).some(f=>f.elevated&&f.amount>.04&&c.foodMatches(a,f));
 const seeking=!a.returning&&!a.cargo&&!a.material&&!a.tandemRole&&a.water>.18&&a.energy>.12&&c.alarm[a.p]<.8;
 const path=seeking?canopyPath(c,a.p,at,localFood,4):null;
 if(h<=0&&(!path||plant.kind!=='plant'))return false;
 if(path&&h>=plant.size-.001){
  if(path.length===1)return false;
  if(c.move(a,path[1],true)){c.stats.canopyCrossings++;return true}if((a.stall??0)>8)a.returning=true;return true;
 }
 // After collecting or abandoning food, use a nearby stem to descend.
 if(!path&&plant.kind==='branch'&&h>=plant.size-.001){const exit=canopyPath(c,a.p,at,p=>at(p)?.kind==='plant',Math.min(32,c.surfaceCount));if(exit?.length>1){if(c.move(a,exit[1],true))c.stats.canopyCrossings++;return true}}
 const next=path?Math.min(plant.size,h+.65):Math.max(0,h-.65);
 if(h===0&&next>0&&!canEnterLayer(c,a.p,true)||h>0&&next===0&&!canEnterLayer(c,a.p,false))return true;
 if(next!==h){a.climbHeight=next;if(h===0&&next>0){c.stats.climbs++;c.observeInteraction?.('climb',a)}if(h>0&&next===0)c.observeInteraction?.('descend',a)}
 return true;
}
export function ecologyStep(c,dt){
 if(!c.landscape)return;
 const temp=c.effectiveTemperature(),rain=c.rain;
 for(const f of c.features){
  if(f.kind==='pool'){
   const [x,z]=c.xyz(f.p),h=groundElevation(c,x,z);
   const inflow=rain*dt*(2.5+.8*(1-h/1.8)),evap=dt*(.12+Math.max(0,temp-20)*.015);
   const available=Math.max(0,f.water+inflow-evap);if(available>4){const q=addRunoff(c,f.p,available-4);c.stats.runoffInput+=q}f.water=clamp(available,0,4);
   const q=Math.min(f.water,dt*.08);f.water-=q;c.moisture[f.p]=clamp(c.moisture[f.p]+q*.3);
  }else if(f.kind==='plant'){
   const wet=c.moisture[f.p],ideal=clamp(1-Math.abs(wet-.45)*1.4-Math.max(0,temp-34)*.035);
   f.health=clamp(f.health+dt*(ideal-f.health)*.12*seasonalGrowth(c));
  }else if(f.kind==='log'){
   f.decay=clamp(f.decay+dt*(.003+.012*c.moisture[f.p]));
   c.moisture[f.p]=clamp(c.moisture[f.p]+dt*.015*(1-f.decay));
   // Slow prey replenishment comes from detritus habitat, not colony demand.
   if(c.tick%180===0&&f.decay<.95&&!c.soil[f.p]){
    let prey=c.food.find(v=>v.p===f.p&&v.type==='insects');
    if(!prey){prey={p:f.p,type:'insects',amount:0,capacity:0,aphids:0};c.food.push(prey)}
    prey.amount=Math.min(6,prey.amount+.12*(1-f.decay));
   }
  }
 }
}
export function validateEcology(c){
 if(!Array.isArray(c.features)||c.features.length>c.surfaceCount||(!c.landscape&&c.features.length))return false;
 const seen=new Set();
 for(const f of c.features){if(!f||!Number.isInteger(f.p)||!c.isSurface(f.p)||c.soil[f.p]||seen.has(f.p)||!['plant','branch','log','pool'].includes(f.kind)||!Number.isFinite(f.size)||f.size<.9||f.size>3.2||!Number.isFinite(f.health)||f.health<0||f.health>1||!Number.isFinite(f.water)||f.water<0||f.water>4||!Number.isFinite(f.decay)||f.decay<0||f.decay>1)return false;if(f.anchor!=null&&(f.kind!=='branch'||!Number.isInteger(f.anchor)||!surfaceAdjacent(c,f.p).includes(f.anchor)))return false;seen.add(f.p)}
 for(const f of c.food)if(f.elevated!=null&&(f.elevated!==true||!support(featureAt(c,f.p))))return false;
 for(const a of c.ants){const h=a.climbHeight??0;if(!Number.isFinite(h)||h<0||h>3.2||h>0&&(!c.isSurface(a.p)||!support(featureAt(c,a.p))||h>featureAt(c,a.p).size+.001))return false}
 return true;
}
