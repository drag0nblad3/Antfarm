// Individual recollection of dangerous encounters, not a territory map.
// A colony cannot know a rival's position without an encounter.
export function rememberRival(c,a,p,risk){
 if(!c.landscape||risk<=0)return;
 const now=c.tick,old=(a.rivalMemory??[]).filter(v=>v.until>now&&v.p!==p);
 old.push({p,until:now+120,strength:Math.min(1,risk)});
 a.rivalMemory=old.slice(-8);
}
export function rivalMemoryWeight(c,a,p){
 if(!c.landscape||!a.rivalMemory?.length)return 1;
 let risk=0;for(const v of a.rivalMemory)if(v.until>c.tick){const d=c.dist(v.p,p);if(d<=2)risk=Math.max(risk,v.strength*(v.until-c.tick)/120*(1-d/3))}
 // Majors are less easily deterred. An ant can still risk a contested route.
 return 1/(1+risk*(a.size>1.35?.65:2.3))
}
export function localContest(c,a,p){
 if(!c.world||!c.landscape||!c.world.foreignNearby(c,p))return 1;
 let rivals=0,friends=0;
 for(const q of [p,...c.neighbors(p)])for(const b of c.world.cells.get(q)??[]){
  if(Math.abs((b.climbHeight??0)-(a.climbHeight??0))>.4||b.injury>=1)continue;
  if(c.world.ownerOf(b)===c)friends+=b.size;else rivals+=b.size;
 }
 if(!rivals)return 1;
 return Math.max(.18,Math.min(1,(.7+friends*.35)/(1+rivals*.45/c.profile.settings.aggression)))
}
export function validRivalMemory(c,a){
 const m=a.rivalMemory;if(m==null)return true;
 return Array.isArray(m)&&m.length<=8&&m.every(v=>v&&Number.isInteger(v.p)&&v.p>=0&&v.p<c.n&&Number.isSafeInteger(v.until)&&v.until>=0&&v.until<=c.tick+120&&Number.isFinite(v.strength)&&v.strength>=0&&v.strength<=1)
}
