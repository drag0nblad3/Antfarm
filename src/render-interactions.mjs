import {worldPosition} from './render-ants.mjs';
import {mix} from './render-math.mjs';
const colors={share:[.94,.74,.32],feedBrood:[.94,.88,.62],groom:[.72,.85,.68],dig:[.74,.48,.24],harvest:[.84,.77,.40],garden:[.64,.81,.44],tandem:[.41,.81,.88],fight:[.93,.34,.20]};
// Events are emitted by actual simulation actions, not inferred from task names.
// Very old or spatially inconsistent events are ignored (especially during fast-forward).
export function interactionPose(c,a,pos,event,now){
 if(!event||now-event.start>450||c.dist(a.p,event.from)>1||c.dist(event.from,event.to)>1||pos.moving)return pos;
 const target=worldPosition(c,event.to),dx=target[0]-pos.pos[0],dz=target[2]-pos.pos[2];
 if(Math.hypot(dx,dz)<.05)return {...pos,event};
 const yaw=Math.atan2(dz,dx),d=Math.atan2(Math.sin(yaw-pos.angle),Math.cos(yaw-pos.angle)),t=Math.sin(Math.PI*Math.min(1,(now-event.start)/450));
 return {...pos,angle:pos.angle+d*t*.85,event};
}
export function interactionInstances(out,c,e,now){
 const t=Math.max(0,Math.min(1,(now-e.start)/450)),a=worldPosition(c,e.from),b=worldPosition(c,e.to),color=colors[e.kind];
 if(!color||t>=1)return;
 const p=a.map((v,i)=>mix(v,b[i],.3+.4*t)),r=.06+.04*Math.sin(t*Math.PI);
 if(e.kind==='dig'){for(let i=0;i<3;i++)out.push(p[0]+Math.sin(i*2+t*4)*.16,p[1]+t*.22,p[2]+Math.cos(i*2)*.16,r,.06,r,i,...color)}
 else if(e.kind==='share'||e.kind==='feedBrood'||e.kind==='garden')out.push(p[0],p[1]+.08,p[2],r,r,r,0,...color);
 else if(e.kind==='groom'||e.kind==='fight'||e.kind==='tandem')out.push(p[0],p[1]+.18,p[2],r*.65,.035,r*.65,0,...color);
}
