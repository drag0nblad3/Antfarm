import {groundElevation,MAX_RELIEF} from './surface-relief.mjs';
// Column-major WebGL matrices, no simulation dependency.
export const sub=(a,b)=>a.map((x,i)=>x-b[i]);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
export function mul(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[c*4+i]+=a[k*4+i]*b[c*4+k];return r}
export function lookAt(eye,target){const z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
export function ortho(w,h,near=.1,far=300){return new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1])}
export function project(m,p){const [x,y,z]=p;return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]}
export const mix=(a,b,t)=>a+(b-a)*t;
export const hash=(x,y,z)=>{let n=Math.imul(x+301,73856093)^Math.imul(y+719,19349663)^Math.imul(z+113,83492791);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967295};
export function sphere(lat=6,lon=10){const a=[];const p=(i,j)=>{const t=Math.PI*i/lat,s=2*Math.PI*j/lon;return [Math.sin(t)*Math.cos(s),Math.cos(t),Math.sin(t)*Math.sin(s)]};for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const u=p(i,j),v=p(i+1,j),w=p(i+1,j+1),q=p(i,j+1);for(const x of [u,v,w,u,w,q])a.push(...x,...x)}return new Float32Array(a)}

// Orthographic ray against the surface and exposed cut plane. Return exact lattice cell,
// not a fabricated depth from a screen coordinate. Network mode is observation-only.
export function planeCell(c,camera,px,py,mode,cut){
 if(!camera||mode==='network'||mode==='overview')return null;
 const {eye,right,up,direction,halfW,halfH}=camera;
 const o=eye.map((v,i)=>v+right[i]*px*halfW+up[i]*py*halfH),hits=[];
 const intersect=(axis,value)=>{if(Math.abs(direction[axis])<1e-6)return null;const t=(value-o[axis])/direction[axis];return t>=0?{t,p:o.map((v,i)=>v+direction[i]*t)}:null};
 let s=intersect(1,-.5);
 if(mode==='surface'&&c.landscape&&direction[1]<-1e-6){
  const top=intersect(1,-.5+MAX_RELIEF);if(top&&s){let lo=top.t,hi=s.t;for(let i=0;i<18;i++){const t=(lo+hi)/2,p=o.map((v,j)=>v+direction[j]*t),above=p[1]+.5-groundElevation(c,p[0],p[2]);if(above>0)lo=t;else hi=t}const t=(lo+hi)/2;s={t,p:o.map((v,j)=>v+direction[j]*t)}}
 }
 if(s){const x=Math.round(s.p[0]),z=Math.round(s.p[2]);if(c.valid(x,z,0)&&(mode!=='cutaway'||c.valid(x,z,1)))hits.push({t:s.t,cell:c.id(x,z,0)})}
 if(mode==='cutaway'){
  const q=intersect(2,cut-.5);
  if(q){const x=Math.round(q.p[0]),y=Math.round(-q.p[1]);if(x>=0&&x<c.w&&y>=1&&y<c.h&&cut>=0&&cut<c.d)hits.push({t:q.t,cell:c.id(x,cut,y)})}
 }
 hits.sort((a,b)=>a.t-b.t);return hits[0]?.cell??null;
}

 // Test the authoritative volume between camera and a point, rather than selecting
 // ants through the cutaway's opaque back wall. Network view intentionally exposes floors.
export function occludedBySoil(c,camera,p,mode,cut){
 if(!camera||mode==='network'||mode==='overview')return false;
 const dir=camera.direction;
 // Walk toward the camera from the ant position in sub-cell steps.
 // Outside the habitat volume is empty, so a bounded world diagonal is sufficient.
 const max=Math.hypot(c.w,c.d,c.h)+2;
 for(let t=.35;t<=max;t+=.25){
  const xx=p[0]-dir[0]*t,zz=p[2]-dir[2]*t,yy=p[1]-dir[1]*t;if(mode==='surface'&&yy>MAX_RELIEF+1&&dir[1]<0)break;if(mode==='surface'&&c.landscape&&yy<-.5+groundElevation(c,xx,zz)-.04&&c.valid(Math.round(xx),Math.round(zz),0)&&!c.valid(Math.round(xx),Math.round(zz),1))return true;const x=Math.round(xx),y=Math.round(-yy),z=Math.round(zz);
  if(!c.valid(x,z,y))continue;
  if(y===0){if(c.soil[c.id(x,z,y)])return true;continue}
  if(mode==='surface'&&y!==1||mode==='cutaway'&&z<cut)continue;
  if(c.soil[c.id(x,z,y)])return true;
 }
 return false;
}

// Orthographic landscape framing: project the actual ground footprint at the camera angle.
export function fitSurface(w,d,yaw,pitch,aspect){const co=Math.abs(Math.cos(yaw)),si=Math.abs(Math.sin(yaw)),s=Math.sin(pitch);const horizontal=(w*co+d*si)/2,vertical=(w*si+d*co)*s/2;return Math.max(horizontal/Math.max(.1,aspect),vertical+2.5)*1.08}

// Frame the actual underground cavities rather than a mostly empty young habitat.
export function cavityBounds(c){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];const include=(p)=>{const [x,z,y]=c.xyz(p),q=[x,-y,z];for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]-.5);max[i]=Math.max(max[i],q[i]+.5)}};for(let p=c.surfaceCount;p<c.n;p++)if(!c.soil[p])include(p);if(!Number.isFinite(min[0]))include(c.entrance);return {min,max,center:min.map((v,i)=>(v+max[i])/2),half:min.map((v,i)=>Math.max(1.5,(max[i]-v)/2))}}
export function fitCavities(bounds,yaw,pitch,aspect){const [x,y,z]=bounds.half,co=Math.abs(Math.cos(yaw)),si=Math.abs(Math.sin(yaw)),sp=Math.abs(Math.sin(pitch)),cp=Math.abs(Math.cos(pitch));return Math.max((x*co+z*si+1.8)/Math.max(.1,aspect),y*cp+(x*si+z*co)*sp+1.8)*1.10}
