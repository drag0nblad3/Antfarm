import {hash} from './render-math.mjs';
import {worldPosition} from './render-ants.mjs';
const add=(out,p,s,color,yaw=0)=>out.push(...p,...s,yaw,...color);
// Decorative plants are deterministic and do not contribute food, water or obstacles.
// The position of an actual food source or entrance is never obscured by tall decor.
export function surfaceDecor(c,quality='medium'){
 const out=[],arid=!!c.profile.settings.arid,tropical=!!c.profile.settings.fungus,low=quality==='low',high=quality==='high';
 const forbidden=new Set([c.entrance,...c.food.map(f=>f.p)]);
 const seed=(c.seed??0)%65521;
 for(let z=0;z<c.d;z++)for(let x=0;x<c.w;x++){
  const p=c.id(x,z,0),r=hash(x+seed,12,z),patch=hash(Math.floor(x/4)+seed,18,Math.floor(z/3));
  if(c.soil[p]||forbidden.has(p)||!c.soil[c.id(x,z,1)]||r>(arid?.10:tropical?.27:.18)*(patch>.35?1.5:.50))continue;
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
 return out;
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
