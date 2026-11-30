// Pure annotation policy; no changes to simulation decisions or random streams.
const types={
 intrusion:['Probing rival nest','#ebac80',3],broodRaid:['Rival brood captured','#efac77',4],parasitized:['Parasitoid attack','#e4a5ef',5],huntCall:['Calling hunting partners','#e9bc82',2],retreat:['Retreating','#f2ac79',3],guard:['Defending','#f0c675',3],aphidTend:['Tending aphids','#a5e5a2',2],aphidPredation:['Aphid prey collected','#e6c08b',3],aphidDefense:['Protecting aphids','#a5e5a2',3],scout:['Exploring new area','#86d9ed',2],climb:['Climbing plant','#a4df92',3],descend:['Back on ground','#a4df92',2],drink:['Drinking water','#8bd8f5',3],
 harvest:['Food collected','#b8ed87',3],share:['Food shared','#f7d68c',1],feedBrood:['Fed brood','#f7d68c',2],
 carryBrood:['Brood picked up','#ffe6b0',3],dropBrood:['Brood placed','#ffe6b0',2],
 dig:['Excavated','#d8ad7a',1],dump:['Material deposited','#d8ad7a',1],clean:['Waste collected','#c2b2ed',2],
 groom:['Grooming','#bde6d2',1],garden:['Garden tended','#b8ed87',2],tandem:['Tandem recruitment','#95ddeb',2],
 fight:['Rival fight','#ff9c82',4],injured:['Injured','#ff9c82',5],infection:['Infected','#e6a6fa',5],
 recovery:['Recovered','#bde6d2',4],birth:['New worker','#c8ed92',5],egg:['Egg laid','#ffe6b0',3],
 replete:['Food store developed','#f7d68c',4],death:['Died','#ff9c82',5]
};
export const EVENT_LIFETIME=1600,MAX_LABELS=18;
export function eventInfo(kind){return types[kind]??null}
export function statusInfo(a){
 if(a.parasite)return {color:'#e4a5ef',label:'Parasitized'};
 if(a.infection>.1)return {color:'#d891f3',label:'Infected'};
 if(a.injury>=.15)return {color:'#ff987d',label:'Injured'};
 if(a.water<.2||a.energy<.2)return {color:'#f5a75c',label:'Needs resources'};
 if(a.carryingBrood!=null)return {color:'#ffe5ad',label:'Carrying brood'};
 if(a.climbHeight>0)return {color:'#9ddd8c',label:'Climbing plant'};
 if(a.material)return {color:'#b8ed87',label:'Carrying food'};
 if(a.returning&&a.task==='forage')return {color:'#b8ed87',label:'Returning'};
 if(a.cargo)return {color:'#c49b77',label:'Transporting material'};
 if(a.intrusion)return {color:'#ebac80',label:a.intrusion.leaving?'Leaving rival nest':'Probing rival nest'};
 if(a.danger?.kind==='retreat')return {color:'#f2ac79',label:'Retreating'};
 if(a.danger?.kind==='guard')return {color:'#f0c675',label:'Defending'};
 if(a.scout&&!a.returning)return {color:'#86d9ed',label:'Scouting'};
 const statuses={forage:['#b8ed87','Foraging'],nurse:['#ffe5ad','Nursing'],dig:['#c49b77','Excavating'],clean:['#a8c6ee','Cleaning'],rest:['#899caa','Resting'],queen:['#f7d68c','Queen'],idle:['#899caa','Idle']};
 const [color,label]=statuses[a.task]??statuses.idle;return {color,label};
}
export class AnnotationTracker{
 constructor(){this.events=new Map()}
 clear(){this.events.clear()}
 receive(events,now){
  for(const e of events){const info=eventInfo(e.kind);if(!info)continue;const old=this.events.get(e.actor);
   if(old&&now-old.start<400&&old.kind===e.kind)continue;
   if(old&&now-old.start<850&&old.priority>info[2])continue;
   this.events.delete(e.actor);this.events.set(e.actor,{...e,label:e.kind==='harvest'?({leaves:'Leaf collected',seeds:'Seed collected',insects:'Prey collected',protein:'Protein collected',aphids:'Honeydew collected',sugar:'Sugar collected'}[e.resource]??info[0]):info[0],color:info[1],priority:info[2],start:now});
   if(this.events.size>192){const lowest=[...this.events].sort((a,b)=>a[1].priority-b[1].priority||a[1].start-b[1].start)[0];this.events.delete(lowest[0])}
  }
 }
 active(now){for(const [id,e] of this.events)if(now-e.start>=EVENT_LIFETIME)this.events.delete(id);return this.events}
}
// A single lightweight transparent canvas, not hundreds of DOM elements.
export class AnnotationLayer{
 constructor(canvas){this.canvas=canvas;this.layer=canvas.ownerDocument.createElement('canvas');this.layer.setAttribute('aria-hidden','true');Object.assign(this.layer.style,{position:'absolute',pointerEvents:'none',background:'transparent',border:'0',borderRadius:'0',height:'auto',width:'auto',zIndex:'1'});canvas.insertAdjacentElement('afterend',this.layer);this.ctx=this.layer.getContext('2d')}
 draw({visible,tracker,now,selected,project,showEvents,showStatus,zoom,isVisible=()=>true}){
  const c=this.canvas,l=this.layer,ctx=this.ctx;if(!ctx)return;
  const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
  const ratio=Math.min(2,globalThis.devicePixelRatio||1),rw=Math.round(w*ratio),rh=Math.round(h*ratio);
  if(l.width!==rw||l.height!==rh){l.width=rw;l.height=rh}
  Object.assign(l.style,{left:(c.offsetLeft+c.clientLeft)+'px',top:(c.offsetTop+c.clientTop)+'px',width:w+'px',height:h+'px'});
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const events=tracker.active(now),labels=[],dots=[];
  const point=p=>{const q=project(p);return [(q[0]+1)*w/2,(1-q[1])*h/2,q[2]]};
  const visibleIds=new Set();
  for(const v of visible){visibleIds.add(v.id);const [x,y,z]=point([v.p[0],v.p[1]+.25,v.p[2]]);if(x<5||x>w-5||y<5||y>h-5||Math.abs(z)>1)continue;
   const e=showEvents?events.get(v.id):null, dot=showStatus&&(zoom>=1.7||v.id===selected||v.a.infection>.1||v.a.injury>=.15);if(!(e||dot)||!isVisible(v.p))continue;
   if(dot)dots.push({x,y,color:statusInfo(v.a).color});
   if(e)labels.push({x,y,e,selected:v.id===selected})
  }
  if(showEvents)for(const e of events.values())if(e.kind==='death'&&!visibleIds.has(e.actor)&&e.position&&isVisible(e.position)){const [x,y,z]=point(e.position);if(x>5&&x<w-5&&y>5&&y<h-5&&Math.abs(z)<=1)labels.push({x,y,e,selected:e.actor===selected})}
  for(const d of dots){ctx.beginPath();ctx.arc(d.x,d.y-3,2.5,0,Math.PI*2);ctx.fillStyle=d.color;ctx.fill();ctx.strokeStyle='#101814';ctx.lineWidth=1;ctx.stroke()}
  labels.sort((a,b)=>Number(b.selected)-Number(a.selected)||b.e.priority-a.e.priority||b.e.start-a.e.start);
  ctx.font='600 11px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';const used=[];
  for(const {x,y,e} of labels){if(used.length>=MAX_LABELS)break;const age=now-e.start,t=age/EVENT_LIFETIME,tw=ctx.measureText(e.label).width+12,bx=Math.max(tw/2+2,Math.min(w-tw/2-2,x)),by=Math.max(11,y-19-12*t);
   if(used.some(r=>Math.abs(r.x-bx)<(r.w+tw)/2+4&&Math.abs(r.y-by)<19))continue;
   used.push({x:bx,y:by,w:tw});ctx.globalAlpha=Math.min(1,(1-t)*4);ctx.fillStyle='#101814de';ctx.fillRect(bx-tw/2,by-8,tw,16);ctx.fillStyle=e.color;ctx.fillText(e.label,bx,by);ctx.globalAlpha=1;
  }
 }
}
