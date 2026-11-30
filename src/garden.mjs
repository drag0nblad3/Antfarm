// Local garden transport. No creation of fungus from nothing, no pre-carved chambers.
// Distances are lattice units; thresholds are experimental rather than measured Atta rates.
export function gardenNear(c,p,range=4){
 return c.gardens.filter(g=>g.biomass>.01&&c.dist(p,g.p)<=range).sort((a,b)=>c.dist(p,a.p)-c.dist(p,b.p)||a.p-b.p)[0];
}
const suitable=(c,p)=>!c.soil[p]&&!c.isSurface(p)&&c.moisture[p]>.28&&c.moisture[p]<.85&&c.pathogen[p]<.35&&c.waste[p]<1;
function localSites(c,p,range){
 const seen=new Set([p]),queue=[[p,0]];for(let i=0;i<queue.length;i++){const [q,d]=queue[i];if(d===range)continue;for(const n of c.neighbors(q))if(!seen.has(n)&&!c.soil[n]&&!c.isSurface(n)){seen.add(n);queue.push([n,d+1])}}return queue.map(([p])=>p);
}
export function deliverLeaves(c,a){
 // A worker chooses between encountered gardens; otherwise moves toward the familiar nursery.
 const candidates=c.gardens.filter(g=>g.biomass>.01&&c.dist(a.p,g.p)<=4);
 candidates.sort((g,h)=>(g.substrate/Math.max(1,g.biomass)+c.dist(a.p,g.p)*.35)-(h.substrate/Math.max(1,h.biomass)+c.dist(a.p,h.p)*.35)||g.p-h.p);
 const g=candidates[0];
 if(g&&c.dist(a.p,g.p)<=1){g.substrate+=a.material.amount;c.observeInteraction?.('garden',a,g,a.material.amount);a.material=null;a.returning=false;a.task='idle';a.decision=c.tick+5;return true}
 if(!g&&c.dist(a.p,c.queenCell)<=2){c.waste[a.p]+=a.material.amount;a.material=null;a.returning=false;a.task='idle';return true}
 c.walk(a,g?.p??c.queenCell);return true;
}
export function gardenWork(c,a,near,broodNear){
 if(a.material?.type==='fungus'){
  const m=a.material;
  if(c.dist(a.p,m.target)<=1&&suitable(c,m.target)){
   let g=c.gardens.find(g=>g.p===m.target);
   if(!g){g={p:m.target,biomass:0,substrate:0,health:m.health};c.gardens.push(g);c.stats.gardenSplits++;c.note('fungus garden established',m.target)}
   const accepted=Math.min(m.amount,100-g.biomass);g.biomass+=accepted;if(accepted<m.amount){c.waste[m.target]+=m.amount-accepted;c.stats.fungusLostInTransit+=m.amount-accepted}c.stats.fungusMoved+=accepted;c.observeInteraction?.('garden',a,g,accepted);
   a.material=null;a.returning=false;a.task='nurse';
   for(const p of c.neighbors(g.p))if(c.soil[p]>0&&c.soil[p]<255)c.digScent[p]+=1;
   return true;
  }
  if(!suitable(c,m.target)||(m.until!==undefined&&c.tick>=m.until)){c.stats.fungusLostInTransit+=m.amount;c.waste[a.p]+=m.amount;a.material=null;return true}
  c.walk(a,m.target);return true;
 }
 if(a.task!=='nurse'&&a.task!=='clean')return false;
 const g=gardenNear(c,a.p,1);if(!g)return false;
 // Relocation depends on local crowding, biomass, or deteriorating conditions.
 if(g.biomass<12||g.biomass<35&&g.health>.55&&near.length<3)return false;
 if(c.rand()>=c.bioMinutes/1440*.35)return false;
 const sites=localSites(c,a.p,4).filter(p=>suitable(c,p)&&c.dist(p,g.p)>=3&&c.gardens.every(h=>c.dist(h.p,p)>=3));
 const score=p=>Math.abs(c.moisture[p]-.68)+c.pathogen[p]+c.waste[p]*.2+c.occ[p]*.05-(c.localBroodCount(p)>0?.15:0);
 sites.sort((p,q)=>score(p)-score(q)||p-q);
 if(!sites.length)return false;
 const amount=Math.min(.8,g.biomass*.05);g.biomass-=amount;a.material={type:'fungus',amount,health:g.health,target:sites[0],until:c.tick+180};return true;
}
