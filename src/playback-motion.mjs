import {mix} from './render-math.mjs';
export const DEFAULT_WATCH_RATE=1, HIGH_RATE=30, WATCH_RATES=[.5,1,2,4];
export const watchDuration=rate=>880/rate;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const yaw=(a,b,fallback)=>Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1])>0?Math.atan2(b[1]-a[1],b[0]-a[0]):fallback;
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function gridToWorld([x,z,y]){return [x,-y-.23-.03*Math.max(0,1-y),z]}
export function formatBioClock(tick,bioMinutes){const minutes=Math.floor(tick*bioMinutes),day=Math.floor(minutes/1440)+1,h=Math.floor(minutes%1440/60),m=minutes%60;return 'Day '+day+' · '+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')}
export function sampleMotion(v,now){
 const t=v.duration>0?clamp((now-v.start)/v.duration,0,1):1,segments=v.path.length-1;
 if(!segments)return {grid:v.path[0],pos:gridToWorld(v.path[0]),angle:v.angle,moving:false,progress:1};
 const f=t*segments,i=Math.min(segments-1,Math.floor(f)),local=f-i;
 // A steady walk with eased starts/stops; no straight line between nonadjacent cells.
 const eased=local*local*(3-2*local),a=v.path[i],b=v.path[i+1],grid=a.map((x,j)=>mix(x,b[j],eased));
 const heading=v.headings[i],before=i===0?v.angle:v.headings[i-1];
 return {grid,pos:gridToWorld(grid),angle:before+turn(before,heading)*Math.min(1,local*3),moving:t<1,progress:t};
}
export class MotionTracker{
 constructor(){this.ants=new Map();this.tick=null}
 update(c,world,now,{reset=false,animate=true,duration=880,moves=[]}={}){
  if(reset||this.tick!=null&&c.tick<this.tick){this.ants.clear();this.tick=null}
  const oldTick=this.tick,paths=new Map();for(const m of moves){let path=paths.get(m.id);if(!path){path=[m.from];paths.set(m.id,path)}if(path.at(-1)!==m.from)path.push(m.from);path.push(m.to)}
  const present=new Set();for(const col of world?.colonies??[c])for(const a of col.ants){
   present.add(a.id);const old=this.ants.get(a.id),target=col.xyz(a.p),species=col.profile.id;
   if(old&&oldTick===c.tick&&old.cell===a.p&&!reset){old.a=a;old.species=species;continue}
   const prior=old?sampleMotion(old,now):null,angle=prior?.angle??yaw(col.xyz(a.prev),target,0);
   let cells=paths.get(a.id);
   if(!cells&&old&&oldTick===c.tick-1&&col.dist(old.cell,a.p)===1)cells=[old.cell,a.p];
   // Trace validation: every segment must actually be adjacent and terminate at the new cell.
   if(!animate||!old||!cells||cells[0]!==old.cell||cells.at(-1)!==a.p||cells.some((p,i)=>i>0&&col.dist(cells[i-1],p)!==1))cells=[a.p];
   const path=cells.map(p=>col.xyz(p)),headings=[];let heading=angle;
   for(let i=1;i<path.length;i++){heading=yaw(path[i-1],path[i],heading);headings.push(heading)}
   this.ants.set(a.id,{a,species,cell:a.p,path,headings,angle:path.length>1?angle:yaw(col.xyz(a.prev),target,angle),start:now,duration:path.length>1?Math.max(1,duration):0});
  }
  for(const id of this.ants.keys())if(!present.has(id))this.ants.delete(id);this.tick=c.tick;
 }
 sample(id,now){const v=this.ants.get(id);return v?sampleMotion(v,now):null}
}
