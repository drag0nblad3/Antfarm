// Experimental append-only underground address allocator. The live engine
// still uses its dense core; this class allocates addresses, not soil or ants.
// Core and surface IDs never change; exterior tiles are appended in recorded order.
import {cellId,coordinates,validCell} from './landscape.mjs';
const key=(x,z)=>x+':'+z;
export class UndergroundRegions {
 constructor(layout,{tileSize=8,maxTiles=24,records=[]}={}){
  if(!Number.isSafeInteger(tileSize)||tileSize<2||tileSize>16||!Number.isSafeInteger(maxTiles)||maxTiles<1||maxTiles>128||!Array.isArray(records)||records.length>maxTiles)throw Error('Invalid region configuration');
  this.layout=layout;this.tileSize=tileSize;this.maxTiles=maxTiles;this.base=layout.n;this.n=this.base;this.tiles=[];this.byTile=new Map();this.columns=new Map();this.neighborCache=new Map();
  for(const r of records){if(!r||!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.z)||r.x%tileSize||r.z%tileSize||this.byTile.has(key(r.x,r.z))||!this.allocate(r.x,r.z)||this.tiles.at(-1).x!==r.x||this.tiles.at(-1).z!==r.z)throw Error('Invalid region record')}
 }
 tileOrigin(x,z){return [Math.floor(x/this.tileSize)*this.tileSize,Math.floor(z/this.tileSize)*this.tileSize]}
 // Allocation is an explicit environment operation; sensing must not call it.
 allocate(x,z){
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(z))return null;
  const c=this.layout,[tx,tz]=this.tileOrigin(x,z),k=key(tx,tz);
  if(this.byTile.has(k))return this.byTile.get(k);
  if(this.tiles.length>=this.maxTiles)return null;
  const columns=[];
  for(let zz=tz;zz<tz+this.tileSize;zz++)for(let xx=tx;xx<tx+this.tileSize;xx++)if(validCell(c,xx,zz,0)&&!validCell(c,xx,zz,1))columns.push([xx,zz]);
  if(!columns.length)return null;
  const t={x:tx,z:tz,start:this.n,count:columns.length*(c.h-1),columns};
  this.neighborCache.clear();this.tiles.push(t);this.byTile.set(k,t);this.n+=t.count;
  for(const [i,[xx,zz]] of columns.entries())this.columns.set(key(xx,zz),{tile:t,index:i});
  return t
 }
 valid(x,z,y){
  if(![x,z,y].every(Number.isSafeInteger))return false;
  return validCell(this.layout,x,z,y)||y>0&&y<this.layout.h&&this.columns.has(key(x,z))
 }
 id(x,z,y){
  if(!this.valid(x,z,y))return null;
  if(validCell(this.layout,x,z,y))return cellId(this.layout,x,z,y);
  const {tile,index}=this.columns.get(key(x,z));return tile.start+index*(this.layout.h-1)+y-1
 }
 xyz(p){
  if(!Number.isSafeInteger(p)||p<0||p>=this.n)return null;
  if(p<this.base)return coordinates(this.layout,p);
  // Allocation count is bounded; binary search appended tile ranges.
  let lo=0,hi=this.tiles.length-1;
  while(lo<=hi){const mid=(lo+hi)>>1,t=this.tiles[mid];
   if(p<t.start)hi=mid-1;else if(p>=t.start+t.count)lo=mid+1;else{const q=p-t.start,[x,z]=t.columns[Math.floor(q/(this.layout.h-1))];return [x,z,q%(this.layout.h-1)+1]}
  }
  return null
 }
 neighbors(p){
  const cached=this.neighborCache.get(p);if(cached)return cached;
  const v=this.xyz(p);if(!v)return [];
  const [x,z,y]=v,out=[];
  for(const [xx,zz,yy] of [[x+1,z,y],[x-1,z,y],[x,z+1,y],[x,z-1,y],[x,z,y+1],[x,z,y-1]]){const q=this.id(xx,zz,yy);if(q!==null)out.push(q)}
  const frozen=Object.freeze(out);this.neighborCache.set(p,frozen);return frozen
 }
 records(){return this.tiles.map(({x,z})=>({x,z}))}
}
