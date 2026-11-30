import {hash} from './render-math.mjs';
// Mesh only faces bordering air, visible cut plane or exterior. Each 8^3 chunk owns its faces.
export const CHUNK=8;
const F=[
 [[-1,0,0],[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]]],
 [[1,0,0],[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]]],
 [[0,1,0],[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]],
 [[0,-1,0],[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]],
 [[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]],
 [[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]]
];
const corners=[0,1,2,0,2,3];
export function visibleSoil(c,x,z,y,cut,mode){
 if(x<0||x>=c.w||z<0||z>=c.d||y<0||y>=c.h)return false;
 if(y===0)return c.soil[c.id(x,z,y)]!==0;
 if(mode==='surface')return y===1&&c.soil[c.id(x,z,y)]!==0;
 if(mode==='network')return y>0&&c.soil[c.id(x,z,y)]!==0;
 return z>=cut&&c.soil[c.id(x,z,y)]!==0;
}
export function buildChunk(c,cx,cz,cy,cut,mode){
 const verts=[];const face=(x,z,y,normal,points,color)=>{for(const i of corners){const q=points[i];const xx=x+q[0],yy=-y+q[1],zz=z+q[2];const rugged=y>1&&mode!=='surface';const jitter=(axis)=>rugged?(hash(Math.round(xx*2)+axis*113,Math.round(yy*2),Math.round(zz*2))-.5)*.14:0;verts.push(xx+jitter(0),yy+jitter(1),zz+jitter(2),...normal,...color)}};
 for(let y=cy*CHUNK;y<Math.min(c.h,(cy+1)*CHUNK);y++)for(let z=cz*CHUNK;z<Math.min(c.d,(cz+1)*CHUNK);z++)for(let x=cx*CHUNK;x<Math.min(c.w,(cx+1)*CHUNK);x++){
  const n=c.soil[c.id(x,z,y)];
  if(y===0){
   if(mode==='network')continue;
   if(!n&&c.soil[c.id(x,z,1)]){const v=hash(x,0,z),color=[.18+v*.07,.32+v*.10,.12+v*.045];face(x,z,0,F[2][0],F[2][1].map(q=>[q[0],-.5,q[2]]),color)}
   else if(n)for(const [normal,points] of F)face(x,z,0,normal,points,[.34,.35,.32]);
   continue;
  }
  if(!visibleSoil(c,x,z,y,cut,mode))continue;
  const v=hash(x,y,z),strata=.04*Math.sin(y*.73+x*.06),hard=n===255;
  const color=hard?[.37+v*.09,.39+v*.07,.36+v*.05]:[.39+v*.10+strata,.25+v*.06+strata*.55,.13+v*.045+n*.006];
  for(const [normal,points] of F){
   const nx=x+normal[0],nz=z+normal[2],ny=y-normal[1];
   if(mode==='network'){
    // Network mode displays true excavated-cell floors; hides the surrounding solid volume.
    if(normal[1]!==1||ny<1||ny>=c.h||!(!c.soil[c.id(nx,nz,ny)]))continue;
   }else if(visibleSoil(c,nx,nz,ny,cut,mode))continue;
   face(x,z,y,normal,points,color);
  }
 }
 return new Float32Array(verts);
}
export function dirtyChunks(c,previous){
 const keys=new Set(),add=(x,z,y)=>{if(x>=0&&x<c.w&&z>=0&&z<c.d&&y>=0&&y<c.h)keys.add([Math.floor(x/CHUNK),Math.floor(z/CHUNK),Math.floor(y/CHUNK)].join(','))};
 if(!previous||previous.length!==c.soil.length){for(let y=0;y<c.h;y+=CHUNK)for(let z=0;z<c.d;z+=CHUNK)for(let x=0;x<c.w;x+=CHUNK)add(x,z,y);return keys}
 for(let p=0;p<c.soil.length;p++)if(previous[p]!==c.soil[p]){const [x,z,y]=c.xyz(p);add(x,z,y);add(x-1,z,y);add(x+1,z,y);add(x,z-1,y);add(x,z+1,y);add(x,z,y-1);add(x,z,y+1)}
 return keys;
}
