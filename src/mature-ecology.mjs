// Local reproductive feedback and renewable habitat productivity.
// No colony-size threshold triggers food creation or population rescue.
import {seasonalGrowth} from './landscape-networks.mjs';
import {featureAt} from './surface-ecology.mjs';
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export function reproductionFactor(c,a,near,broodNear,dt){
 if(!c.landscape)return 1;
 const localWorkers=near.filter(b=>!b.queen);
 const mean=localWorkers.length?localWorkers.reduce((s,b)=>s+.6*b.crop/c.cropMax(b)+.4*b.energy,0)/localWorkers.length:.35;
 const current=clamp(.55*mean+.25*a.crop/c.cropMax(a)+.20*a.energy);
 // Queen integrates feeding contacts and nearby hungry brood over days.
 a.nutritionSignal=clamp((a.nutritionSignal??.65)+Math.min(1,dt/2)*(current-(a.nutritionSignal??.65)));
 const broodLoad=broodNear.reduce((s,b)=>s+(b.stage==='larva'?.65+Math.max(0,.65-b.nutrition):b.stage==='egg'?.22:.12),0);
 const resources=clamp((a.nutritionSignal-.24)/.43,.08,1);
 const congestion=1/(1+Math.max(0,broodLoad-6)*.035);
 return resources*congestion*(c.profile.settings.seasonal?.40+.60*seasonalGrowth(c):1);
}
export function reserveSharing(c,a,b){
 // Starving donors retain a minimum viable personal crop; queen preference
 // matters only during actual encounters, not across the nest.
 if(!c.landscape)return .12;
 return b?.queen?.08:a.energy<.40?.22:.10;
}
export function localForageDrive(c,a,near){
 if(!c.landscape)return 1;
 const shortage=near.length?near.reduce((s,b)=>s+Math.max(0,.45-b.crop/c.cropMax(b)),0)/near.length:0;
 return clamp(.8+1.8*shortage+Math.max(0,.55-a.energy),.75,1.65);
}
export function resourceProductivity(c,f){
 const [x,z]=c.xyz(f.p),wet=c.moisture[f.p],temp=c.effectiveTemperature();
 const plant=f.elevated?featureAt(c,f.p):null;
 const health=plant?.health??1,season=seasonalGrowth(c);
 const suitability=clamp(1-Math.abs(wet-(c.profile.settings.arid?.23:.42))*.65-Math.max(0,temp-35)*.025,.20,1);
 const rate=f.type==='sugar'?.12:f.type==='seeds'?.055:f.type==='leaves'?.075:.10;
 return rate*health*suitability*(f.type==='insects'?.65+.35*season:.32+.68*season);
}
export function renewableStep(c,dt){
 // Production is bounded by the patch's original capacity. Depleted patches
 // can recover from surviving roots/seed bank rather than needing ant demand.
 for(const f of c.food){
  if(!(f.capacity>0))continue;
  const before=f.amount,rate=resourceProductivity(c,f);
  const fraction=clamp(f.amount/f.capacity),residual=f.type==='sugar'?1:f.type==='seeds'?.22+.78*fraction:.18+.82*fraction;
  f.amount=Math.min(f.capacity,f.amount+dt*rate*f.capacity*residual);
  c.stats.resourceRegrowth+=Math.max(0,f.amount-before);
 }
}
export function resourceInventory(c){
 const out={sugar:0,protein:0,aphids:0,seeds:0,leaves:0,insects:0};
 for(const f of c.food)out[f.type]=(out[f.type]??0)+f.amount;
 return out;
}
export function validMaturity(c,a){return a.nutritionSignal==null||a.queen&&Number.isFinite(a.nutritionSignal)&&a.nutritionSignal>=0&&a.nutritionSignal<=1}
