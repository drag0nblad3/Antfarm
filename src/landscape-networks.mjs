// Local outdoor navigation and below-ground root influence. Elevated edges only
// join neighboring real supports. No global route or target is assigned to ants.
import {groundElevation} from './surface-relief.mjs';
export const support=f=>f&&(f.kind==='plant'||f.kind==='branch');
export const topHeight=f=>f.size;
// Explicit surface coordinates prevent underground adjacency or a stale
// caller-supplied feature lookup from disconnecting real supports.
function lookup(c,p,at){return at?.(p)??c.features?.find(f=>f.p===p)??null}
export function surfaceAdjacent(c,p){
 if(!c.isSurface(p))return [];
 const [x,z]=c.xyz(p),out=[];
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(c.valid(x+dx,z+dz,0))out.push(c.id(x+dx,z+dz,0));
 return out;
}
export function canopyNeighbors(c,p,at){
 const f=lookup(c,p,at);if(!support(f)||!c.isSurface(p))return [];
 const out=[];
 for(const q of surfaceAdjacent(c,p)){
  const g=lookup(c,q,at);if(!support(g)||c.soil[q]||f.kind!=='branch'&&g.kind!=='branch')continue;
  // Explicitly attached branches follow their anchor even across relief.
  const attached=f.anchor===q||g.anchor===p;
  if(attached||Math.abs(f.size-g.size)<=.85&&Math.abs(topWorld(c,p,f)-topWorld(c,q,g))<=1.2)out.push(q)
 }
 return out;
}
function topWorld(c,p,f){const [x,z]=c.xyz(p);return groundElevation(c,x,z)+f.size}
export function canopyPath(c,p,at,goal,radius=5){
 const queue=[p],parent=new Map([[p,null]]),depth=new Map([[p,0]]);
 for(let i=0;i<queue.length;i++){const q=queue[i];if(goal(q)){const path=[];for(let k=q;k!==null;k=parent.get(k))path.unshift(k);return path}
  if(depth.get(q)>=radius)continue;
  for(const n of canopyNeighbors(c,q,at))if(!parent.has(n)){parent.set(n,q);depth.set(n,depth.get(q)+1);queue.push(n)}
 }
 return null;
}
export function canCross(c,a,p,at){const h=a.climbHeight??0,f=lookup(c,a.p,at);return h>0&&support(f)&&Math.abs(h-f.size)<.001&&canopyNeighbors(c,a.p,at).includes(p)}
export function rootStrength(c,p,at){
 if(!c.landscape||!Number.isInteger(p)||p<c.surfaceCount||p>=c.n)return 0;
 const [x,z,y]=c.xyz(p);if(y<1||y>7)return 0;
 let strength=0;
 for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
  if(!c.valid(x+dx,z+dz,0))continue;
  const surface=c.id(x+dx,z+dz,0),f=lookup(c,surface,at);
  if(f?.kind!=='plant'||y>Math.ceil(f.size*2))continue;
  const factor=(dx===0&&dz===0)?1:.5;
  strength=Math.max(strength,f.health*(1-y/8)*factor);
 }
 return strength;
}
export function daylight(c){const phase=(c.tick*c.bioMinutes/1440)%1;return Math.max(0,Math.sin((phase-.25)*2*Math.PI))}
export function seasonalGrowth(c){const day=c.tick*c.bioMinutes/1440;return (c.climateSeasonal??c.profile.settings.seasonal)?.55+.45*Math.cos((day-170)*2*Math.PI/365):.85+.15*Math.sin(day*2*Math.PI/365)}
export function surfaceActivity(c,a){if(!c.landscape||a.returning||a.cargo||a.climbHeight>0)return 1;const day=daylight(c),id=c.profile.id;
 return id==='honeypot'?.45+.55*(1-day):id==='harvester'?.45+.55*day:id==='atta'?.65+.35*(1-day):.70+.30*day;
}
