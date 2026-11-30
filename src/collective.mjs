// Local stigmergy: cues describe nearby demand, never a blueprint or a global route plan.
export function constructionCue(c,a,near,broodNear){
 const p=a.p;if(c.isSurface(p))return {demand:0,kind:null};
 const walls=c.neighbors(p).filter(q=>!c.isSurface(q)&&c.soil[q]>0&&c.soil[q]<255);
 if(!walls.length)return {demand:0,kind:null};
 const nursery=Math.min(.85,Math.max(0,broodNear.length-4)*.065);
 const storage=Math.min(.85,c.granaries.filter(g=>c.dist(g.p,p)<=1).reduce((n,g)=>n+g.amount*.025,0));
 const garden=Math.min(.85,c.gardens.filter(g=>c.dist(g.p,p)<=1).reduce((n,g)=>n+g.biomass*.015,0));
 const traffic=Math.min(.7,a.stall*.055+Math.max(0,near.length-3)*.065);
 const ranked=[['nursery',nursery],['storage',storage],['gardenSpace',garden],['traffic',traffic]].sort((x,y)=>y[1]-x[1]);
 return {demand:.08+ranked[0][1],kind:ranked[0][1]>.12?ranked[0][0]:null,walls};
}
export function excavationWeight(c,a,p,near,broodNear){
 const cue=constructionCue(c,a,near,broodNear),t=c.profile.settings;
 const preferred=cue.kind==='nursery'||cue.kind==='gardenSpace'?t.humidity:cue.kind==='storage'?.32:.45;
 return (.08+c.digScent[p]**2/(.8+c.digScent[p]**2)+cue.demand*.30)/(1+Math.abs(c.moisture[p]-preferred)*3+c.pathogen[p]*2);
}
export function trafficStep(c,a,near,broodNear){
 if(a.cargo||a.material||a.carryingBrood!=null||a.energy<.35||a.crop<.12)return;
 const cue=constructionCue(c,a,near,broodNear);
 if(!cue.kind||c.rand()>=.055*cue.demand)return;
 const p=cue.walls.reduce((x,y)=>excavationWeight(c,a,x,near,broodNear)>=excavationWeight(c,a,y,near,broodNear)?x:y);
 c.digScent[p]=Math.min(10,c.digScent[p]+1);
 c.stats.constructionCues++;c.stats[cue.kind+'Cues']++;
 if(a.task==='idle'||a.task==='dig'||cue.demand>.65){a.task='dig';a.decision=c.tick+18}
}
export function recordMovement(c,a,p){
 if(p===a.p)return;
 if(a.recentPositions.includes(p))a.stall=Math.min(30,a.stall+1);else a.stall=Math.max(0,a.stall-2);
 a.recentPositions.push(a.p);if(a.recentPositions.length>8)a.recentPositions.shift();
}
export function trafficWeight(c,a,p,target){
 const repeat=a.recentPositions.includes(p);
 return (repeat&&a.stall>3?.65:1)/(1+c.occ[p]*.20);
}
export function competitionWeight(c,a,p){
 if(!c.world||!c.world.foreignNearby(c,p))return 1;
 // Large or aggressive workers tolerate contested patches; small workers avoid costly fights.
 return a.size>1.35||c.profile.settings.aggression>1.5?.9:.45;
}
