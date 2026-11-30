import {canopyNeighbors,seasonalGrowth} from './landscape-networks.mjs';
import {groundElevation} from './surface-relief.mjs';
import {hash,mix} from './render-math.mjs';
const palette={lasius:[.30,.23,.15],harvester:[.64,.22,.12],pheidole:[.48,.25,.13],atta:[.47,.18,.10],rock:[.55,.35,.17],honeypot:[.73,.42,.14],fire:[.66,.20,.095],custom:[.33,.22,.13]};
// Visual proportions are stylized species cues, not taxonomic measurements.
const shapes={lasius:[1,.96,1],harvester:[1.05,1.12,1.12],pheidole:[.88,1.30,.96],atta:[.92,1.24,1.05],rock:[.82,.88,.95],honeypot:[1.18,.90,1.17],fire:[.94,1.06,1.12],custom:[1,1,1]};
const roles={forage:[.9,.72,.25],nurse:[.52,.78,.56],dig:[.81,.49,.25],clean:[.68,.55,.86],rest:[.55,.67,.79],queen:[.95,.78,.40],idle:[.65,.65,.60]};
export function worldPosition(c,p){const [x,z,y]=c.xyz(p);return [x,y===0?-.26+groundElevation(c,x,z):-y-.23,z]}
export function antColor(id){return palette[id]??palette.custom}
export function antInstances(out,a,position,species,time,quality,selected,taskColors=false,colonyColor=null){
 const [x,y,z]=position.pos,angle=position.angle,s=(a.queen?1.25:a.size)*.40,base=taskColors?(roles[a.task]??roles.idle):antColor(species);
 const [abdomen,head,length]=shapes[species]??shapes.custom;
 const tint=base.map((v,i)=>mix(v,[.75,.30,.24][i],Math.min(.48,a.infection*.48)));
 const body=(lx,ly,lz,sx,sy,sz,yaw=0,color=tint)=>{const co=Math.cos(angle),si=Math.sin(angle),climb=position.climbing===false?0:Math.min(1,(position.lift??0)*4),along=lx*length*(1-climb)-ly*climb,up=ly*(1-climb)+lx*length*climb;out.push(x+(along*co-lz*si)*s+.13*climb,y+up*s,z+(along*si+lz*co)*s,mix(sx,sy,climb)*s,mix(sy,sx,climb)*s,sz*s,angle+yaw,...color)};
 body(-.72,0,0,a.replete?1.02:a.queen?.86:.56*abdomen,a.replete?.72:.39,a.replete?.68:.40,0,a.replete?[.83,.55,.16]:tint);
 body(0,0,0,.39,.30,.29);body(.56,.03,0,a.size>1.4&&!a.queen?.53*head:.39*head,.34,.35*head);
 if(quality!=='low'||selected){
  const gait=position.moving?Math.sin(time*.018+a.id*1.7):0,activity=position.event?Math.sin(time*.035+a.id)*1.7:a.task==='clean'||a.task==='nurse'?Math.sin(time*.009+a.id)*.45:0;
  for(let i=0;i<3;i++)for(const side of [-1,1]){
   const f=(i-1)*.40,phase=gait*(i%2?1:-1)*side;
   if(quality==='high'){const sweep=.38-i*.36+phase*.38;body(f+phase*.11,-.10,side*.32,.07,.065,.34,side*sweep,tint.map(v=>v*.76));body(f+phase*.22+Math.sin(sweep)*.18,-.28,side*.74,.045,.055,.32,side*(sweep*.65+phase*.17),tint.map(v=>v*.62));body(f+phase*.25,-.37,side*.97,.034,.035,.12,side*sweep,tint.map(v=>v*.57))}else body(f+phase*.10,-.14,side*.45,.07,.085,.50,side*(.38-i*.36+phase*.38),tint.map(v=>v*.72));
  }
  for(const side of [-1,1]){body(.99,.06,side*.31,.06,.07,.40,side*(.95+.13*Math.sin(time*.006+a.id)+activity*.16),tint.map(v=>v*.75));if(quality==='high'){body(.94,-.045,side*.17,.18,.065,.065,side*.48,tint.map(v=>v*.65));if(species==='atta')body(-.10,.32,side*.17,.075,.18,.075,0,tint.map(v=>v*.8))}}
  if(quality==='high'){body(-.35,-.025,0,.11,.15,.16);for(const side of [-1,1])body(.58,.13,side*.26,.12,.12,.095,0,[.085,.055,.035]);if(['pheidole','fire','harvester'].includes(species))body(-.49,-.01,0,.12,.14,.14)}
 }
 if(a.carryingBrood!=null)body(1.05,.17,0,.23,.15,.13,.2,[.96,.88,.70]);
 if(a.material||a.cargo){const leaf=a.material?.type==='leaves',fungus=a.material?.type==='fungus';body(1.04,.18,0,leaf?.52:.36,leaf?.065:.26,leaf?.35:.32,.2,leaf?[.24,.62,.12]:fungus?[.78,.87,.64]:a.cargo==='infectedWaste'?[.58,.39,.64]:[.72,.48,.21]);if(leaf&&quality==='high')body(1.02,.25,0,.43,.024,.028,.2,[.51,.73,.28]);if(fungus&&quality==='high')for(let i=0;i<3;i++)body(1.04+(i-1)*.13,.34,(i-1)*.12,.13,.11,.12,i,[.84,.87,.67])}
 if(colonyColor)body(-.72,.37,0,.20,.065,.24,0,colonyColor);
 if(selected)body(0,-.29,0,1.4,.045,.78,0,[.19,.85,.88]);
}
export function resourceInstances(c,out,quality='medium'){
 let lift=0;const add=(x,y,z,sx,sy,sz,angle,color)=>out.push(x,y+groundElevation(c,x,z)+lift,z,sx,sy,sz,angle,...color);
 const features=new Map((c.features??[]).map(f=>[f.p,f]));
 for(const f of features.values()){const [x,z]=c.xyz(f.p);if(f.kind==='plant'){const h=f.size,leaf=f.health*(.45+.55*seasonalGrowth(c)),green=[.22+.25*(1-leaf),.27+.39*leaf,.12];add(x,-.49+h*.5,z,.085,h*.5,.085,0,[.29,.38,.16]);for(let k=0;k<(quality==='low'?3:6);k++){const u=k*2.4,y=-.49+h*(.35+.65*(k+1)/6);add(x+Math.cos(u)*.28,y,z+Math.sin(u)*.28,.42,.055,.22,u,green)}add(x,-.49+h,z,.23,.12,.23,0,green)}else if(f.kind==='branch'){for(const q of canopyNeighbors(c,f.p,p=>features.get(p))){if(features.get(q)?.kind==='branch'&&q<f.p)continue;const [xx,zz]=c.xyz(q),h=features.get(q).size,dy=(groundElevation(c,x,z)+f.size+groundElevation(c,xx,zz)+h)/2-groundElevation(c,(x+xx)/2,(z+zz)/2);add((x+xx)/2,-.49+dy,(z+zz)/2,.57,.09,.12,Math.atan2(zz-z,xx-x),[.36,.25,.13])}add(x,-.49+f.size,z,.22,.075,.22,0,[.34,.46,.16])}else if(f.kind==='log'){add(x,-.23,z,.62,.27,.32,.4,[.38-.13*f.decay,.24,.13]);add(x+.48,-.23,z,.15,.22,.24,.4,[.55,.37,.18]);for(let k=0;k<3;k++)add(x-.38+k*.3,-.01,z+.08,.16,.045,.11,k,[.26,.38,.18])}else {add(x,-.48,z,.57,.035,.48,0,[.26,.21,.14]);if(f.water>.001){const r=.16+.39*Math.sqrt(f.water/4);add(x,-.445,z,r,.028,r*.84,0,[.23,.49,.66]);add(x-r*.2,-.417,z-r*.1,r*.45,.009,r*.12,0,[.51,.72,.82])}}}
 for(let p=0;p<c.surfaceCount;p++){const [x,z]=c.xyz(p),m=c.mound[p];if(m>0){const r=Math.min(.75,.16+Math.sqrt(m)*.08);add(x,-.43+r*.20,z,r,r*.30,r,.3,[.52,.36,.20])}}
 for(const f of c.food){if(f.amount<=.01&&!f.aphids)continue;lift=f.elevated?(features.get(f.p)?.size??0):0;const [x,z]=c.xyz(f.p),r=Math.min(.62,.17+Math.sqrt(f.amount)*.048);
  const color={sugar:[.91,.72,.24],protein:[.60,.26,.14],insects:[.35,.20,.12],aphids:[.40,.74,.19],seeds:[.74,.54,.30],leaves:[.23,.55,.13]}[f.type]??[.7,.6,.3];
  const n=quality==='low'?2:5;
  // Resource-linked landmarks: visual geometry follows actual source locations and stocks.
  // Keep the central collection spot clear of taller stems.
  if(!f.elevated&&(f.type==='sugar'||f.type==='leaves'||f.type==='aphids')){
   const stemCount=quality==='low'?1:3;
   for(let k=0;k<stemCount;k++){const u=hash(f.p,k,64)*6.283,xx=x+Math.cos(u)*.53,zz=z+Math.sin(u)*.53,h=.28+r*(.9+hash(f.p,k,65)*.6);
    add(xx,-.49+h*.5,zz,.035,h*.5,.035,0,[.23,.43,.14]);
    add(xx+Math.cos(u)*.18,-.49+h*.63,zz+Math.sin(u)*.18,.27,.055,.12,u,[.24,.53,.16]);
    if(f.type==='sugar'){const cy=-.49+h;for(let j=0;j<(quality==='low'?3:6);j++){const v=j*1.047;add(xx+Math.cos(v)*.13,cy,zz+Math.sin(v)*.13,.11,.038,.07,v,[.90,.78,.45])}add(xx,cy+.025,zz,.095,.055,.095,0,[.93,.65,.15])}
    else add(xx,-.49+h,zz,.26,.055,.12,u+1,[.31,.60,.20]);
   }
  }
  if(f.type==='aphids'){add(x,-.12,z,.055,.34,.055,0,[.27,.46,.17]);for(let i=0;i<n;i++){const u=i*2.4;add(x+Math.cos(u)*r*.55,-.04+i*.04,z+Math.sin(u)*r*.55,.12,.04,.07,u,[.31,.59,.17]);add(x+Math.cos(u)*r*.55,.005+i*.04,z+Math.sin(u)*r*.55,.065,.045,.04,u,color)}}else if(f.type==='insects'||f.type==='protein'){add(x,-.29,z,r,.22,r*.50,.2,color);add(x+r*.65,-.22,z,.18,.13,.14,.2,[.36,.23,.15]);if(quality!=='low')for(let k=0;k<3;k++)for(const side of [-1,1])add(x+(k-1)*r*.45,-.37,z+side*r*.56,.05,.04,r*.40,side*(.5-k*.4),color)}else for(let i=0;i<n;i++){const u=i*2.4,offset=r*.52*Math.sqrt((i+.5)/n);add(x+Math.cos(u)*offset,-.36+Math.min(.2,r*.25),z+Math.sin(u)*offset,f.type==='leaves'?r*.68:r*.38,f.type==='leaves'?.035:r*.26,f.type==='leaves'?r*.34:r*.24,u,color)}
 }
 lift=0;for(const f of c.runoff??[]){const [x,z]=c.xyz(f.p);if(f.water>.008){const r=Math.min(.53,.14+Math.sqrt(f.water)*.25);add(x,-.47+Math.min(.3,f.water*.08),z,r,.025,r,0,[.23,.49,.66])}}
 for(const b of c.wildlife??[]){lift=b.elevated?(c.features?.find(f=>f.p===b.p)?.size??0):0;const [x,z]=c.xyz(b.p),size=(b.kind==='phoridPupa'?.10:b.kind==='phorid'?.14:b.kind==='springtail'?.12:b.kind==='beetle'?.3:b.kind==='grasshopper'?.5:.38)*({egg:.25,juvenile:.62,pupa:.45}[b.stage]??1),color=b.kind==='phoridPupa'?[.62,.42,.25]:b.kind==='phorid'?[.51,.24,.65]:b.kind==='springtail'?[.79,.76,.63]:b.kind==='beetle'?[.22,.24,.18]:b.kind==='ladybird'?[.85,.18,.11]:b.kind==='spider'?[.22,.16,.12]:b.kind==='grasshopper'?[.27,.65,.12]:[.38,.48,.19],angle=hash(b.id,c.tick,11)*6.28;add(x,-.37,z,size,size*.46,size*.55,angle,color);add(x+size*.7*Math.cos(angle),-.35,z+size*.7*Math.sin(angle),size*.38,size*.34,size*.35,angle,color);if(quality!=='low'&&b.kind!=='phoridPupa'&&!['egg','pupa'].includes(b.stage))for(let i=0;i<(b.kind==='spider'?4:3);i++)for(const side of [-1,1])add(x+(i-1)*size*.5,-.44,z+side*size*.52,.04,.025,size*.55,angle+side*.45,color)}
 lift=0;for(const p of c.predators){const [x,z]=c.xyz(p.p);add(x,-.18,z,.68,.28,.39,.4,[.54,.11,.08]);add(x+.61,-.16,z,.30,.22,.25,0,[.32,.09,.07])}
}
