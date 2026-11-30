// Bounded, local searches. Goals are the ant's existing route, its own nest,
// or a sensed neighbor; no query discovers unseen food.
import {canEnterLayer} from './layer-occupancy.mjs';
import {floodAt} from './surface-hydrology.mjs';
export function localPath(c,start,goal,{radius=8,limit=128,surface=c.isSurface(start),allowEntrance=false,avoid=new Set()}={}){
 const queue=[start],parents=new Map([[start,null]]),depth=new Map([[start,0]]);
 for(let i=0;i<queue.length&&i<limit;i++){
  const p=queue[i];if(p!==start&&goal(p)){const path=[];for(let q=p;q!==null;q=parents.get(q))path.unshift(q);return path}
  if(depth.get(p)>=radius)continue;
  const ns=c.neighbors(p).filter(q=>!parents.has(q)&&!avoid.has(q)&&!c.soil[q]&&(c.isSurface(q)===surface||allowEntrance&&q===c.entrance)&&canEnterLayer(c,q)&&(!surface||floodAt(c,q)<1.8));
  for(const q of ns){parents.set(q,p);depth.set(q,depth.get(p)+1);queue.push(q)}
 }
 return null;
}
export function knownReturnDetour(c,a){
 // Recover the nearest reachable section of the worker's own breadcrumbs.
 const indices=new Map();for(let i=Math.max(0,a.route.length-32);i<a.route.length;i++)if(a.route[i]!==a.p)indices.set(a.route[i],i);
 if(!indices.size&&c.dist(a.p,c.entrance)>7)return null;
 const path=localPath(c,a.p,p=>indices.has(p)||p===c.entrance,{radius:7,limit:96,surface:true});
 if(!path||path.length<2)return null;
 return {step:path[1],destination:path.at(-1),index:indices.get(path.at(-1))??-1};
}
export function nestApproach(c,a,target){
 if(c.isSurface(a.p)||c.isSurface(target)&&target!==c.entrance)return null;
 const d=c.dist(a.p,target);if(d<2)return null;
 // A small local search around obstacles or congestion; do not pre-plan a
 // perfect global route. Only the first adjacent step is ever executed.
 const path=localPath(c,a.p,p=>c.dist(p,target)<=1,{radius:Math.min(12,d+3),limit:160,surface:false,allowEntrance:target===c.entrance});
 return path?.[1]??null;
}
export function recipientNeed(c,a,b){
 const shortage=Math.max(0,.72-b.crop/c.cropMax(b)),energy=Math.max(0,.65-b.energy);
 return (.04+shortage+energy*1.6)*(b.queen?2.8:1)*(b.task==='nurse'?1.15:1);
}
export function unloadingDemand(c,a,near){
 if(!c.landscape||c.isSurface(a.p))return false;
 return near.some(b=>b.crop/c.cropMax(b)<.38||b.energy<.45);
}
