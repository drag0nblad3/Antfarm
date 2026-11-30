// Plant-layer ecology. Ladybirds can reach honeydew producers on stems;
 // guard effects require ants on the same layer and within contact range.
import {support,canopyNeighbors} from './landscape-networks.mjs';
import {featureAt} from './surface-ecology.mjs';
export function aphidAt(c,b){
 return c.food.find(f=>f.p===b.p&&f.type==='aphids'&&f.aphids>0&&!!f.elevated===!!b.elevated);
}
export function ladybirdLayer(c,b,rand){
 if(b.kind!=='ladybird')return false;
 if(b.elevated&&!support(featureAt(c,b.p))){delete b.elevated;return true}
 const here=aphidAt(c,b);
 if(here&&here.aphids>.2)return false;
 const other=c.food.find(f=>f.p===b.p&&f.type==='aphids'&&f.aphids>.2&&!!f.elevated!==!!b.elevated);
 if(other&&rand()<.60){if(other.elevated&&support(featureAt(c,b.p)))b.elevated=true;else delete b.elevated;return true}
 if(!b.elevated)return false;
 const next=canopyNeighbors(c,b.p,p=>featureAt(c,p));
 const choice=next.find(p=>c.food.some(f=>f.p===p&&f.elevated&&f.type==='aphids'&&f.aphids>.2));
 if(choice!=null&&rand()<.65){b.p=choice;return true}
 if(rand()<.18){delete b.elevated;return true}
 return false;
}
export function matchingGuard(c,a,b){
 if(!a||a.queen||a.injury>=1||!c.isSurface(a.p))return false;
 if(!b.elevated)return !(a.climbHeight>0)&&c.dist(a.p,b.p)<=1;
 const f=featureAt(c,b.p);
 return !!f&&a.p===b.p&&(a.climbHeight??0)>=f.size-.05;
}
// Dispersal of a crowded aphid population moves a finite fraction of the
// existing colony to a nearby unoccupied plant. No free new aphid biomass.
export function disperseAphids(c){
 if(!c.landscape||c.tick%Math.max(1,Math.round(1440/c.bioMinutes))!==0)return;
 const occupied=new Set(c.food.filter(f=>f.type==='aphids'&&f.aphids>.01).map(f=>f.p));
 for(const f of [...c.food]){
  if(f.type!=='aphids'||f.aphids<24)continue;
  const stem=featureAt(c,f.p);
  if(!stem||stem.kind!=='plant'||stem.health<.35)continue;
  const target=c.features.find(g=>g.kind==='plant'&&g.health>.5&&!occupied.has(g.p)&&c.dist(f.p,g.p)<=8);
  if(!target)continue;
  // Stable seeded schedule independent of ant decision RNG.
  if(((Math.imul(f.p+31,2654435761)^Math.imul(c.tick+17,1597334677))>>>0)%7!==0)continue;
  const moved=Math.min(3,f.aphids*.10);f.aphids-=moved;
  const carried=Math.min(f.amount,moved*.2);f.amount-=carried;f.amount=Math.min(f.amount,f.aphids*1.5);
  c.food.push({p:target.p,type:'aphids',aphids:moved,amount:carried,capacity:0,elevated:true});occupied.add(target.p);
  c.stats.aphidDispersals++;
 }
}
export function validWildlifeLayer(c,b){
 return b.elevated==null||b.elevated===true&&b.kind==='ladybird'&&!!support(featureAt(c,b.p))
}
