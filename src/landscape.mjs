import {homeEntrance} from './nest-affiliation.mjs';
// Hybrid lattice: dense near-nest soil and a separately sized surface, using
// contiguous stable cell IDs. The surface adds no underground layers.
export const LANDSCAPE_PROFILES=Object.freeze({
 rock:{radiusM:2,side:96,travel:3},lasius:{radiusM:1.5,side:96,travel:3},
 pheidole:{radiusM:4,side:112,travel:4},fire:{radiusM:8,side:128,travel:5},
 honeypot:{radiusM:10,side:128,travel:4},harvester:{radiusM:12.4,side:144,travel:5},
 atta:{radiusM:30,side:160,travel:6},custom:{radiusM:4,side:112,travel:4}
});
// Radius is a provisional representative foraging distance, not a biological limit.
// Grid distance is compressed relative to body-scale geometry; physical travel
// and terrain elevation calibration are separate work.
export function landscapeProfile(species){return LANDSCAPE_PROFILES[species]??LANDSCAPE_PROFILES.custom}
export function surfaceLayout(w,d,h,side=0){
 const sw=side||w,sd=side||d;
 if(!Number.isInteger(sw)||!Number.isInteger(sd)||sw<w||sd<d||sw>192||sd>192)throw Error('Invalid landscape dimensions');
 const minX=-Math.floor((sw-w)/2),minZ=-Math.floor((sd-d)/2);
 return {surfaceW:sw,surfaceD:sd,minX,minZ,surfaceCount:sw*sd,n:sw*sd+w*d*(h-1)};
}
export function cellId(c,x,z,y){
 return y===0?(z-c.minZ)*c.surfaceW+x-c.minX:c.surfaceCount+((y-1)*c.d+z)*c.w+x;
}
export function coordinates(c,p){
 if(p<c.surfaceCount)return [p%c.surfaceW+c.minX,Math.floor(p/c.surfaceW)+c.minZ,0];
 const q=p-c.surfaceCount;return [q%c.w,Math.floor(q/c.w)%c.d,1+Math.floor(q/(c.w*c.d))];
}
export function validCell(c,x,z,y){
 return y===0?x>=c.minX&&x<c.minX+c.surfaceW&&z>=c.minZ&&z<c.minZ+c.surfaceD:y>0&&y<c.h&&x>=0&&x<c.w&&z>=0&&z<c.d;
}
export function adjacentCells(c,p){
 const [x,z,y]=coordinates(c,p),out=[];
 for(const [xx,zz,yy] of [[x+1,z,y],[x-1,z,y],[x,z+1,y],[x,z-1,y],[x,z,y+1],[x,z,y-1]])if(validCell(c,xx,zz,yy))out.push(cellId(c,xx,zz,yy));
 return out;
}
export function surfaceChunks(c,size=16){
 const out=[];for(let z=c.minZ;z<c.minZ+c.surfaceD;z+=size)for(let x=c.minX;x<c.minX+c.surfaceW;x+=size)out.push({x,z,w:Math.min(size,c.minX+c.surfaceW-x),d:Math.min(size,c.minZ+c.surfaceD-z)});
 return out;
}

// Index only actual resource patches. Queries know nothing about food beyond the
// local sensing radius and keep source-list ordering for deterministic tie breaks.
export class SurfaceFoodIndex{
 constructor(c,size=8){this.c=c;this.size=size;this.chunks=new Map();for(const [i,f] of c.food.entries()){const [x,z]=c.xyz(f.p),key=this.key(Math.floor(x/size),Math.floor(z/size));let bucket=this.chunks.get(key);if(!bucket)this.chunks.set(key,bucket=[]);bucket.push({i,f,x,z})}}
 key(x,z){return x+':'+z}
 near(p,radius){const [x,z,y]=this.c.xyz(p);if(y)return [];const s=this.size,out=[];for(let zz=Math.floor((z-radius)/s);zz<=Math.floor((z+radius)/s);zz++)for(let xx=Math.floor((x-radius)/s);xx<=Math.floor((x+radius)/s);xx++)for(const entry of this.chunks.get(this.key(xx,zz))??[])if(Math.abs(entry.x-x)+Math.abs(entry.z-z)<=radius)out.push(entry);return out.sort((a,b)=>a.i-b.i).map(e=>e.f)}
}

// One shared metric scale per world; ants retain their species-specific
// effective travel rate. These are simulation calibration targets, not measured
// uninterrupted walking speeds. At the reference 4-minute tick, the original
// single-species movement budgets are retained exactly.
export function metricScale(side,radiusM){return 2*radiusM/side}
export function effectiveTravelMPerMinute(species){const p=landscapeProfile(species);return p.travel*metricScale(p.side,p.radiusM)/4}
export function travelBudget(c,a){
 if(!c.landscape)return 1;
 const factor=Math.max(.35,1-(a.injury??0)*.5);
 const credit=Math.min(24,(a.surfaceCredit??0)+effectiveTravelMPerMinute(c.profile.id)*c.bioMinutes/c.surfaceScaleM*factor);
 const steps=Math.floor(credit+1e-9);a.surfaceCredit=Math.max(0,credit-steps);
 return steps;
}
export function nestDistanceM(c,p,a){const [x,z]=c.xyz(p),[ex,ez]=c.xyz(homeEntrance(c,a));return Math.hypot(x-ex,z-ez)*c.surfaceScaleM}
