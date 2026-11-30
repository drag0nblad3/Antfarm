// Trait-derived interactions; coefficients are provisional, not measured rates.
import {threat} from './recognition.mjs';
import {sitePressure} from './nest-sites.mjs';
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export function interactionProfile(c){
 const t=c.profile.settings;
 return {boldness:t.aggression>1?1.55:t.tandem?.42:t.seed?.57:t.fungus?.68:1,
  hunt:t.fungus?.12:t.seed?.35:t.aggression>1?1.65:t.majorChance?1.3:t.tandem?.65:1,
  protect:t.aphids?1.4:0,defense:t.majorChance?1.55:t.aggression>1?1.5:1,
  avoid:t.seed?1.5:t.tandem?1.7:1,groupHunt:t.trail&&!t.fungus&&!t.seed};
}
export function localStrength(c,a,p=a.p){
 let friends=0,rivals=0;
 if(!c.world)return {friends:a.size,rivals:0};
 for(const q of [p,...c.neighbors(p)])for(const b of c.world.cells.get(q)??[]){
  if(b.injury>=1||Math.abs((b.climbHeight??0)-(a.climbHeight??0))>.4)continue;
  const strength=b.size*(1-b.injury*.7);
  if(c.world.ownerOf(b)===c)friends+=strength;else rivals+=strength;
 }
 return {friends,rivals};
}
export function encounterDecision(c,a,other,b){
 const profile=interactionProfile(c),risk=threat(a,b),home=c.dist(a.p,c.entrance)<=5||!c.isSurface(a.p)&&!a.intrusion;
 const {friends,rivals}=localStrength(c,a),balance=(friends+.5)/(rivals+.5);
 const hunger=clamp(1-a.crop/c.cropMax(a)),fragile=clamp(a.injury+Math.max(0,.45-a.energy));
 const load=a.returning||a.material||a.cargo;
 const contested=c.isSurface(a.p)&&c.nearbyFood(a.p,1).some(f=>f.amount>.2&&c.foodMatches(a,f));
 const major=a.size>1.35,defense=home?profile.defense*(major?1.8:1.15):1;
 const fireThreat=other.profile.settings.aggression>1&&c.profile.settings.majorChance;
 const hostility=clamp(risk*(home?1.8:1)*profile.boldness*(.65+.55*hunger)*(contested?1.25:1)*defense*(load?.45:1)*(1-fragile)*Math.min(1.6,balance),0,2);
 const retreat=clamp(risk*profile.avoid*(load?1.6:1)*(1+fragile)*(balance<1?1.5:.6)*(fireThreat&&!major?1.7:1)*(home?.7:1),0,1);
 return {risk,home,hostility,retreat,major,fireThreat,contested};
}
export function rememberDanger(c,a,p,kind,strength=1){
 if(!c.landscape)return;
 a.danger={p,kind,strength:clamp(strength),until:c.tick+24};
}
export function defenseStep(c,a,near=[]){
 if(!c.landscape||a.queen||a.cargo||a.material||a.carryingBrood!=null||a.climbHeight>0)return false;
 const d=a.danger;
 if(d&&d.until>c.tick&&d.kind==='retreat'&&c.isSurface(a.p)){
  const ns=c.neighbors(a.p).filter(p=>c.isSurface(p)&&!c.soil[p]&&c.occ[p]<3);
  ns.sort((p,q)=>c.dist(q,d.p)-c.dist(p,d.p)||c.dist(p,c.entrance)-c.dist(q,c.entrance));
  if(ns.length&&c.dist(ns[0],d.p)>c.dist(a.p,d.p)&&c.move(a,ns[0])){c.stats.retreatSteps++;return true}
 }
 if(d&&d.until<=c.tick)delete a.danger;
 // Local alarm at an entrance is a recruitment cue; not a command to all ants.
 const major=a.size>1.35,profile=interactionProfile(c);
 if(a.returning||a.energy<.35||a.crop<.12||a.injury>.5||a.task==='forage'&&!major)return false;
 // Nearby retreating workers relay only an alarm they personally experienced.
 if(near.some(b=>b.danger?.kind==='retreat'&&b.danger.until>c.tick)&&c.dist(a.p,c.entrance)<=7)c.alarm[a.p]=Math.min(10,c.alarm[a.p]+.12);
 // Guards encountering foreign odor near their own entrance relay a
 // modest alarm, even without a direct fight; it decays normally.
 if(c.isSurface(a.p)&&c.dist(a.p,c.entrance)<=3&&(c.tick+a.id)%12===0){
  const pressure=sitePressure(c,a.p);
  if(pressure>.25)c.alarm[a.p]=Math.min(10,c.alarm[a.p]+.10*pressure);
 }
 const ns=[a.p,...c.neighbors(a.p)].filter(p=>!c.soil[p]);
 const target=ns.reduce((p,q)=>c.alarm[q]>c.alarm[p]?q:p,a.p);
 if(c.alarm[target]<.38||c.dist(a.p,c.entrance)>7||c.rand()>(major?.45:.10)*profile.defense)return false;
 if(target!==a.p&&c.move(a,target)){c.stats.defenseRecruitments++;rememberDanger(c,a,target,'guard',.7);c.observeInteraction?.('guard',a);return true}
 return false;
}
export function validDanger(c,a){
 const d=a.danger;return d==null||Number.isInteger(d.p)&&d.p>=0&&d.p<c.n&&['retreat','guard'].includes(d.kind)&&Number.isFinite(d.strength)&&d.strength>=0&&d.strength<=1&&Number.isSafeInteger(d.until)&&d.until>=0&&d.until<=c.tick+24
}
