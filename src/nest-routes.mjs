// Shared route validation and loop erasure for secondary nest logistics.
// This validates memory, not present traversability: a blocked remembered
// cell is still a legitimate memory and must be checked before each move.
export const validSurfaceCell=(c,p)=>Number.isSafeInteger(p)&&p>=0&&p<c.surfaceCount&&c.isSurface(p);
export function validSurfacePath(c,path,{min=2,max=220,from,to}={}){
 return Array.isArray(path)&&path.length>=min&&path.length<=max&&
  (from==null||path[0]===from)&&(to==null||path.at(-1)===to)&&
  new Set(path).size===path.length&&path.every((p,i)=>validSurfaceCell(c,p)&&(!i||c.dist(path[i-1],p)===1));
}
export function appendRouteCell(path,p){
 const i=path.lastIndexOf(p);if(i>=0)path.length=i+1;else path.push(p);
 return path;
}
