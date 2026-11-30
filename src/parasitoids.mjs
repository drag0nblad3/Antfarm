// A fire-ant-specific Pseudacteon-like parasitoid. Effects are modeled at
// individual scale; other species do not receive the same parasite burden.
import {daylight} from './landscape-networks.mjs';
import {shelterAt} from './surface-ecology.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
export function isHost(c,a){return c.profile.id==='fire'&&!a.queen&&a.injury<1}
export function phoridContact(c,fly,nearby,rand){
 const hosts=nearby.filter(a=>isHost(c.world?.ownerOf(a)??c,a)&&c.isSurface(a.p)&&!(a.climbHeight>0));
 if(!hosts.length||daylight(c)<.15)return false;
 const a=hosts[Math.floor(rand()*hosts.length)],owner=c.world?.ownerOf(a)??c;
 if(c.dist(a.p,fly.p)>1)return false;
 a.flyAvoidUntil=Math.max(a.flyAvoidUntil??0,owner.tick+18);
 owner.stats.phoridDisturbances++;
 if(!a.parasite&&fly.energy>.25&&rand()<.075*(1-.8*shelterAt(c,a.p))){
  a.parasite={remaining:20+10*rand()};fly.energy-=.18;
  owner.stats.phoridInfections++;owner.observeInteraction?.('parasitized',a,{p:fly.p});
 }
 return true;
}
export function parasiteStep(c,a,dt){
 if(!a.parasite)return;
 a.parasite.remaining=Math.max(0,a.parasite.remaining-dt);
 // Delay lethal injury until maturation; no immediate infectious spread.
 if(a.parasite.remaining<=0){
  a.injury=1;c.stats.phoridDeaths++;
  // An immature parasitoid is not an instant adult fly. Only the adult's
  // host-dependent life cycle is approximated in the current model.
  delete a.parasite;
 }else a.energy-=dt*.012;
}
export function flyAvoidance(c,a){
 if(!c.landscape||!c.isSurface(a.p)||!isHost(c,a)||(a.flyAvoidUntil??0)<=c.tick)return 1;
 return a.returning?.55:.20;
}
export function validParasite(c,a){
 const p=a.parasite,u=a.flyAvoidUntil;
 return (p==null||c.profile.id==='fire'&&!a.queen&&Number.isFinite(p.remaining)&&p.remaining>0&&p.remaining<=30)&&
 (u==null||Number.isSafeInteger(u)&&u>=0&&u<=c.tick+18)
}
