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
