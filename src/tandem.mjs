import {homeEntrance,homeNursery,sameHome} from './nest-affiliation.mjs';
// A leader only uses its own route memory; a follower must move physically to learn.
export function initTandem(a){a.partner=null;a.tandemRole=null;a.tandemUntil=0;a.tandemRoute=[]}
export function stopPair(c,a,b,success=false){for(const x of [a,b])if(x){x.partner=null;x.tandemRole=null;x.tandemUntil=0;x.tandemRoute=[]}if(success)c.stats.tandemSuccess++;else c.stats.tandemLost++}
export function tandemStep(c,a,near){
 if(!c.profile.settings.tandem||a.queen||a.cargo||a.material||a.carryingBrood!=null)return false;
 if(a.partner!=null){
  const b=c.ants.find(x=>x.id===a.partner&&x.injury<1);
  if(!b||b.partner!==a.id||c.tick>a.tandemUntil){stopPair(c,a,b);return false}
  if(a.tandemRole==='leader'){
   if(a.returning){const good=a.trailStrength>0;if(good){b.memory=[...b.tandemRoute,b.p];b.memoryFood=a.foodGoal;b.foodGoal=a.foodGoal;b.returning=false;b.trip=0}stopPair(c,a,b,good);return false}
   // Pause for feedback when the follower falls behind.
   if(c.dist(a.p,b.p)>1)return true;
   return false;
  }
  if(b.returning){const good=b.trailStrength>0;if(good){a.memory=[...a.tandemRoute,a.p];a.memoryFood=b.foodGoal;a.foodGoal=b.foodGoal;a.trip=0}stopPair(c,a,b,good);return false}
  const old=a.p;if(c.dist(a.p,b.p)>0)c.walk(a,b.p);
  if(a.p!==old&&c.isSurface(old)){const k=a.tandemRoute.lastIndexOf(a.p);if(k>=0)a.tandemRoute.length=k;else a.tandemRoute.push(old);if(a.tandemRoute.length>220)a.tandemRoute.shift()}
  return true;
 }
 if(!c.isSurface(a.p)||c.dist(a.p,homeEntrance(c,a))>3||a.returning||a.task!=='forage'||a.memory.length<3||a.memoryFood!==a.foodGoal)return false;
 const b=near.find(x=>sameHome(c,a,x)&&!x.queen&&x.partner==null&&!x.returning&&x.task==='forage'&&c.isSurface(x.p)&&x.memory.length<3&&x.cargo==null&&x.material==null&&x.carryingBrood==null);
 if(b&&c.rand()<.2){a.partner=b.id;b.partner=a.id;a.tandemRole='leader';b.tandemRole='follower';a.tandemUntil=b.tandemUntil=c.tick+160;b.tandemRoute=[];b.foodGoal=a.foodGoal;c.stats.tandemStarts++;c.observeInteraction?.('tandem',a,b)}
 return false;
}
