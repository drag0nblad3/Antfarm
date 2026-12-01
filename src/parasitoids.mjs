import {homeEntrance,homeNursery,sameHome} from './nest-affiliation.mjs';
// A fire-ant-specific Pseudacteon-like parasitoid. Effects are modeled at
// individual scale; other species do not receive the same parasite burden.
import {daylight} from './landscape-networks.mjs';
import {followTunnel} from './food-delivery.mjs';
import {shelterAt} from './surface-ecology.mjs';
export function developmentRate(c){const t=c.effectiveTemperature();return Math.max(0,Math.min(1.4,(t-12)/12, (42-t)/10))}
export function pupalSuitability(c,p){const wet=c.moisture[p]??.18;return Math.max(0,Math.min(1,1-Math.max(0,wet-.65)*2-Math.max(0,.12-wet)*3))}
export function isHost(c,a){return c.profile.id==='fire'&&!a.queen&&a.injury<1}
// Host search is limited to immediate cells plus their neighbors. Only
// exposed suitable workers contribute; no search through underground soil.
export function hostSignal(c,a){
 const owner=c.world?.ownerOf(a)??c;
 if(!isHost(owner,a)||!c.isSurface(a.p)||a.climbHeight>0)return 0;
 const activity=a.task==='forage'||a.returning?1:.35;
 return (.35+activity*.65)*(1-.65*shelterAt(c,a.p))*(.5+Math.min(1,a.size??1)*.5)*(a.parasite?.remaining>0?.25:1);
}
export function hostCue(c,p,nearbyAnts){
 if(!c.isSurface(p)||daylight(c)<.15)return 0;
 const seen=new Set();let sum=0;
 for(const q of [p,...c.neighbors(p).filter(q=>c.isSurface(q))])for(const a of nearbyAnts(q)){
  if(seen.has(a))continue;seen.add(a);
  const d=c.dist(p,a.p);if(d<=2)sum+=hostSignal(c,a)/(1+d*d);
 }
 return Math.min(4,sum);
}
export function phoridContact(c,fly,nearby,rand){
 const hosts=nearby.filter(a=>isHost(c.world?.ownerOf(a)??c,a)&&c.isSurface(a.p)&&!(a.climbHeight>0));
 if(!hosts.length||daylight(c)<.15)return false;
 const weights=hosts.map(a=>hostSignal(c,a));let r=rand()*weights.reduce((n,w)=>n+w,0),a=hosts.at(-1);for(let i=0;i<hosts.length;i++){r-=weights[i];if(r<=0){a=hosts[i];break}}const owner=c.world?.ownerOf(a)??c;
 if(c.dist(a.p,fly.p)>1)return false;
 a.flyAvoidUntil=Math.max(a.flyAvoidUntil??0,owner.tick+18);
 owner.stats.phoridDisturbances++;
 if(!a.parasite&&fly.energy>.25&&(fly.eggs??4)>0&&rand()<.075*(1-.8*shelterAt(c,a.p))){
  a.parasite={remaining:20+10*rand()};fly.energy-=.18;fly.eggs=(fly.eggs??4)-1;
  owner.stats.phoridInfections++;owner.observeInteraction?.('parasitized',a,{p:fly.p});
 }
 return true;
}
export function parasiteStep(c,a,dt){
 if(!a.parasite)return;
 a.parasite.remaining=Math.max(0,a.parasite.remaining-dt*developmentRate(c));
 if(a.parasite.remaining<=0){a.injury=1;c.stats.phoridDeaths++;a.phoridMatured=true;delete a.parasite}
 else a.energy-=dt*.012;
}
// Late-stage hosts seek their own known exit. Never move the host or pupa
// directly to the surface. Existing obstacles and congestion still apply.
export function parasiteExit(c,a){
 if(!a.parasite||a.parasite.remaining>.45||a.cargo||a.material||a.carryingBrood!=null||a.tandemRole||a.climbHeight>0||a.intrusion)return false;
 a.task='forage';a.returning=false;
 if(!c.isSurface(a.p)){if(!followTunnel(c,a,homeEntrance(c,a)))c.walk(a,homeEntrance(c,a));c.stats.phoridExitSteps++;return true}
 const ns=c.neighbors(a.p).filter(p=>c.isSurface(p)&&!c.soil[p]&&c.occ[p]<3);
 const safe=ns.sort((p,q)=>shelterAt(c,q)-shelterAt(c,p)||c.dist(q,homeEntrance(c,a))-c.dist(p,homeEntrance(c,a)));
 if(c.dist(a.p,homeEntrance(c,a))<4&&safe.length)c.move(a,safe[0]);
 return true;
}
export function finishParasite(c,a,addPupa){
 if(!a.phoridMatured&&!a.parasite)return false;
 // Early host death or failure to emerge from the nest is a modeled loss.
 const success=!!a.phoridMatured&&c.isSurface(a.p)&&!(a.climbHeight>0)&&addPupa(a.p);
 if(success)c.stats.phoridPupae++;else c.stats.phoridLost++;
 delete a.phoridMatured;delete a.parasite;return success;
}
export function flyAvoidance(c,a){
 if(a.parasite?.remaining<=.45)return 1;
 if(!c.landscape||!c.isSurface(a.p)||!isHost(c,a)||(a.flyAvoidUntil??0)<=c.tick)return 1;
 return a.returning?.55:.20;
}
export function validParasite(c,a){
 const p=a.parasite,u=a.flyAvoidUntil;
 return (p==null||c.profile.id==='fire'&&!a.queen&&Number.isFinite(p.remaining)&&p.remaining>0&&p.remaining<=30)&&
 (u==null||Number.isSafeInteger(u)&&u>=0&&u<=c.tick+18)
}
