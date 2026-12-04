import {homeEntrance,homeNursery,sameHome} from './nest-affiliation.mjs';
// Individual food delivery state. Crop and protein remain the only stores;
// delivery tracking measures actual carried food, not a second inventory.
export function beginDelivery(c,a){
 if(!c.landscape)return;
 a.delivery={entered:c.tick,crop:a.crop,protein:a.protein,shared:0};
 a.trip=0;
 c.stats.inboundCrop+=a.crop;c.stats.inboundProtein+=a.protein;
}
export function trackDelivery(c,a,b,q,protein=false){
 if(!c.landscape||!a.delivery||c.isSurface(a.p))return;
 if(protein)c.stats.deliveredProtein+=q;else{a.delivery.shared+=q;c.stats.deliveredCrop+=q;if(b.queen)c.stats.deliveredQueenCrop+=q}
}
export function finishDelivery(c,a){
 if(!a.delivery)return;
 c.stats.deliveryRuns++;
 c.stats.deliveryTicks+=c.tick-a.delivery.entered;
 delete a.delivery;
}
export function deliveryStep(c,a,near){
 if(!c.landscape||!a.returning||c.isSurface(a.p))return false;
 if(!a.delivery)beginDelivery(c,a);
 const d=a.delivery,loaded=a.crop>.24||a.protein>.12,elapsed=c.tick-d.entered;
 const hungry=near.filter(b=>b.crop/c.cropMax(b)<.45||b.energy<.5||a.protein>.15&&b.protein<.15);
 const queen=near.find(b=>b.queen);
 const hasDonatable=a.crop>.22||a.protein>.18;
 if(loaded&&elapsed<(d.shared>.18?60:120)){
  // Stop near actual recipients long enough for contact transfer. Loaded
  // returners deeper in the nest are not all required to crowd the queen.
  if(hasDonatable&&(hungry.length||queen&&queen.crop<.45)&&c.rand()<.42)return true;
  if(queen&&queen.crop<.35&&hasDonatable&&c.rand()<.45)return true;
  if(c.dist(a.p,homeEntrance(c,a))>3&&d.shared>.12&&a.crop<.42&&a.protein<.15){finishDelivery(c,a);a.returning=false;a.task='idle';a.trip=0;a.decision=c.tick;return true}
  if(!followTunnel(c,a,homeNursery(c,a)))c.walk(a,homeNursery(c,a),false,true);
  return true;
 }
 finishDelivery(c,a);a.returning=false;a.trailStrength=0;a.trip=0;
 a.task=a.protein>.12?'nurse':'idle';a.decision=c.tick;
 if(!loaded)c.stats.unloadedTrips++;
 return true;
}
function appendTrace(a,p,q){
 const path=a.tunnelTrace??(a.tunnelTrace=[]);
 if(path.at(-1)!==p){path.length=0;path.push(p)}
 const prev=path.lastIndexOf(q);
 if(prev>=0)path.length=prev+1;else path.push(q);
 if(path.length>80)path.shift();
}
export function recordTunnel(c,a,p,q){
 if(!c.landscape||a.queen||a.cargo||a.tandemRole||a.material||a.secondaryWork||a.nestTransfer||a.nestJourney||a.satelliteDuty)return;
 if(c.dist(p,q)!==1){a.tunnelTrace=[];return}
 if(!c.isSurface(p)&&(!c.isSurface(q)||q===homeEntrance(c,a))&&a.task==='forage'&&!a.returning){
  appendTrace(a,p,q);
  if(q===homeEntrance(c,a)){const learned=a.tunnelTrace,old=a.tunnelMemory;const index=old?.indexOf(learned[0])??-1;const merged=index>0?[...old.slice(0,index),...learned]:learned;const unique=[];for(const cell of merged){const i=unique.lastIndexOf(cell);if(i>=0)unique.length=i+1;else unique.push(cell)}a.tunnelMemory=unique.slice(-80);a.tunnelTrace=[];a.trip=0}
 }else if(c.isSurface(p)&&!c.isSurface(q)){a.tunnelTrace=[]}
}
export function followTunnel(c,a,target){
 if(!c.landscape||a.cargo||a.material||!a.tunnelMemory?.length)return false;
 const path=a.tunnelMemory,i=path.indexOf(a.p),inbound=target===homeNursery(c,a);
 if(i<0||!inbound&&target!==homeEntrance(c,a))return false;
 if(inbound&&c.dist(a.p,target)<=1)return false;
 const p=path[i+(inbound?-1:1)];
 if(p==null||c.dist(a.p,p)!==1||c.soil[p]||c.occ[p]>=3)return false;
 if(inbound&&c.isSurface(p))return false;
 if(c.move(a,p)){c.stats.tunnelMemorySteps++;return true}
 return false;
}
export function validDelivery(c,a){
 const d=a.delivery;
 if(d!=null&&(!Number.isSafeInteger(d.entered)||d.entered<0||d.entered>c.tick||!['crop','protein','shared'].every(k=>Number.isFinite(d[k])&&d[k]>=0)))return false;
 for(const k of ['tunnelTrace','tunnelMemory'])if(a[k]!=null&&(!Array.isArray(a[k])||a[k].length>80||a[k].some((p,i)=>!Number.isInteger(p)||p<0||p>=c.n||i>0&&c.dist(a[k][i-1],p)!==1)))return false;
 return true;
}
