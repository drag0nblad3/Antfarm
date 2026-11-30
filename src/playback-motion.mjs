import {groundElevation} from './surface-relief.mjs';
import {mix} from './render-math.mjs';
export const DEFAULT_WATCH_RATE=1, HIGH_RATE=30, WATCH_RATES=[.5,1,2,4];
export const watchDuration=rate=>1000/rate;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const yaw=(a,b,fallback)=>Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1])>0?Math.atan2(b[1]-a[1],b[0]-a[0]):fallback;
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function gridToWorld([x,z,y],terrain){return [x,-y-.23-.03*Math.max(0,1-y)+groundElevation(terrain,x,z)*Math.max(0,1-y),z]}
export function formatBioClock(tick,bioMinutes){const minutes=Math.floor(tick*bioMinutes),day=Math.floor(minutes/1440)+1,h=Math.floor(minutes%1440/60),m=minutes%60;return 'Day '+day+' · '+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')}
export function sampleMotion(v,now){
 const t=v.duration>0?clamp((now-v.start)/v.duration,0,1):1,segments=v.path.length-1;
 const lift=mix(v.fromLift??0,v.toLift??0,t),rising=Math.abs((v.fromLift??0)-(v.toLift??0))>1e-5;
 if(!segments){const pos=gridToWorld(v.path[0],v.terrain);pos[1]+=lift;return {grid:v.path[0],pos,angle:v.angle,lift,climbing:lift>0&&(!v.atTop||rising&&t<1),moving:rising&&t<1,progress:t,segment:0}}
 const distances=v.distances??Array.from({length:segments+1},(_,i)=>i),distance=t*distances[segments];let i=0;while(i<segments-1&&distance>=distances[i+1])i++;const local=(distance-distances[i])/Math.max(1e-9,distances[i+1]-distances[i]);
 // Constant speed through adjacent cells, including intermediate turns.
 const a=v.path[i],b=v.path[i+1],grid=a.map((x,j)=>mix(x,b[j],local));
 const heading=v.headings[i],before=i===0?v.angle:v.headings[i-1];
 const pos=gridToWorld(grid,v.terrain),pathLift=rising&&v.fromLift===0?mix(0,v.toLift,Math.max(0,(t-.75)*4)):lift;pos[1]+=pathLift;
 return {grid,pos,lift:pathLift,climbing:false,angle:before+turn(before,heading)*Math.min(1,local*3),moving:t<1,progress:t,segment:i};
}
export class MotionTracker{
 constructor(){this.ants=new Map();this.tick=null}
 update(c,world,now,{reset=false,animate=true,duration=1000,moves=[]}={}){
  if(reset||this.tick!=null&&c.tick<this.tick){this.ants.clear();this.tick=null}
  const oldTick=this.tick,paths=new Map();for(const m of moves){let path=paths.get(m.id);if(!path){path=[m.from];paths.set(m.id,path)}if(path.at(-1)!==m.from)path.push(m.from);path.push(m.to)}
  const present=new Set();for(const col of world?.colonies??[c])for(const a of col.ants){
   present.add(a.id);const old=this.ants.get(a.id),target=col.xyz(a.p),species=col.profile.id;
   if(old&&oldTick===c.tick&&old.cell===a.p&&old.toLift===(a.climbHeight??0)&&!reset){old.a=a;old.species=species;continue}
   const prior=old?sampleMotion(old,now):null,toLift=a.climbHeight??0,fromLift=animate&&old?prior.lift??0:toLift,angle=prior?.angle??yaw(col.xyz(a.prev),target,0);
   let cells=paths.get(a.id);
   if(!cells&&old&&oldTick===c.tick-1&&col.dist(old.cell,a.p)===1)cells=[old.cell,a.p];
   // Trace validation: every segment must actually be adjacent and terminate at the new cell.
   if(!animate||!old||!cells||cells[0]!==old.cell||cells.at(-1)!==a.p||cells.some((p,i)=>i>0&&col.dist(cells[i-1],p)!==1))cells=[a.p];
   if(animate&&old&&prior?.moving&&old.cell===a.p&&old.toLift===toLift&&cells.length===1){old.a=a;old.species=species;continue}
   const path=cells.map(p=>col.xyz(p));
   if(animate&&old&&prior?.moving&&cells.length>1&&duration>=200){const tail=[prior.grid,...old.path.slice(prior.segment+1)];path.splice(0,1,...tail)}
   const headings=[],distances=[0];let heading=angle;
   for(let i=1;i<path.length;i++){heading=yaw(path[i-1],path[i],heading);headings.push(heading);distances.push(distances.at(-1)+Math.hypot(...path[i].map((v,j)=>v-path[i-1][j])))}
   this.ants.set(a.id,{a,species,terrain:col.landscape?{landscape:true,w:col.w,d:col.d,terrainSeed:col.terrainSeed}:null,cell:a.p,path,headings,distances,fromLift,toLift,atTop:toLift>0&&Math.abs(toLift-(col.features?.find(f=>f.p===a.p)?.size??0))<.001,angle:path.length>1?angle:yaw(col.xyz(a.prev),target,angle),start:now,duration:path.length>1||Math.abs(fromLift-toLift)>1e-5?Math.max(1,duration):0});
  }
  for(const id of this.ants.keys())if(!present.has(id))this.ants.delete(id);this.tick=c.tick;
 }
 sample(id,now){const v=this.ants.get(id);return v?sampleMotion(v,now):null}
}
