import {COLONY_COLORS} from './world.mjs';
const colonyTints=COLONY_COLORS.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255));
import {daylight} from './landscape-networks.mjs';
import {lookAt,ortho,mul,project,mix,sphere,hash,planeCell,occludedBySoil} from './render-math.mjs';
import {groundElevation} from './surface-relief.mjs';
import {surfaceChunks} from './landscape.mjs';
import {buildChunk,dirtyChunks,buildExteriorChunk} from './terrain-mesh.mjs';
import {worldPosition,antInstances,resourceInstances} from './render-ants.mjs';
import {MotionTracker,sampleMotion} from './playback-motion.mjs';
import {fitSurface,cavityBounds,fitCavities} from './render-math.mjs';
import {overlayInstances} from './render-overlays.mjs';
import {AnnotationTracker,AnnotationLayer} from './ant-annotations.mjs';
import {interactionPose,interactionInstances} from './render-interactions.mjs';
import {surfaceDecor,gardenInstances,granaryInstances,broodInstances,entranceInstances,surfaceRockInstances,rootInstances} from './render-habitat.mjs';
const terrainVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec3 aColor;
uniform mat4 uVP;
out vec3 vPos;out vec3 vNormal;out vec3 vColor;
void main(){vPos=aPos;vNormal=aNormal;vColor=aColor;gl_Position=uVP*vec4(aPos,1.);}`;
const instVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 iPos;layout(location=3) in vec3 iScale;layout(location=4) in float iYaw;layout(location=5) in vec3 iColor;
uniform mat4 uVP;
out vec3 vPos;out vec3 vNormal;out vec3 vColor;
void main(){float c=cos(iYaw),s=sin(iYaw);mat3 r=mat3(c,0.,s,0.,1.,0.,-s,0.,c);vPos=iPos+r*(aPos*iScale);vNormal=normalize(r*(aNormal/max(iScale,vec3(.001))));vColor=iColor;gl_Position=uVP*vec4(vPos,1.);}`;
const frag=`#version 300 es
precision highp float;
in vec3 vPos;in vec3 vNormal;in vec3 vColor;
uniform vec3 uLight;uniform float uDay;uniform float uTexture;uniform vec3 uEye;uniform float uAlpha;uniform float uCave;out vec4 color;
void main(){vec3 n=normalize(vNormal);float diffuse=max(dot(n,uLight),0.);
float grain=fract(sin(dot(floor(vPos*17.),vec3(12.9898,78.233,37.719)))*43758.5453);
float layers=.5+.5*sin(vPos.y*8.+sin(vPos.x*.45)+sin(vPos.z*.61));
float soil=1.+uTexture*((grain-.5)*.19+(layers-.5)*.08);
float depth=clamp(-vPos.y/38.,0.,1.);
vec3 light=mix(vec3(.48,.61,.82),vec3(1.,.94,.80),uDay);
float rim=pow(1.-max(dot(n,normalize(uEye-vPos)),0.),2.);float spec=pow(max(dot(n,normalize(uLight+normalize(uEye-vPos))),0.),22.);
// Observation light, not a simulated underground light source. Outdoor
// daylight and weather stay unchanged. A soft fill lifts deep shadows
// without flattening the soil's directional relief.
float cave=uCave*smoothstep(.56,1.15,-vPos.y)*step(.99,uAlpha);
vec3 outdoor=vColor*soil*(.53+.47*diffuse)*mix(1.,.73,depth)*light;
vec3 indoor=vColor*soil*(.82+.25*diffuse)*mix(1.,.96,depth)*vec3(1.04,1.02,.97);
indoor=mix(indoor,sqrt(max(indoor,vec3(0.))),.25);
vec3 c=mix(outdoor,indoor,cave)+vec3((1.-uTexture)*step(.99,uAlpha)*(.075*rim+.12*spec));
color=vec4(c,uAlpha);}`;
function program(gl,vs,fs){const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e)}return s};const v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return {p,vp:gl.getUniformLocation(p,'uVP'),light:gl.getUniformLocation(p,'uLight'),day:gl.getUniformLocation(p,'uDay'),texture:gl.getUniformLocation(p,'uTexture'),eye:gl.getUniformLocation(p,'uEye'),alpha:gl.getUniformLocation(p,'uAlpha'),cave:gl.getUniformLocation(p,'uCave')}}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export class Renderer3D{
 constructor(canvas,{onPick=()=>{},onError=()=>{}}={}){
  this.canvas=canvas;this.onPick=onPick;this.onError=onError;const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'default'});if(!gl)throw Error('WebGL 2 unavailable');this.gl=gl;
  this.terrain=program(gl,terrainVS,frag);this.inst=program(gl,instVS,frag);this.chunks=new Map();this.exteriorChunks=[];this.exteriorKey=null;this.motion=new MotionTracker();this.ants=this.motion.ants;this.quality='medium';this.mode='overview';this.cut=7;this.yaw=-.38;this.pitch=.45;this.zoom=1;this.pan=[0,0,0];this.taskColors=false;this.follow=false;this.trace=true;this.showInteractions=true;this.showEvents=true;this.showStatus=true;this.annotations=new AnnotationTracker();this.annotationLayer=new AnnotationLayer(canvas);this.interactions=new Map();this.overlay='none';this.overlayCache=[];this.metrics={frames:0,cpuMs:0,triangles:0,instances:0,rebuilt:0};this.pointers=new Map();this.resourceCache=[];this.decorCache=[];this.decorQuality=null;this.frameTime=0;
  this.sphereVAO=gl.createVertexArray();this.sphereBuffer=gl.createBuffer();this.instanceBuffer=gl.createBuffer();gl.bindVertexArray(this.sphereVAO);gl.bindBuffer(gl.ARRAY_BUFFER,this.sphereBuffer);this.meshQuality=null;this.sphereCount=0;
  for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}
  gl.bindBuffer(gl.ARRAY_BUFFER,this.instanceBuffer);for(const [i,n,offset] of [[2,3,0],[3,3,12],[4,1,24],[5,3,28]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,offset);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(.075,.105,.09,1);this.bindInput();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.onError('Graphics context lost; switched to scientific maps.')});
 }
 bindInput(){const c=this.canvas;let moved=false,origin=null,lastPinch=0,lastCenter=null;
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,[e.clientX,e.clientY]);moved=this.pointers.size>1;origin=[e.clientX,e.clientY];if(this.pointers.size===2){const [a,b]=[...this.pointers.values()];lastPinch=Math.hypot(a[0]-b[0],a[1]-b[1]);lastCenter=[(a[0]+b[0])/2,(a[1]+b[1])/2]}});
  c.addEventListener('pointermove',e=>{const prev=this.pointers.get(e.pointerId);if(!prev)return;this.pointers.set(e.pointerId,[e.clientX,e.clientY]);const dx=e.clientX-prev[0],dy=e.clientY-prev[1];if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>5)moved=true;
   if(this.pointers.size===2){const [a,b]=[...this.pointers.values()],dist=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastPinch>2)this.zoom=clamp(this.zoom*dist/lastPinch,.65,this.maxZoom());const center=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(lastCenter){this.panByPixels(center[0]-lastCenter[0],center[1]-lastCenter[1]);this.follow=false}lastCenter=center;lastPinch=dist;moved=true}
   else if(moved){this.follow=false;if(e.shiftKey||e.buttons===2){this.panByPixels(dx,dy)}else{this.yaw=clamp(this.yaw-dx*.008,-1.25,1.25);this.pitch=clamp(this.pitch+dy*.006,.04,1.32)}}});
  const end=e=>{const had=this.pointers.has(e.pointerId);this.pointers.delete(e.pointerId);if(had&&!moved&&this.pointers.size===0&&e.type==='pointerup')this.pick(e.clientX,e.clientY);lastPinch=0;lastCenter=null};
  c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);c.addEventListener('contextmenu',e=>e.preventDefault());c.addEventListener('wheel',e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.001),.65,this.maxZoom())},{passive:false});
 }
 panByPixels(dx,dy){const camera=this.cameraInfo;if(!camera){this.pan[0]-=dx*.065/this.zoom;this.pan[1]+=dy*.065/this.zoom;return}const sx=dx*camera.halfW*2/Math.max(1,this.canvas.clientWidth),sy=dy*camera.halfH*2/Math.max(1,this.canvas.clientHeight);this.pan=this.pan.map((v,i)=>v-camera.right[i]*sx+camera.up[i]*sy)}
 maxZoom(){return this.c?.landscape&&this.mode==='surface'?64:10}
 focusZoom(){if(this.mode!=='surface'||!this.c?.landscape)return this.mode==='overview'?2.5:5;const c=this.c,aspect=Math.max(.2,this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight));return clamp(fitSurface(c.surfaceW,c.surfaceD,this.yaw,this.pitch,aspect)/5,5,this.maxZoom())}
 centerAt(p,zoom){const c=this.c,[x,z,y]=c.xyz(p);this.follow=false;this.zoom=zoom??this.focusZoom();const base=this.cameraBase(),target=worldPosition(c,p);this.pan=target.map((v,i)=>v-base[i]);if(this.mode==='cutaway'&&y>0)this.cut=z}
 resetCamera(){this.follow=false;this.yaw=this.mode==='surface'?-.20:-.38;this.pitch=this.mode==='surface'?1.04:this.mode==='overview'?.45:this.mode==='network'?.72:.20;this.zoom=1;this.pan=[0,0,0]}
 setOptions(opts){const changed=opts.mode&&opts.mode!==this.mode;Object.assign(this,opts);if(changed)this.resetCamera()}
 update(c,world,now,reset=false,options={}){
  if(this.lost)return;this.c=c;this.world=world;const identity=(world?.colonies.map(k=>k.seed+':'+k.profile.id+':'+k.nestX+':'+k.nestZ).join('|')??c.seed+':'+c.profile.id)+':'+c.d+':'+c.surfaceW+':'+c.terrainSeed+':'+c.n+':'+JSON.stringify(c.undergroundRegions??c.regions?.records()??[]);
  const changed=reset||this.identity!==identity||c.tick<this.tick;if(changed){for(const ch of this.chunks.values()){this.gl.deleteBuffer(ch.buffer);this.gl.deleteVertexArray(ch.vao)}this.chunks.clear();this.cut=Math.floor(c.d/2);this.previousSoil=null;this.exteriorKey=null;this.interactions.clear();this.annotations.clear();this.identity=identity;this.resourceCache=[];this.decorQuality=null}
  const dt=clamp(now-(this.snapshotAt??now-50),20,100);if(c.tick!==this.tick)this.snapshotAt=now;this.tick=c.tick;
  if(options.animate===false){this.annotations.clear();this.interactions.clear()}
  this.motion.update(c,world,now,{duration:dt,...options,reset:changed});this.resourceCache=[];resourceInstances(c,this.resourceCache,this.quality);
 }
 receiveInteractions(events,now){if(this.showEvents)this.annotations.receive(events.filter(e=>this.tick-e.tick<=3).map(e=>e.kind==='death'?{...e,position:worldPosition(this.c,e.from)}:e),now);if(!this.showInteractions)return;for(const e of events){if(this.tick-e.tick>3)continue;this.interactions.set(e.actor,{...e,start:now});if(this.interactions.size>=192)this.interactions.delete(this.interactions.keys().next().value)}}
 interpolated(v,now){return sampleMotion(v,now)}
 syncTerrain(){const c=this.c,gl=this.gl,key=this.mode+':'+this.cut+':'+c.profile.id+':'+(this.quality==='low'?'flat':'rounded');if(this.meshMode!==key){this.previousSoil=null;this.meshMode=key}if(this.soilRef===c.soil&&this.previousSoil)return;const dirty=dirtyChunks(c,this.previousSoil);this.metrics.rebuilt=dirty.size;for(const id of dirty){const old=this.chunks.get(id);if(old){gl.deleteBuffer(old.buffer);gl.deleteVertexArray(old.vao);this.chunks.delete(id)}const mesh=buildChunk(c,...id.split(',').map(Number),this.cut,this.mode,this.quality!=='low');if(!mesh.length)continue;const buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}this.chunks.set(id,{buffer,vao,count:mesh.length/9})}this.previousSoil=c.soil.slice();this.soilRef=c.soil}
 visibleDecor(vp){if(!this.c.landscape)return this.decorCache;const out=[],near=this.zoom>=2;for(let i=0;i<this.decorCache.length;i+=10){const a=this.decorCache,q=project(vp,[a[i],a[i+1],a[i+2]]);if(Math.abs(q[0])>1.08||Math.abs(q[1])>1.08)continue;if(this.mode==='cutaway'&&!this.c.valid(Math.round(a[i]),Math.round(a[i+2]),1))continue;if(!near&&a[i+3]<.12&&a[i+4]<.24&&a[i+5]<.12)continue;for(let j=0;j<10;j++)out.push(a[i+j])}return out}
 syncExterior(){const c=this.c,gl=this.gl,key=[c.surfaceW,c.surfaceD,c.profile.id,c.terrainSeed,c.d,c.n,...(c.regions?.tiles??[]).flatMap(t=>t.columns.filter(([x,z])=>!c.soil[c.id(x,z,1)]).map(([x,z])=>c.id(x,z,0)))].join(':');if(this.mode!=='surface'||this.exteriorKey===key)return;for(const ch of this.exteriorChunks){gl.deleteBuffer(ch.buffer);gl.deleteVertexArray(ch.vao)}this.exteriorChunks=[];this.exteriorKey=key;if(!c.landscape)return;for(const bounds of surfaceChunks(c)){const mesh=buildExteriorChunk(c,bounds);if(!mesh.length)continue;const buffer=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}this.exteriorChunks.push({buffer,vao,count:mesh.length/9,bounds})}}
 chunkOnScreen(b,vp){const q=[[b.x,0,b.z],[b.x+b.w,0,b.z],[b.x,0,b.z+b.d],[b.x+b.w,0,b.z+b.d]].map(p=>project(vp,p));return ![0,1].some(i=>q.every(p=>p[i]<-1.1)||q.every(p=>p[i]>1.1))}
 visible(p){return this.mode==='overview'||(this.mode==='network'?p[1]<-.6:p[1]>-.6||this.mode==='cutaway'&&p[2]>=this.cut-.35)}
 cameraBase(){const c=this.c;if(this.mode==='overview'||this.mode==='network'&&c.regions){if(this.boundsSoil!==c.soil||!this.bounds){this.bounds=cavityBounds(c);this.boundsSoil=c.soil}return this.bounds.center}return [(c.w-1)/2,this.mode==='surface'?-.30:-c.h*.46,(c.d-1)/2]}
 camera(){const c=this.c,canvas=this.canvas,aspect=canvas.width/canvas.height;const surface=this.mode==='surface';const target=this.cameraBase().map((x,i)=>x+this.pan[i]);const r=surface?Math.max(100,c.surfaceW*1.25):100,eye=[target[0]+r*Math.sin(this.yaw)*Math.cos(this.pitch),target[1]+r*Math.sin(this.pitch),target[2]-r*Math.cos(this.yaw)*Math.cos(this.pitch)];const halfH=(surface?fitSurface(c.surfaceW,c.surfaceD,this.yaw,this.pitch,aspect):(this.mode==='overview'||this.mode==='network'&&c.regions)?fitCavities(this.bounds,this.yaw,this.pitch,aspect):Math.max(c.h*.59,c.w*.55/aspect))/this.zoom;const view=lookAt(eye,target);this.cameraInfo={eye,right:[view[0],view[4],view[8]],up:[view[1],view[5],view[9]],direction:[-view[2],-view[6],-view[10]],halfW:halfH*aspect,halfH};this.vp=mul(ortho(halfH*aspect,halfH,.1,surface?Math.max(300,c.surfaceW*3):300),view);return this.vp}
 render(now,selected,selectedCell=null){
  if(this.lost||!this.c||!this.canvas.clientWidth)return;const begin=performance.now(),gl=this.gl,c=this.c;const dpr=Math.min(globalThis.devicePixelRatio||1,this.quality==='high'?2:this.quality==='low'?1:1.35);const w=Math.max(1,Math.round(this.canvas.clientWidth*dpr)),h=Math.max(1,Math.round(this.canvas.clientHeight*dpr));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}gl.viewport(0,0,w,h);this.syncTerrain();if(this.meshQuality!==this.quality){const dims=this.quality==='low'?[4,6]:this.quality==='high'?[8,12]:[6,9],mesh=sphere(...dims);gl.bindBuffer(gl.ARRAY_BUFFER,this.sphereBuffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);this.sphereCount=mesh.length/6;this.meshQuality=this.quality}if(this.follow&&selected!=null){const v=this.ants.get(selected);if(v){const {pos,grid}=this.interpolated(v,now);const next=grid[2]<.5?'surface':'overview';if(next!==this.mode){this.mode=next;this.pitch=next==='surface'?1.04:.45;this.zoom=this.focusZoom();this.pan=pos.map((x,i)=>x-this.cameraBase()[i]);this.syncTerrain()}const base=this.cameraBase(),target=pos.map((x,i)=>x-base[i]);this.pan=this.pan.map((x,i)=>mix(x,target[i],.18))}else this.follow=false}const vp=this.camera();const phase=(c.tick*c.bioMinutes/1440)%1,day=.50+.50*(c.landscape?daylight(c):Math.max(0,Math.sin(phase*Math.PI*2))),rain=c.rain??0;const light=[-.45,.78,-.42];gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const setup=(p,texture,alpha=1)=>{gl.useProgram(p.p);gl.uniformMatrix4fv(p.vp,false,vp);gl.uniform3fv(p.light,light);gl.uniform1f(p.day,day);gl.uniform1f(p.texture,texture);gl.uniform3fv(p.eye,this.cameraInfo.eye);gl.uniform1f(p.alpha,alpha);gl.uniform1f(p.cave,this.mode==='surface'?0:1)};
  this.syncExterior();const translucent=this.mode==='overview';setup(this.terrain,1,translucent?.26:1);if(translucent){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}let tris=0;for(const ch of [...this.chunks.values(),...(this.mode==='surface'?this.exteriorChunks:[])]){if(ch.bounds&&!this.chunkOnScreen(ch.bounds,vp))continue;gl.bindVertexArray(ch.vao);gl.drawArrays(gl.TRIANGLES,0,ch.count);tris+=ch.count/3}if(translucent){gl.depthMask(true);gl.disable(gl.BLEND)}
  const entrances=(this.world?.colonies??[c]).map(k=>k.entrance),surfaceCells=c.surfaceCount+c.w*c.d,decorKey=this.quality+':'+this.identity+':'+c.profile.id+':'+c.idBase+':'+c.d+':'+c.food.map(f=>f.p).join(',')+':'+(c.features??[]).map(f=>f.p).join(',')+':'+entrances.join(',');if(this.mode!=='overview'&&this.mode!=='network'&&(this.decorQuality!==decorKey||this.decorSoilRef!==c.soil)){const top=c.soil.subarray(0,surfaceCells);if(this.decorQuality!==decorKey||!this.decorSoil||top.some((v,i)=>v!==this.decorSoil[i])){this.decorCache=surfaceDecor(c,this.quality,entrances);surfaceRockInstances(this.decorCache,c,this.quality);for(const col of this.world?.colonies??[c])entranceInstances(this.decorCache,col,this.quality);this.decorQuality=decorKey;this.decorSoil=top.slice()}this.decorSoilRef=c.soil}const out=this.mode==='network'?[]:this.mode==='overview'?this.resourceCache.slice():this.visibleDecor(vp).concat(this.resourceCache),add=(p,sx,sy,sz,color,angle=0)=>out.push(...p,sx,sy,sz,angle,...color);
  const overlayKey=this.overlay+':'+this.mode+':'+this.cut+':'+c.idBase;if(this.overlayKey!==overlayKey||this.overlaySource!==c[this.overlay]){this.overlayCache=overlayInstances(c,this.overlay,this.mode,this.cut);this.overlayKey=overlayKey;this.overlaySource=c[this.overlay]}for(const v of this.overlayCache)out.push(v);
  if(this.mode==='cutaway'&&this.quality!=='low')for(let x=0;x<c.w;x++){const seed=hash(x,31,this.cut);if(seed>.12)continue;for(let y=2;y<Math.min(9,c.h);y++){const q=x+Math.round(Math.sin(y*.8+seed*10));if(q>=0&&q<c.w&&c.soil[c.id(q,this.cut,y)]&&c.soil[c.id(q,this.cut,y)]!==255)add([q,-y,this.cut-.56],.045,.43,.045,[.50,.37,.19],seed*8)}}
  if(this.mode!=='network'&&rain>.02){for(let i=0;i<Math.round(rain*(this.quality==='low'?35:100));i++){const x=this.mode==='surface'?c.minX+hash(i,19,7)*(c.surfaceW-1):hash(i,19,7)*(c.w-1),z=this.mode==='surface'?c.minZ+hash(i,17,3)*(c.surfaceD-1):hash(i,17,3)*(c.d-1),y=groundElevation(c,x,z)+2.8-((now*.002+hash(i,6,5)*4)%3.3);add([x,y,z],.025,.25,.025,[.42,.62,.76])}}
  const carried=new Set([...this.ants.values()].map(v=>v.a.carryingBrood).filter(id=>id!=null));
  rootInstances(out,c,this.mode,this.cut,this.quality);
  for(const col of this.world?.colonies??[c]){
   const entrance=worldPosition(col,col.entrance);if(this.mode!=='network')add([entrance[0],-.46,entrance[2]],.62,.07,.62,this.mode==='overview'?[.35,.76,.55]:[.18,.13,.08]);
   for(const g of col.gardens){if(g.biomass<=.01)continue;const p=worldPosition(col,g.p);if(!this.visible(p))continue;gardenInstances(out,col,g,this.quality)}
   for(const g of col.granaries){const p=worldPosition(col,g.p);if(this.visible(p)&&g.amount>.01)granaryInstances(out,col,g,this.quality)}
   for(const b of col.brood){if(carried.has(b.id))continue;const p=worldPosition(col,b.p);if(!this.visible(p))continue;broodInstances(out,col,b,this.quality)}
  }
  if(this.trace&&selected!=null){const v=this.ants.get(selected);if(v){for(const [path,color] of [[v.a.memory,[.25,.83,.88]],[v.a.route,[.92,.67,.23]],[v.a.recentPositions,[.92,.92,.86]]]){for(const p of path??[]){const pos=worldPosition(c,p);if(!this.visible(pos))continue;add([pos[0],pos[1]-.15,pos[2]],.065,.045,.065,color)}}}}
  if(selectedCell!=null){const p=worldPosition(c,selectedCell);if(this.visible(p))add([p[0],p[1]-.22,p[2]],.47,.04,.47,[.25,.87,.88])}
  const shadows=[];this.visibleAnts=[];for(const v of this.ants.values()){const pos=this.interpolated(v,now);if(!this.visible(pos.pos)&&!(this.follow&&v.a.id===selected))continue;const screen=project(vp,pos.pos);if(v.a.id!==selected&&(Math.abs(screen[0])>1.13||Math.abs(screen[1])>1.13))continue;const event=this.showInteractions?this.interactions.get(v.a.id):null;const pose=interactionPose(c,v.a,pos,event,now);if(event&&now-event.start>450)this.interactions.delete(v.a.id);if(pose.event&&this.quality!=='low')interactionInstances(out,c,pose.event,now);const close=this.mode==='surface'&&this.c.landscape?this.cameraInfo.halfH<20||v.a.id===selected:this.zoom>=2.5||v.a.id===selected;const detail=this.c.landscape&&this.mode==='surface'&&!close?'low':this.quality==='high'&&close?'high':this.quality==='high'?'medium':this.quality;antInstances(out,v.a,pose,v.species,now,detail,v.a.id===selected,this.taskColors,this.world?colonyTints[Math.floor(v.a.id/1000000)]:null);if(this.quality!=='low'&&this.mode!=='overview'){const [x,z,y]=c.xyz(v.a.p),floor=y===0||y<c.h-1&&c.soil[c.id(x,z,y+1)];if(floor){const s=(v.a.queen?1.25:v.a.size)*.40;shadows.push(pos.pos[0],y===0?-.48+groundElevation(c,pos.pos[0],pos.pos[2]):-y-.48,pos.pos[2],s*1.3,.018,s*.73,pos.angle,.025,.018,.010)}}this.visibleAnts.push({id:v.a.id,p:pos.pos,a:v.a})}
  gl.bindVertexArray(this.sphereVAO);gl.bindBuffer(gl.ARRAY_BUFFER,this.instanceBuffer);if(shadows.length){setup(this.inst,0,.36);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(shadows),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,this.sphereCount,shadows.length/10);gl.depthMask(true);gl.disable(gl.BLEND)}setup(this.inst,0);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,this.sphereCount,out.length/10);gl.bindVertexArray(null);
  this.annotationLayer.draw({visible:this.visibleAnts,isVisible:p=>this.visible(p)&&!occludedBySoil(c,this.cameraInfo,p,this.mode,this.cut),tracker:this.annotations,now,selected,project:p=>project(vp,p),showEvents:this.showEvents,showStatus:this.showStatus,zoom:this.zoom});
  this.metrics.frames++;this.metrics.cpuMs+=performance.now()-begin;this.metrics.instances=out.length/10;this.metrics.triangles=tris+(this.metrics.instances+shadows.length/10)*this.sphereCount/3;this.frameTime=now;
 }
 pick(x,y){if(!this.vp)return;const r=this.canvas.getBoundingClientRect();const px=(x-r.left)/r.width*2-1,py=1-(y-r.top)/r.height*2;let best=null,score=Infinity;for(const a of this.visibleAnts??[]){const q=project(this.vp,a.p),dist=Math.hypot((q[0]-px)*r.width/2,(q[1]-py)*r.height/2);if(dist<18&&!occludedBySoil(this.c,this.cameraInfo,a.p,this.mode,this.cut)){const rank=dist+Math.max(0,q[2]+1)*3;if(rank<score){best=a;score=rank}}}const cell=this.mode==='overview'&&best?this.ants.get(best.id)?.a.p??null:planeCell(this.c,this.cameraInfo,px,py,this.mode,this.cut);this.onPick({id:best?.id??null,cell})}
 takeMetrics(){const m={...this.metrics,avgCpuMs:this.metrics.cpuMs/Math.max(1,this.metrics.frames)};this.metrics.frames=0;this.metrics.cpuMs=0;return m}
}
