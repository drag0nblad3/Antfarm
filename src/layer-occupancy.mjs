// Occupancy is conserved in the original cell ledger, but ground and elevated
// traversal have independent capacities. No extra dense volume is allocated.
export function layerOccupancy(c,p,elevated=false){
 if(!c.isSurface(p)||!c.landscape)return c.occ[p]??0;
 if(!c.occ[p])return 0;
 // Most surface cells have no support and hence no elevated occupants.
 // The fast path avoids scanning buckets for ordinary ground traffic.
 
 const local=c.world?.cells?.get(p)??(c.world?[]:c.buckets?c.buckets[p]??[]:c.ants.filter(a=>a.p===p));
 let n=0;for(const a of local)if(a.p===p&&Boolean(a.climbHeight>0)===elevated)n++;
 return n;
}
export function canEnterLayer(c,p,elevated=false){return layerOccupancy(c,p,elevated)<3}
export function layersValid(c,ants){
 const counts=new Map();
 for(const a of ants){const key=a.p*2+Number(c.landscape&&a.climbHeight>0);const count=(counts.get(key)??0)+1;if(count>3)return false;counts.set(key,count)}
 return true;
}
