// Individual route evidence for any pair of known colony homes. A route is
// a sequence actually traversed, never an omniscient path between nest IDs.
import {allNests,nestById} from './nest-registry.mjs';
import {validSurfacePath,appendRouteCell} from './nest-routes.mjs';
const fresh=(c,r)=>(c.tick-r.tick)*c.bioMinutes<=1440;
const known=(c,id)=>nestById(c,id);
const valid=(c,r)=>!!r&&Number.isSafeInteger(r.from)&&Number.isSafeInteger(r.to)&&r.from!==r.to&&!!known(c,r.from)&&!!known(c,r.to)&&Number.isSafeInteger(r.tick)&&r.tick>=0&&r.tick<=c.tick&&Number.isSafeInteger(r.source)&&r.source>=c.idBase&&r.source<c.idBase+1000000&&validSurfacePath(c,r.path,{from:known(c,r.from).p,to:known(c,r.to).p});
function remember(c,a,r){
 a.homeRoutes=[...(a.homeRoutes??[]).filter(v=>fresh(c,v)&&!((v.from===r.from&&v.to===r.to)||(v.from===r.to&&v.to===r.from))),r].slice(-6);
}
export function recordHomeRoute(c,a,from,to){
 if(!c.landscape||a.queen||a.climbHeight>0||!c.isSurface(from)||!c.isSurface(to)||c.dist(from,to)!==1){delete a.homeRouteTrace;return}
 const homes=allNests(c),start=homes.find(s=>s.p===from&&s.completed!=null),end=homes.find(s=>s.p===to&&s.completed!=null);
 let t=a.homeRouteTrace;
 if(!t||t.path.at(-1)!==from){if(!start){delete a.homeRouteTrace;return}t=a.homeRouteTrace={from:start.nestId,path:[from]}}
 appendRouteCell(t.path,to);
 if(t.path.length>220){delete a.homeRouteTrace;return}
 if(end&&end.nestId!==t.from){remember(c,a,{from:t.from,to:end.nestId,path:[...t.path],tick:c.tick,source:a.id});delete a.homeRouteTrace}
}
export function shareHomeRoute(c,a,near){
 if(a.queen||c.isSurface(a.p)||(c.tick+a.id)%24!==0)return false;
 const home=known(c,a.homeId??0);if(!home||!home.cells.includes(a.p))return false;
 for(const b of near){
  if(b===a||b.queen||c.dist(a.p,b.p)>1)continue;
  const r=b.homeRoutes?.find(r=>r.source===b.id&&fresh(c,r)&&valid(c,r)&&(r.from===home.nestId||r.to===home.nestId)&&!(a.homeRoutes??[]).some(v=>((v.from===r.from&&v.to===r.to)||(v.from===r.to&&v.to===r.from))&&v.tick>=r.tick));
  if(r){remember(c,a,{...r,path:[...r.path]});return true}
 }
 return false
}
export function routesFromHome(c,a){
 const id=a.homeId??0;
 return (a.homeRoutes??[]).filter(r=>fresh(c,r)&&valid(c,r)&&(r.from===id||r.to===id)).sort((r,s)=>s.tick-r.tick||r.to-s.to).map(r=>r.from===id?{...r,path:[...r.path]}:{...r,from:r.to,to:r.from,path:[...r.path].reverse()})
}
export function validHomeRoutes(c,a){
 const routes=a.homeRoutes,t=a.homeRouteTrace;
 return (routes==null||Array.isArray(routes)&&routes.length<=6&&routes.every(r=>valid(c,r)))&&(t==null||!!known(c,t.from)&&Array.isArray(t.path)&&validSurfacePath(c,t.path,{min:1,from:known(c,t.from).p}))
}
