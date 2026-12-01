import {homeEntrance,homeNursery,sameHome} from './nest-affiliation.mjs';
// Individual path integration and sector exploration. Waypoints are chosen
// from an ant's own experience and its nest bearing, never from food locations.
import {chooseNestRevisit} from './nest-scouting.mjs';
const DIRECTIONS=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function scoutStart(c,a){
 if(!c.landscape||a.returning||a.cargo||a.material||a.tandemRole||a.nestJourney)return;
 const failures=a.emptyTrips??0,known=a.memoryFood===a.foodGoal&&a.memory.length>2;
 const revisit=a.homeNest==null?chooseNestRevisit(c,a):null;
 const exploring=revisit!=null||failures>=2||!known&&c.rand()<.42||c.rand()<.07;
 if(!exploring){delete a.scout;return}
 const history=a.scoutHistory??[],scores=DIRECTIONS.map((_,i)=>1/(1+history.filter(v=>v.sector===i&&v.until>c.tick).reduce((n,v)=>n+(v.success?.5:2),0)));
 const sector=c.weighted(DIRECTIONS.map((_,i)=>i),scores);
 const [ex,ez]=c.xyz(homeEntrance(c,a)),[dx,dz]=DIRECTIONS[sector];
 const reach=c.rangeM/c.surfaceScaleM*(.75+.25*(a.experience?.[0]??0)),rad=reach*clamp(.28+.12*failures+.12*c.rand(),.25,.96);
 const x=clamp(Math.round(ex+dx*rad),c.minX,c.minX+c.surfaceW-1),z=clamp(Math.round(ez+dz*rad),c.minZ,c.minZ+c.surfaceD-1);
 a.scout={sector,goal:revisit??c.id(x,z,0),phase:0,started:c.tick,...(revisit!=null?{nestVisit:true}:{})};
 c.stats.scoutTrips++;c.observeInteraction?.('scout',a);
}
export function scoutGoal(c,a){
 if(!c.landscape||!a.scout||a.returning||a.tandemRole)return null;
 const s=a.scout;
 if(s.nestVisit){if(a.p!==s.goal)return s.goal;delete s.nestVisit;}
 if(c.dist(a.p,s.goal)<=2){
  // Sweep across a new sector once reaching the chosen distance.
  const [ex,ez]=c.xyz(homeEntrance(c,a)),[x,z]=c.xyz(a.p),r=Math.hypot(x-ex,z-ez);
  s.phase++;
  const angle=(s.sector+(s.phase%2?2:-2)*Math.ceil(s.phase/2))*Math.PI/8;
  const xx=clamp(Math.round(ex+Math.cos(angle)*r),c.minX,c.minX+c.surfaceW-1),zz=clamp(Math.round(ez+Math.sin(angle)*r),c.minZ,c.minZ+c.surfaceD-1);
  s.goal=c.id(xx,zz,0);
 }
 return s.goal;
}
export function scoutWeight(c,a,p){
 if(!a.scout||a.returning||!c.isSurface(a.p))return 1;
 return a.route.includes(p)?.25:a.recentPositions.includes(p)?.45:1;
}
export function scoutFinish(c,a,success){
 if(!a.scout)return;
 const s=a.scout,history=(a.scoutHistory??[]).filter(v=>v.until>c.tick);
 history.push({sector:s.sector,success,until:c.tick+1800});
 a.scoutHistory=history.slice(-12);delete a.scout;
 if(success)c.stats.scoutSuccess++;
}
export function validScout(c,a){
 const s=a.scout,h=a.scoutHistory;
 const sector=v=>Number.isInteger(v)&&v>=0&&v<16;
 if(s!=null&&(!sector(s.sector)||!Number.isInteger(s.goal)||!c.isSurface(s.goal)||!Number.isInteger(s.phase)||s.phase<0||!Number.isSafeInteger(s.started)||s.started<0||s.started>c.tick))return false;
 return h==null||Array.isArray(h)&&h.length<=12&&h.every(v=>v&&sector(v.sector)&&typeof v.success==='boolean'&&Number.isSafeInteger(v.until)&&v.until>=0&&v.until<=c.tick+1800);
}

// A scout with personal reserves can bypass a nearly empty patch; a starving
// worker can still collect any usable amount. Applies only to sensed food.
export function scoutHarvestThreshold(c,a){
 if(!c.landscape||!a.scout||a.energy<.40&&a.crop<.15)return .04;
 return Math.min(.24,.08+.035*(a.emptyTrips??0));
}
