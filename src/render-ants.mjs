import {hash,mix} from './render-math.mjs';
const palette={lasius:[.30,.23,.15],harvester:[.64,.22,.12],pheidole:[.48,.25,.13],atta:[.47,.18,.10],rock:[.55,.35,.17],honeypot:[.73,.42,.14],fire:[.66,.20,.095],custom:[.33,.22,.13]};
// Visual proportions are stylized species cues, not taxonomic measurements.
const shapes={lasius:[1,.96,1],harvester:[1.05,1.12,1.12],pheidole:[.88,1.30,.96],atta:[.92,1.24,1.05],rock:[.82,.88,.95],honeypot:[1.18,.90,1.17],fire:[.94,1.06,1.12],custom:[1,1,1]};
const roles={forage:[.9,.72,.25],nurse:[.52,.78,.56],dig:[.81,.49,.25],clean:[.68,.55,.86],rest:[.55,.67,.79],queen:[.95,.78,.40],idle:[.65,.65,.60]};
export function worldPosition(c,p){const [x,z,y]=c.xyz(p);return [x,y===0?-.26:-y-.23,z]}
export function antColor(id){return palette[id]??palette.custom}
export function antInstances(out,a,position,species,time,quality,selected,taskColors=false){
 const [x,y,z]=position.pos,angle=position.angle,s=(a.queen?1.25:a.size)*.40,base=taskColors?(roles[a.task]??roles.idle):antColor(species);
 const [abdomen,head,length]=shapes[species]??shapes.custom;
 const tint=base.map((v,i)=>mix(v,[.75,.30,.24][i],Math.min(.48,a.infection*.48)));
 const body=(lx,ly,lz,sx,sy,sz,yaw=0,color=tint)=>{const co=Math.cos(angle),si=Math.sin(angle);out.push(x+(lx*length*co-lz*si)*s,y+ly*s,z+(lx*length*si+lz*co)*s,sx*s,sy*s,sz*s,angle+yaw,...color)};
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
 if(selected)body(0,-.29,0,1.4,.045,.78,0,[.19,.85,.88]);
}
export function resourceInstances(c,out){
 const add=(x,y,z,sx,sy,sz,angle,color)=>out.push(x,y,z,sx,sy,sz,angle,...color);
 for(let z=0;z<c.d;z++)for(let x=0;x<c.w;x++){
  const r=hash(x,0,z);if(r>.18||c.soil[c.id(x,z,0)]||c.entrance===c.id(x,z,0))continue;
  const h=.19+r*1.5;add(x,-.42+h*.55,z,.07,h,.07,r*12,[.23,.43,.12]);add(x+.13,-.28,z,.19,.045,.09,r*23,[.29,.49,.15]);if(r<.035)for(let i=0;i<3;i++)add(x+Math.cos(i*2.1)*.16,-.16+h*.25,z+Math.sin(i*2.1)*.16,.17,.045,.10,i*2.1,[.34,.56,.19]);
 }
 for(let z=0;z<c.d;z++)for(let x=0;x<c.w;x++){const p=c.id(x,z,0),m=c.mound[p];if(m>0){const r=Math.min(.75,.16+Math.sqrt(m)*.08);add(x,-.43+r*.20,z,r,r*.30,r,.3,[.52,.36,.20])}}
 for(const f of c.food){if(f.amount<=.01&&!f.aphids)continue;const [x,z]=c.xyz(f.p),r=Math.min(.62,.17+Math.sqrt(f.amount)*.048);
  const color={sugar:[.91,.72,.24],protein:[.60,.26,.14],insects:[.35,.20,.12],aphids:[.40,.74,.19],seeds:[.74,.54,.30],leaves:[.23,.55,.13]}[f.type]??[.7,.6,.3];
  for(let i=0;i<3;i++)add(x+(i-1)*r*.60,-.32,z+Math.sin(i*2)*r*.4,r*.60,r*.35,f.type==='leaves'?r:r*.48,i*2,color);
 }
 for(const p of c.predators){const [x,z]=c.xyz(p.p);add(x,-.18,z,.68,.28,.39,.4,[.54,.11,.08]);add(x+.61,-.16,z,.30,.22,.25,0,[.32,.09,.07])}
}
