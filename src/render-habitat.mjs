import {groundElevation} from './surface-relief.mjs';
import {hash} from './render-math.mjs';
import {worldPosition} from './render-ants.mjs';
const add=(out,p,s,color,yaw=0)=>out.push(...p,...s,yaw,...color);
// Decorative plants are deterministic and do not contribute food, water or obstacles.
// The position of an actual food source or entrance is never obscured by tall decor.
export function surfaceDecor(c,quality='medium',entrances=[c.entrance]){
 const out=[],arid=!!c.profile.settings.arid,tropical=!!c.profile.settings.fungus,low=quality==='low',high=quality==='high';
 const forbidden=new Set([...entrances,...c.food.map(f=>f.p),...(c.features??[]).map(f=>f.p)]);
 const seed=(c.seed??0)%65521;
 const scatterStep=c.landscape&&low?3:c.landscape?2:1;
 for(let z=c.minZ;z<c.minZ+c.surfaceD;z+=scatterStep)for(let x=c.minX;x<c.minX+c.surfaceW;x+=scatterStep){
  const p=c.id(x,z,0),r=hash(x+seed,12,z),patch=hash(Math.floor(x/4)+seed,18,Math.floor(z/3));
  if(c.soil[p]||forbidden.has(p)||(c.valid(x,z,1)&&!c.soil[c.id(x,z,1)])||r>(arid?.10:tropical?.27:.18)*(patch>.35?1.5:.50))continue;
  const ox=(hash(x,21,z)-.5)*.5,oz=(hash(x,22,z)-.5)*.5,xx=x+ox,zz=z+oz,y=-.46,rot=r*67;
  if(r<.026){ // rounded weathered pebble cluster
   const s=.13+hash(x,16,z)*.15;add(out,[xx,y+s*.34,zz],[s,s*.56,s*.78],[.42,.42,.37],rot);
   if(!low)add(out,[xx+.24,y+.06,zz-.13],[.13,.08,.10],[.54,.48,.40],rot+1);
  }else if(arid&&r<.072){ // dry leaf litter and short ochre tufts
   add(out,[xx,y+.035,zz],[.22,.035,.09],[.65,.44,.19],rot);
   if(!low)add(out,[xx+.13,y+.09,zz],[.045,.14,.045],[.51,.44,.20],rot);
  }else if(!arid&&r<.065){ // clover and broadleaf clusters
   const h=.22+hash(x,19,z)*.25;add(out,[xx,y+h*.55,zz],[.027,h*.55,.027],[.25,.43,.15]);
   for(let k=0;k<(low?2:3);k++){const u=rot+k*2.1;add(out,[xx+Math.cos(u)*.13,y+h,zz+Math.sin(u)*.13],[.15,.040,.085],[.28+.04*k,.49+.035*k,.16],u)}
   if(high&&hash(x,31,z)>.77)for(let k=0;k<5;k++){const u=k*1.257;add(out,[xx+Math.cos(u)*.085,y+h+.08,zz+Math.sin(u)*.085],[.07,.035,.05],[.85,.78,.49],u)}
  }else{
   const h=.16+hash(x,24,z)*(tropical?.65:.35),n=low?1:3;
   for(let k=0;k<n;k++){const u=rot+k*2.4;add(out,[xx+Math.cos(u)*.10,y+h*.49,zz+Math.sin(u)*.10],[.055,h*.51,.035],[arid?.38:.19,arid?.42:.37+patch*.16,.12],u)}
   if(tropical&&!low)add(out,[xx+.07,y+h*.8,zz],[.26,.045,.10],[.29,.52,.15],rot);
  }
 }
 // Larger three-dimensional landmarks, sparse enough that the tiny ants remain visible.
 const protectedSites=[...forbidden].map(p=>c.xyz(p));
 const safe=(x,z,r=2)=>protectedSites.every(([a,b])=>Math.hypot(x-a,z-b)>r);
 const landmarkStep=c.landscape&&low?8:c.landscape?6:4;
 for(let z=c.minZ+2;z<c.minZ+c.surfaceD-2;z+=landmarkStep)for(let x=c.minX+2;x<c.minX+c.surfaceW-2;x+=landmarkStep){
  const r=hash(x+seed,81,z),p=c.id(x,z,0);
  if(r>.46||c.soil[p]||(c.valid(x,z,1)&&!c.soil[c.id(x,z,1)])||!safe(x,z,2.8))continue;
  const u=hash(x+seed,82,z)*Math.PI*2,sc=.65+hash(x+seed,83,z)*.65,y=-.49;
  if(r<.13){ // layered boulders, lichen and gravel
   const rock=[.39,.40,.36],s=sc*.65;
   add(out,[x,y+s*.42,z],[s,s*.58,s*.78],rock,u);
   add(out,[x+s*.56,y+s*.19,z-s*.39],[s*.47,s*.31,s*.36],[.46,.45,.39],u+1);
   if(!low){add(out,[x-s*.23,y+s*.73,z],[s*.31,s*.055,s*.27],arid?[.55,.51,.34]:[.43,.53,.26],u);add(out,[x-s*.55,y+.09,z+s*.3],[.13,.10,.15],[.51,.48,.43])}
  }else if(r<.24){ // fallen woody debris, exposed grain and branch knots
   const L=1.05*sc,dx=Math.cos(u),dz=Math.sin(u);
   add(out,[x,y+.19*sc,z],[L,.22*sc,.24*sc],[.30,.21,.12],u);
   add(out,[x+dx*L*.88,y+.19*sc,z+dz*L*.88],[.11*sc,.17*sc,.19*sc],[.62,.44,.23],u);
   if(!low){for(const side of [-1,1])add(out,[x+dx*.25+dz*side*.25,y+.25,z+dz*.25-dx*side*.25],[.43*sc,.09,.08],[.38,.26,.14],u+side*.8)}
  }else if(!arid&&r<.32){ // mushrooms, varying stems and domed caps
   for(let k=0;k<(low?1:3);k++){const a=u+k*2.4,h=sc*(.40+.19*hash(x,k,z)),xx=x+.32*Math.cos(a),zz=z+.32*Math.sin(a);
    add(out,[xx,y+h*.5,zz],[.065,h*.5,.065],[.76,.68,.50]);add(out,[xx,y+h,zz],[h*.53,.15*sc,h*.49],[.61,.31,.20],a);
    if(!low)add(out,[xx,y+h-.06,zz],[h*.45,.045,h*.42],[.83,.73,.53],a);
   }
  }else{ // taller clusters of native-looking plants; decorative only
   const h=sc*(arid?.6:tropical?1.8:1.15),n=low?3:6;
   for(let k=0;k<n;k++){const a=u+k*2.399,hh=h*(.55+.45*hash(x,k+90,z)),xx=x+Math.cos(a)*.16,zz=z+Math.sin(a)*.16;
    add(out,[xx,y+hh*.49,zz],[.035,hh*.50,.035],arid?[.51,.45,.22]:[.24,.43,.14]);
    const color=arid?[.58,.51,.26]:[.25+.03*(k%3),.49+.04*(k%3),.15];
    add(out,[xx+Math.cos(a)*.22*sc,y+hh*.79,zz+Math.sin(a)*.22*sc],[sc*(tropical?.45:.29),.065*sc,sc*.11],color,a);
    if(!low)add(out,[xx-Math.cos(a)*.16*sc,y+hh*.48,zz-Math.sin(a)*.16*sc],[sc*.24,.04,sc*.10],color,a+Math.PI);
   }
  }
 }
 if(c.landscape)for(let i=0;i<out.length;i+=10)out[i+1]+=groundElevation(c,out[i],out[i+2]);
 return out;
}
export function entranceInstances(out,c,quality){
 const [x,z]=c.xyz(c.entrance),y=-.49,n=quality==='low'?8:16;
 // Low broken ring of soil at the lip. Do not fill the actual opening.
 for(let i=0;i<n;i++){const a=i*2*Math.PI/n,r=.69+.08*hash(c.entrance,i,13),s=.16+.09*hash(c.entrance,i,16);
  add(out,[x+Math.cos(a)*r,y+.055,z+Math.sin(a)*r],[s,.09,s*.76],[.43+.09*hash(i,9,c.entrance),.28,.13],a)}
}
// Actual user-placed obstacles retain their lattice collision footprint.
export function surfaceRockInstances(out,c,quality){
 for(let p=0;p<c.surfaceCount;p++){if(!c.soil[p])continue;const [x,z]=c.xyz(p),r=hash(x,c.seed??0,z),ground=groundElevation(c,x,z);
  add(out,[x,-.03+ground,z],[.48,.47,.47],[.43+r*.08,.45+r*.05,.41+r*.05],r*6);
  if(quality!=='low')add(out,[x-.15,.06+ground,z+.13],[.29,.34,.28],[.50,.49,.43],r*9);
 }
}
// Object geometry is tied to actual quantities and locations, rather than generic colored balls.
export function gardenInstances(out,c,g,quality){
 const p=worldPosition(c,g.p),r=Math.min(.46,.12+Math.sqrt(g.biomass)*.036),n=quality==='low'?3:Math.min(12,4+Math.floor(g.biomass/8));
 add(out,[p[0],p[1]-.18,p[2]],[r,.075,r],[.48,.34,.17]);
 for(let i=0;i<n;i++){
  const theta=i*2.399,rad=r*Math.sqrt((i+.5)/n)*.76,s=r*(.29+.12*hash(g.p,i,5)),t=g.health;
  add(out,[p[0]+Math.cos(theta)*rad,p[1]-.13+s*.43,p[2]+Math.sin(theta)*rad],[s,s*.80,s*.85],[.49+.35*t,.48+.32*t,.29+.30*t],theta);
  if(quality==='high'&&i%2===0)add(out,[p[0]+Math.cos(theta)*rad,p[1]+s*.22,p[2]+Math.sin(theta)*rad],[s*.55,s*.46,s*.49],[.78,.80,.65],theta+1);
 }
 const leaves=Math.min(quality==='low'?2:6,Math.ceil(Math.sqrt(Math.max(0,g.substrate))));
 for(let i=0;i<leaves;i++){const u=i*2.4;add(out,[p[0]+Math.cos(u)*r*.82,p[1]-.13,p[2]+Math.sin(u)*r*.82],[.12,.026,.065],[.31,.52,.17],u)}
}
export function granaryInstances(out,c,g,quality){
 const p=worldPosition(c,g.p),count=Math.min(quality==='low'?4:quality==='high'?20:10,Math.max(1,Math.ceil(Math.sqrt(g.amount)*2)));
 for(let i=0;i<count;i++){const u=i*2.399,r=.36*Math.sqrt((i+.5)/count),s=.06+hash(g.p,i,11)*.035;add(out,[p[0]+Math.cos(u)*r,p[1]-.18+(i%3)*.025,p[2]+Math.sin(u)*r],[s*1.55,s*.65,s],[.68+hash(i,g.p,1)*.18,.43+hash(i,g.p,2)*.13,.21],u)}
}
export function broodInstances(out,c,b,quality){
 const p=worldPosition(c,b.p),u=hash(b.id,0,0)*6.283,rad=.28*Math.sqrt(hash(b.id,1,0));
 p[0]+=Math.cos(u)*rad;p[2]+=Math.sin(u)*rad;p[1]-=.13;
 if(b.stage==='egg'){add(out,p,[.085,.062,.048],[.97,.94,.78],u);return}
 if(b.stage==='pupa'){add(out,p,[.18,.09,.085],[.78,.57,.41],u);if(quality!=='low')add(out,[p[0]+Math.cos(u)*.08,p[1]+.018,p[2]+Math.sin(u)*.08],[.075,.06,.07],[.69,.48,.35],u);return}
 const n=quality==='low'?1:3,scale=.75+.25*Math.max(0,Math.min(1,b.nutrition));
 for(let i=0;i<n;i++){const offset=(i-(n-1)/2)*.095;add(out,[p[0]+Math.cos(u)*offset,p[1]+.015*Math.sin(i),p[2]+Math.sin(u)*offset],[.093*scale,.074*scale,.078*scale],[.91-.025*i,.84-.025*i,.64],u)}
}

// Roots are inferred from the same plants that influence soil resistance.
export function rootInstances(out,c,mode,cut,quality){
 if(mode==='surface'||mode==='network')return;
 for(const f of c.features??[]){if(f.kind!=='plant')continue;const [x,z]=c.xyz(f.p);for(let y=1;y<=Math.ceil(f.size*2);y++){if(!c.valid(x,z,y)||mode==='cutaway'&&z<cut)continue;const p=c.id(x,z,y);if(mode==='overview'&&c.soil[p]&&c.neighbors(p).every(q=>c.soil[q]))continue;add(out,[x,-y+.1,z],[.07+(1-y/8)*.09,.52,.08],[.43,.29,.13]);if(quality!=='low'&&y%2===0)add(out,[x+.21,-y+.1,z],[.29,.06,.07],[.45,.30,.14],y*1.7)}}
}
