// Research-inspired individual-based colony kernel. See docs/model.md.
export class Colony {
  constructor(seed=1, options={}){
    this.seed=seed>>>0;this.rng=this.seed||1;this.w=64;this.d=15;this.h=38;this.n=this.w*this.d*this.h;this.cap=Math.max(17,Math.min(300,Math.floor(options.cap??280)));this.bioMinutes=options.bioMinutes??4;this.tick=0;this.nextId=0;
    this.soil=new Uint8Array(this.n);this.moisture=new Float32Array(this.n);this.trail=new Float32Array(this.n);this.alarm=new Float32Array(this.n);this.digScent=new Float32Array(this.n);this.waste=new Float32Array(this.n);this.toilet=new Float32Array(this.n);this.mound=new Uint32Array(this.w*this.d);this.occ=new Uint8Array(this.n);
    this.ants=[];this.brood=[];this.food=[];this.predators=[];this.events=[];this.stats={births:0,deaths:0,eggs:0,harvestSugar:0,harvestProtein:0,shared:0,dug:0,dumpedSoil:0,wasteRemoved:0,contacts:0,attacks:0,aphidVisits:0};this.rain=0;this.temperature=24;
    this.entrance=this.id(32,7,0);this.queenCell=this.id(27,7,8);
    for(let i=0;i<this.n;i++){const [x,z,y]=this.xyz(i);this.soil[i]=y?2+Math.floor(this.rand()*4):0;this.moisture[i]=y?Math.min(.78,.24+y*.012):.18;}
    const clear=(x,z,y)=>{if(this.valid(x,z,y))this.soil[this.id(x,z,y)]=0};
    for(let y=1;y<=15;y++)for(let z=6;z<=8;z++)clear(32,z,y);
    for(const [cx,cy,rx,ry] of [[27,8,6,3],[37,15,6,3]])for(let y=cy-ry;y<=cy+ry;y++)for(let x=cx-rx;x<=cx+rx;x++)for(let z=5;z<=9;z++)if(((x-cx)/rx)**2+((y-cy)/ry)**2+((z-7)/3)**2<=1.15)clear(x,z,y);
    this.spawn(this.queenCell,true);
    for(let k=0;k<10;k++)this.spawn(this.id(25+k%5,6+Math.floor(k/5),8),false,true);
    for(let k=0;k<6;k++)this.brood.push({id:this.nextId++,p:this.queenCell,stage:k<3?'egg':'larva',progress:k<3?.1:.25,nutrition:.65});
    this.add('sugar',13,4,0,40);this.add('protein',39,11,0,20);this.add('aphids',47,3,0,12);
  }
  rand(){let x=this.rng;x^=x<<13;x^=x>>>17;x^=x<<5;this.rng=x>>>0;return this.rng/4294967296}
  id(x,z,y){return (y*this.d+z)*this.w+x}
  xyz(i){return [i%this.w,Math.floor(i/this.w)%this.d,Math.floor(i/(this.w*this.d))]}
  valid(x,z,y){return x>=0&&x<this.w&&z>=0&&z<this.d&&y>=0&&y<this.h}
  neighbors(i){const [x,z,y]=this.xyz(i),out=[];for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])if(this.valid(x+a,z+b,y+c))out.push(this.id(x+a,z+b,y+c));return out}
  dist(a,b){const p=this.xyz(a),q=this.xyz(b);return Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])+Math.abs(p[2]-q[2])}
  isSurface(p){return p<this.w*this.d}
  spawn(p,queen=false,nanitic=false){const a={id:this.nextId++,p,prev:p,queen,nanitic,age:0,energy:.8,crop:queen?.55:.45,protein:0,cargo:null,task:queen?'queen':'idle',thresholds:Array.from({length:5},()=>.22+this.rand()*.7),decision:0,route:[],memory:[],memoryIndex:0,returning:false,trip:0,contamination:0,injury:0,lastReason:'new worker'};this.ants.push(a);this.occ[p]++;return a}
  weighted(items,weights){let total=weights.reduce((a,b)=>a+b,0);if(!items.length)return null;if(!(total>0))return items[Math.floor(this.rand()*items.length)];let r=this.rand()*total;for(let i=0;i<items.length;i++){r-=weights[i];if(r<=0)return items[i]}return items.at(-1)}
  clamp(x,a=0,b=1){return Math.max(a,Math.min(b,x))}
  add(type,x,z,y=0,amount=20){x=Math.round(x);z=Math.round(z);y=Math.round(y);if(!this.valid(x,z,y)||!Number.isFinite(amount)||amount<=0)return false;const p=this.id(x,z,y);if(type==='rain'){this.rain=Math.min(1,this.rain+amount/20);return true}if(type==='water'){for(const i of [p,...this.neighbors(p)])this.moisture[i]=this.clamp(this.moisture[i]+amount/20);return true}if(type==='rock'){if(this.occ[p]||this.brood.some(b=>b.p===p)||p===this.entrance||this.food.some(f=>f.p===p)||this.predators.some(f=>f.p===p))return false;this.soil[p]=255;this.trail[p]=this.alarm[p]=this.digScent[p]=0;return true}if(type==='removeRock'){if(this.soil[p]!==255)return false;this.soil[p]=0;return true}if(type==='waste'){if(this.soil[p])return false;this.waste[p]+=amount;return true}if(this.soil[p]||!this.isSurface(p))return false;if(type==='predator'){this.predators.push({p,health:4,age:0});return true}if(['sugar','protein','aphids'].includes(type)){this.food.push({p,type,amount,aphids:type==='aphids'?Math.min(30,amount):0});return true}return false}
  note(type,p){this.events.push({tick:this.tick,type,p});if(this.events.length>80)this.events.shift()}
  diffuse(field,decay,spread){const next=new Float32Array(this.n);for(let i=0;i<this.n;i++){const v=field[i]*(1-decay);if(v<.0005||this.soil[i])continue;const ns=this.neighbors(i).filter(j=>!this.soil[j]&&this.isSurface(j)===this.isSurface(i));if(!ns.length){next[i]+=v;continue}next[i]+=v*(1-spread);for(const j of ns)next[j]+=v*spread/ns.length;}field.set(next)}
  local(a,agents,range=1){return agents.filter(b=>b!==a&&this.dist(a.p,b.p)<=range)}
  chooseTask(a,near,broodNear){const crowd=near.length;const demand=[Math.max(1-a.crop, ...near.map(b=>1-b.crop)),broodNear.reduce((s,b)=>s+(b.stage==='larva'?1-b.nutrition:.08),0),Math.min(1,crowd*.22+(this.neighbors(a.p).some(j=>this.soil[j]>0&&this.soil[j]<255)?.1:0)),Math.min(1,this.waste[a.p]+this.neighbors(a.p).reduce((s,j)=>s+this.waste[j],0)),Math.max(0,.65-a.energy)];
    const names=['forage','nurse','dig','clean','rest'];const weights=demand.map((s,i)=>s*s/(s*s+a.thresholds[i]*a.thresholds[i]));weights[0]*=a.crop<.25?1.3:.65;weights[1]*=a.age<10?1.35:.75;weights[2]*=.55;weights[4]*=.65;const choices=names.filter((_,i)=>this.rand()<this.clamp(weights[i]*.6));a.task=choices.length?this.weighted(choices,choices.map(t=>weights[names.indexOf(t)])):'idle';a.lastReason=names.map((t,i)=>t+':'+demand[i].toFixed(2)).join(' ');a.decision=this.tick+12+Math.floor(this.rand()*26)}
  move(a,p){if(p==null||this.soil[p]||this.occ[p]>=3)return false;this.occ[a.p]--;this.occ[p]++;if(this.buckets){const bucket=this.buckets[a.p];if(bucket){const idx=bucket.indexOf(a);if(idx>=0)bucket.splice(idx,1)}(this.buckets[p]??=[]).push(a)}a.prev=a.p;a.p=p;return true}
  walk(a,target=null,trail=false,seekBrood=false){let ns=this.neighbors(a.p).filter(i=>!this.soil[i]&&this.occ[i]<3);
    if(this.isSurface(a.p)){ns=ns.filter(i=>this.isSurface(i)||target===this.entrance||a.returning)}else if(a.task!=='forage'&&!a.returning&&!a.cargo)ns=ns.filter(i=>!this.isSurface(i));
    const weights=ns.map(i=>{let w=i===a.prev?.32:1;if(target!=null)w*=Math.exp(this.clamp((this.dist(a.p,target)-this.dist(i,target))*.9,-2,2));if(trail){const c=this.trail[i];w*=1+8*c/(.25+c)}w*=1/(1+this.alarm[i]*4+this.occ[i]*.35+Math.max(0,this.moisture[i]-.8)*8);if(seekBrood&&this.brood.some(b=>this.dist(b.p,i)<=1))w*=2.4;return w});return this.move(a,this.weighted(ns,weights))}
  returnStep(a){if(a.route.length&&a.route.at(-1)===a.p)a.route.pop();const p=a.route.at(-1);if(p!=null&&this.dist(p,a.p)===1&&this.move(a,p)){a.route.pop();return}if(p!=null&&this.dist(p,a.p)!==1)a.route=[];this.walk(a,this.entrance)}
  feed(a,near,broodNear){if(a.crop>0&&a.energy<.96){const q=Math.min(a.crop,.96-a.energy,.012);a.crop-=q;a.energy+=q}if(a.crop>.12&&near.length){const b=this.weighted(near,near.map(b=>Math.max(.01,.8-b.crop)));if(b.crop<a.crop-.09&&this.rand()<.26){const q=Math.min(a.crop*.22,1-b.crop,.10);a.crop-=q;b.crop+=q;this.stats.shared+=q;this.stats.contacts++}}if(a.protein>0&&broodNear.length){const b=broodNear.find(b=>b.stage==='larva'&&b.nutrition<.95);if(b){const q=Math.min(a.protein,.18,1-b.nutrition);a.protein-=q;b.nutrition+=q;}}}
  worker(a,near,broodNear){if(a.queen)return;
    if(a.cargo){if(this.isSurface(a.p)&&this.dist(a.p,this.entrance)>=4){if(a.cargo==='soil'){this.mound[a.p]++;this.stats.dumpedSoil++}else{this.waste[a.p]+=1;this.stats.wasteRemoved++}a.cargo=null;a.returning=true;a.task='forage';a.route=[];return}this.walk(a,this.isSurface(a.p)?null:this.entrance);return}
    if(a.task==='forage'||this.isSurface(a.p)||a.returning){
      if(!this.isSurface(a.p)){if(a.returning){if(near.length>0||a.trip++>160){a.returning=false;a.task=a.protein>.01?'nurse':'idle';a.decision=this.tick+12;a.trip=0;}this.walk(a,null,false,true);return}
        if(a.p!==this.entrance){this.walk(a,this.entrance);return}}
      if(a.returning){if(a.p===this.entrance){const [x,z]=this.xyz(a.p);if(!this.move(a,this.id(x,z,1)))this.walk(a,this.queenCell);return}if((a.crop>.3||a.protein>.1)&&a.memory.length)this.trail[a.p]=Math.min(10,this.trail[a.p]+.35*(1+a.crop));this.returnStep(a);return}
      a.trip++;const f=this.food.find(f=>f.amount>.01&&this.dist(f.p,a.p)<=1&&this.occ[f.p]<3&&(f.type==='protein'?a.protein<.8:a.crop<.85));
      if(f&&this.rand()<.8){const capacity=f.type==='protein'?1-a.protein:1-a.crop;const q=Math.min(capacity,f.amount,.8);if(q>.04){f.amount-=q;if(f.type==='protein'){a.protein+=q;this.stats.harvestProtein+=q}else{a.crop+=q;this.stats.harvestSugar+=q;if(f.type==='aphids')this.stats.aphidVisits++}a.memory=[...a.route,a.p];a.returning=true;this.note('food collected',a.p);return}}
      if(a.trip>110||a.energy<.18||this.alarm[a.p]>.8){a.returning=true;return}
      if(a.p===this.entrance){a.route=[];a.memoryIndex=0}
      const old=a.p;const remembered=a.memory[a.memoryIndex];if(remembered===a.p)a.memoryIndex++;const next=a.memory[a.memoryIndex];const scent=this.food.find(f=>f.amount>.1&&this.dist(f.p,a.p)<=3&&(f.type==='protein'?a.protein<.8:a.crop<.85));const target=scent?.p??(next!=null&&this.dist(next,a.p)<=2&&this.rand()<.7?next:null);
      this.walk(a,target,true);if(a.p!==old){const k=a.route.lastIndexOf(a.p);if(k>=0)a.route.length=k;else a.route.push(old);if(a.route.length>220)a.route.shift()}return
    }
    if(this.tick>=a.decision){if(a.protein>.06){a.task='nurse';a.decision=this.tick+25;}else this.chooseTask(a,near,broodNear);}
    if(a.task==='dig'){const candidates=this.neighbors(a.p).filter(j=>this.soil[j]>0&&this.soil[j]<255&&!this.isSurface(j));if(candidates.length&&this.rand()<.33/(1+.22*near.length)){const j=this.weighted(candidates,candidates.map(j=>(.12+this.digScent[j]**2/(.8+this.digScent[j]**2))/(1+Math.abs(this.moisture[j]-.45)*3)));this.soil[j]--;this.digScent[j]+=1;for(const k of this.neighbors(j))this.digScent[k]+=.25;this.stats.dug++;a.cargo='soil';return}}
    if(a.task==='clean'){const p=[a.p,...this.neighbors(a.p)].find(j=>!this.soil[j]&&this.waste[j]>=1);if(p!=null){this.waste[p]-=1;a.cargo='waste';return}if(near.length&&this.rand()<.4){const b=near[0];b.contamination*=.82}}
    if(a.task==='nurse'&&broodNear.length){a.contamination*=.98;if(this.moisture[a.p]>.85){const b=broodNear[0],dest=this.neighbors(b.p).find(i=>!this.soil[i]&&!this.isSurface(i)&&this.moisture[i]<this.moisture[b.p]-.1);if(dest!=null)b.p=dest}if(this.rand()<.55)return}
    if(a.task==='rest'&&this.rand()<.8)return;
    this.walk(a,a.task==='nurse'?this.queenCell:a.task==='forage'?this.entrance:null,false,a.task==='nurse')
  }
  step(){
    this.tick++;const dt=this.bioMinutes/1440;const temp=this.temperature+2*Math.sin(this.tick*this.bioMinutes/1440*Math.PI*2);this.rain*=.999;
    if(this.tick%12===0){this.diffuse(this.trail,.035,.16);this.diffuse(this.alarm,.24,.22);for(let i=0;i<this.n;i++){this.digScent[i]*=.96;const y=Math.floor(i/(this.w*this.d));this.moisture[i]=this.clamp(this.moisture[i]+(this.rain*.75-(this.moisture[i]-(y?.24+y*.012:.18)))*.006/(1+y*.06))}}
    for(const f of this.food)if(f.type==='aphids'){f.aphids=Math.min(30,f.aphids+dt*.08*f.aphids*(1-f.aphids/30));f.amount=Math.min(f.aphids*1.5,f.amount+f.aphids*.0008)}
    const order=[...this.ants];for(let i=order.length-1;i>0;i--){const j=Math.floor(this.rand()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
    const dead=new Set;this.buckets=[];for(const a of this.ants)(this.buckets[a.p]??=[]).push(a);
    for(const a of order){const near=this.neighbors(a.p).concat(a.p).flatMap(i=>this.buckets[i]||[]).filter(b=>b!==a&&!dead.has(b.id));const bn=this.brood.filter(b=>this.dist(a.p,b.p)<=1);a.age+=dt;a.energy-=dt*(a.task==='rest'?.12:a.queen?.18:.28);a.contamination=this.clamp(a.contamination+dt*(this.waste[a.p]*.05+Math.max(0,this.moisture[a.p]-.82)*.7));this.feed(a,near,bn);if(a.energy<=0||a.injury>=1||(!a.queen&&this.rand()<dt*(1/(a.nanitic?95:220)+a.contamination*.04))){dead.add(a.id);this.occ[a.p]--;this.waste[a.p]+=1;if(a.cargo==='soil'){this.stats.lostSoil=(this.stats.lostSoil||0)+1;this.waste[a.p]+=.25;}this.stats.deaths++;this.note(a.queen?'queen died':'worker died',a.p);continue}
      if(a.queen){if(this.ants.length+this.brood.length<this.cap&&a.energy>.48&&a.crop>.15&&this.rand()<dt*1.4){a.crop-=.055;this.brood.push({id:this.nextId++,p:a.p,stage:'egg',progress:0,nutrition:.65});this.stats.eggs++}continue}
      if(this.rand()<dt*.25&&!this.isSurface(a.p)){const sites=[a.p,...this.neighbors(a.p)].filter(i=>!this.soil[i]&&!this.isSurface(i));const p=this.weighted(sites,sites.map(i=>.1+this.toilet[i]));this.toilet[p]+=.08}
      this.worker(a,near,bn)
    }
    this.ants=this.ants.filter(a=>!dead.has(a.id));
    for(const p of this.predators){p.age+=dt;const prey=this.ants.filter(a=>this.isSurface(a.p)&&this.dist(a.p,p.p)<=2);if(prey.length){const a=prey[Math.floor(this.rand()*prey.length)];this.alarm[a.p]=Math.min(10,this.alarm[a.p]+2);if(this.dist(a.p,p.p)<=1&&this.rand()<.075){a.injury+=.24;this.stats.attacks++;if(prey.length>=3)p.health-=.25*prey.length}else if(this.dist(a.p,p.p)>1){const ns=this.neighbors(p.p).filter(i=>this.isSurface(i)&&!this.soil[i]);p.p=this.weighted(ns,ns.map(i=>Math.exp(this.dist(p.p,a.p)-this.dist(i,a.p))))??p.p}}else if(this.rand()<.4){const ns=this.neighbors(p.p).filter(i=>this.isSurface(i)&&!this.soil[i]);p.p=this.weighted(ns,ns.map(()=>1))??p.p}const aph=this.food.find(f=>f.type==='aphids'&&f.p===p.p&&f.aphids>0);if(aph&&prey.length<2){aph.aphids=Math.max(0,aph.aphids-.04);aph.amount=Math.min(aph.amount,aph.aphids*1.5)}}
    this.predators=this.predators.filter(p=>p.health>0&&p.age<40);
    const next=[];for(const b of this.brood){const warm=this.clamp((temp-11)/14,0,1.5);const wet=this.moisture[b.p];if(b.stage==='larva')b.nutrition-=dt*.035;if(b.nutrition<0||wet>.96&&this.rand()<dt*.25){this.waste[b.p]+=.5;continue}b.progress+=dt*warm*(b.stage==='larva'?this.clamp(b.nutrition*1.5):1)/(b.stage==='egg'?12:b.stage==='larva'?18:12);if(b.progress>=1){if(b.stage==='egg'){b.stage='larva';b.progress=0}else if(b.stage==='larva'){b.stage='pupa';b.progress=0}else{const cells=[b.p,...this.neighbors(b.p)].filter(i=>!this.soil[i]&&!this.isSurface(i)&&this.occ[i]<3);if(cells.length){this.spawn(cells[0]);this.stats.births++;continue}}}next.push(b)}this.brood=next;this.buckets=null;
  }
  metrics(){const tasks={};for(const a of this.ants)tasks[a.task]=(tasks[a.task]||0)+1;return {tick:this.tick,days:this.tick*this.bioMinutes/1440,adults:this.ants.length,brood:this.brood.length,queen:this.ants.some(a=>a.queen),tasks,...this.stats}}
  invariant(){if(this.ants.length+this.brood.length>this.cap)return 'population cap';let occupancy=new Uint16Array(this.n);for(const a of this.ants){if(this.soil[a.p]||!Number.isFinite(a.energy)||a.crop<-.00001||a.crop>1.00001)return 'invalid ant';occupancy[a.p]++}for(let i=0;i<this.n;i++)if(occupancy[i]!==this.occ[i]||occupancy[i]>3)return 'occupancy';for(const b of this.brood)if(this.soil[b.p])return 'buried brood';if(this.stats.dug!==this.stats.dumpedSoil+this.ants.filter(a=>a.cargo==='soil').length+(this.stats.lostSoil||0))return 'soil ledger';return true}
}
