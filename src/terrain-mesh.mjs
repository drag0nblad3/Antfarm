import {groundElevation,groundNormal} from './surface-relief.mjs';
import {hash,unit} from './render-math.mjs';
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
const coreColumn=(c,x,z)=>x>=0&&x<c.w&&z>=0&&z<c.d;
const meshCell=(c,x,z,y)=>y>=0&&y<c.h&&(coreColumn(c,x,z)||!!c.regions&&c.valid(x,z,1));
export function visibleSoil(c,x,z,y,cut,mode){
 if(!meshCell(c,x,z,y))return false;
 if(y===0)return c.soil[c.id(x,z,y)]!==0;
 if(mode==='surface')return coreColumn(c,x,z)&&y===1&&c.soil[c.id(x,z,y)]!==0;
 if(mode==='network'||mode==='overview')return y>0&&c.soil[c.id(x,z,y)]!==0;
 return z>=cut&&c.soil[c.id(x,z,y)]!==0;
}
export function buildChunk(c,cx,cz,cy,cut,mode,rounded=true){
 const verts=[],cache=new Map();const face=(x,z,y,normal,points,color)=>{for(const i of corners){const q=points[i],p=[x+q[0],-y+q[1],z+q[2]];const key=p.join(',');let v=cache.get(key);if(!v){v=terrainCorner(c,p,cut,mode,rounded);cache.set(key,v)}const blend=mode==='network'||!rounded||v.flat?0:.62;const n=unit(normal.map((n,j)=>n*(1-blend)+v.normal[j]*blend));verts.push(...v.pos,...n,...color.map(n=>n*v.ao))}};
 for(let y=cy*CHUNK;y<Math.min(c.h,(cy+1)*CHUNK);y++)for(let z=cz*CHUNK;z<(cz+1)*CHUNK;z++)for(let x=cx*CHUNK;x<(cx+1)*CHUNK;x++){
  if(!meshCell(c,x,z,y))continue;
  const n=c.soil[c.id(x,z,y)];
  if(y===0){
   if(mode==='network'||mode==='overview'||mode==='surface'&&!coreColumn(c,x,z))continue;
   if(!n&&c.soil[c.id(x,z,1)]){const v=hash(x,0,z),patch=hash(Math.floor(x/5),2,Math.floor(z/4)),arid=c.profile.settings.arid,color=arid?[.44+v*.07,.36+patch*.08,.19+v*.06]:[.17+v*.07,.27+patch*.16+v*.04,.105+v*.045];face(x,z,0,F[2][0],F[2][1].map(q=>[q[0],-.5,q[2]]),color)}
   // Surface obstacles are rendered as instanced rounded rocks, retaining their original collision cells.
   continue;
  }
  if(!visibleSoil(c,x,z,y,cut,mode))continue;
  const v=hash(x,y,z),strata=.04*Math.sin(y*.73+x*.06),hard=n===255;
  const color=hard?[.37+v*.09,.39+v*.07,.36+v*.05]:[.39+v*.10+strata,.25+v*.06+strata*.55,.13+v*.045+n*.006];
  for(const [normal,points] of F){
   const nx=x+normal[0],nz=z+normal[2],ny=y-normal[1];
   if(mode==='overview'){
    // Real excavated cavity boundaries, including vertical shafts and ceilings.
    if(ny<1||!meshCell(c,nx,nz,ny)||c.soil[c.id(nx,nz,ny)])continue;
    const depth=ny/(c.h-1),floor=normal[1]===1;
    face(x,z,y,normal,points,floor?[.70-depth*.25,.48+depth*.12,.23+depth*.22]:[.56-depth*.21,.38+depth*.18,.20+depth*.24]);continue;
   }else if(mode==='network'){
    // Network mode displays true excavated-cell floors; hides the surrounding solid volume.
    if(normal[1]!==1||ny<1||ny>=c.h||!(!c.soil[c.id(nx,nz,ny)]))continue;
   }else if(visibleSoil(c,nx,nz,ny,cut,mode))continue;
   face(x,z,y,normal,points,color);
  }
 }
 return new Float32Array(verts);
}
export function dirtyChunks(c,previous){
 const keys=new Set(),add=(x,z,y)=>{if(meshCell(c,x,z,y))keys.add([Math.floor(x/CHUNK),Math.floor(z/CHUNK),Math.floor(y/CHUNK)].join(','))};
 if(!previous||previous.length!==c.soil.length){for(let y=0;y<c.h;y+=CHUNK)for(let z=0;z<c.d;z+=CHUNK)for(let x=0;x<c.w;x+=CHUNK)add(x,z,y);for(const t of c.regions?.tiles??[])for(let y=0;y<c.h;y+=CHUNK)for(const [x,z] of t.columns)add(x,z,y);return keys}
 for(let p=0;p<c.soil.length;p++)if(previous[p]!==c.soil[p]){const [x,z,y]=c.xyz(p);for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)add(x+dx,z+dz,y+dy)}
 return keys;
}

 // Corners are evaluated in world coordinates from the same eight cells regardless
 // of which chunk owns a face. The cut plane stays flat and the authoritative grid
 // is unchanged. Concave and convex corners round in opposite directions.
export function terrainCorner(c,p,cut,mode,rounded=true){
 const [x,y,z]=p,flat=!rounded||mode==='surface'||mode==='network'||y>=-.5||y<=-c.h+.5||x<=-.5||x>=c.w-.5||z<=-.5||z>=c.d-.5||mode==='cutaway'&&Math.abs(z-(cut-.5))<1e-6;
 let solid=0,g=[0,0,0];for(const dx of [-.5,.5])for(const dy of [-.5,.5])for(const dz of [-.5,.5]){
  const xx=Math.round(x+dx),zz=Math.round(z+dz),yy=Math.round(-y-dy);
  if(!visibleSoil(c,xx,zz,yy,cut,mode))continue;
  solid++;g[0]-=dx;g[1]-=dy;g[2]-=dz;
 }
 const normal=unit(g),magnitude=Math.abs(solid-4),round=flat?0:-(4-solid)*.058;
 const pos=p.map((v,i)=>v+normal[i]*round+(flat?0:(hash(Math.round(x*2)+i*113,Math.round(y*2),Math.round(z*2))-.5)*.07));
 return {pos,normal,flat,ao:flat?1:1-Math.max(0,solid-4)*.065+(solid===1?.025:0)};
}

// Broad surface uses independent chunks rather than filling the underlying soil volume.
export function buildExteriorChunk(c,chunk){
 const out=[],arid=c.profile.settings.arid;
 for(let z=chunk.z;z<chunk.z+chunk.d;z++)for(let x=chunk.x;x<chunk.x+chunk.w;x++){
  if(coreColumn(c,x,z)||c.valid(x,z,1)&&!c.soil[c.id(x,z,1)])continue; // core or genuine excavated shaft
  const v=hash(x,0,z),patch=hash(Math.floor(x/5),2,Math.floor(z/4)),color=arid?[.44+v*.07,.36+patch*.08,.19+v*.06]:[.17+v*.07,.27+patch*.16+v*.04,.105+v*.045];
  for(const i of corners){const q=F[2][1][i];const xx=x+q[0],zz=z+q[2];out.push(xx,-.5+groundElevation(c,xx,zz),zz,...groundNormal(c,xx,zz),...color)}
 }
 return new Float32Array(out);
}
