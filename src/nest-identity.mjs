// Stable colony IDs and founding coordinates are not active home anchors.
// The movement/retirement policy is deliberately not implemented here.
export function homeRecord(c){return {entrance:c.entrance,nursery:c.queenCell}}
export function foundingEntrance(c){return c.id(c.nestX,c.nestZ,0)}
export function validHome(c,h=homeRecord(c)){
 if(!h||!Number.isSafeInteger(h.entrance)||h.entrance<0||h.entrance>=c.surfaceCount||!Number.isSafeInteger(h.nursery)||h.nursery<c.surfaceCount||h.nursery>=c.n)return false;
 const [x,z]=c.xyz(h.entrance);
 // Current underground allocation must cover an entrance. A flooded or
 // blocked shaft and a collapsed nursery are legitimate ecological states.
 return c.valid(x,z,1)&&!c.soil[h.entrance]
}
export function restoreHome(c,h){
 if(!validHome(c,h))throw Error('Invalid primary home');
 c.entrance=h.entrance;c.queenCell=h.nursery;if(c.primaryNest){c.primaryNest.p=h.entrance;c.primaryNest.nursery=h.nursery;if(!c.primaryNest.cells.includes(h.nursery))c.primaryNest.cells.push(h.nursery)}
}
// Exact local lookup: a reservation is not proof of a traversable entrance.
export function entranceOwner(c,p){
 for(const other of c.world?.colonies??[c]){
  if(other.entrance===p)return {colony:other,kind:'primary'};
  if(other.secondaryNests.some(s=>s.p===p))return {colony:other,kind:'secondary'};
 }
 return null
}
export function uniqueHomes(colonies){
 const used=new Set();
 for(const c of colonies){
  if(!validHome(c)||used.has(c.entrance))return false;used.add(c.entrance);
  if(used.has(c.queenCell))return false;used.add(c.queenCell)
 }
 for(const c of colonies)for(const s of c.secondaryNests)for(const p of [s.p,...s.cells]){
  if(used.has(p))return false;used.add(p)
 }
 return true
}
