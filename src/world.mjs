import {encounterDecision,rememberDanger,interactionProfile} from './contextual-interactions.mjs';
import {rememberRival,rivalMemoryWeight} from './rival-learning.mjs';
import {layersValid} from './layer-occupancy.mjs';
import {support} from './landscape-networks.mjs';
import {featureAt} from './surface-ecology.mjs';
import {landscapeProfile} from './landscape.mjs';
import {Colony} from './colony.mjs';
import {threat} from './recognition.mjs';
import {applyScenario,SCENARIOS} from './scenarios.mjs';
export const SHARED_FIELDS=['soil','moisture','waste','toilet','pathogen','mound'];
export const SHARED_LISTS=['food','predators','disturbances','features','runoff','wildlife'];
export const COLONY_COLORS=['#8fd1e8','#edab75'];
// One habitat, separate colony-local memories and signals. Two colonies for now.
export class World {
 constructor(seed=42,options={}){
  const profiles=options.colonies??[{species:'lasius'},{species:'harvester'}];
  if(!Array.isArray(profiles)||profiles.length!==2)throw Error('Two colonies required');
  const landscape=options.landscape===true,side=landscape?Math.max(...profiles.map(p=>landscapeProfile(p.species).side)):0,worldRadiusM=landscape?Math.max(...profiles.map(p=>landscapeProfile(p.species).radiusM)):null;
  this.colonies=profiles.map((p,i)=>new Colony((seed+i*0x9e3779b9)>>>0,{...p,landscape,worldRadiusM,terrainSeed:seed>>>0,surfaceSide:side,depth:options.depth??p.depth,scenario:options.scenario??'baseline',cap:p.cap??options.cap??999,bioMinutes:options.bioMinutes??4,foundingWorkers:p.foundingWorkers??options.foundingWorkers,foundingAid:p.foundingAid??options.foundingAid,nestX:i?48:16,idBase:i*1000000}));
  const [a,b]=this.colonies;
  // The same seeded soil is used outside the excavated founding nests.
  for(let p=0;p<a.n;p++)if(b.soil[p]===0){if(a.soil[p]!==0)a.moisture[p]=b.moisture[p];a.soil[p]=0}
  for(const f of b.food)if(!a.food.some(g=>g.p===f.p&&g.type===f.type))a.food.push(f);
  const entrances=new Set([a.entrance,b.entrance]),features=new Map();for(const f of [...a.features,...b.features])if(!entrances.has(f.p)&&!a.soil[f.p]&&(!features.has(f.p)||f.kind==='plant'))features.set(f.p,f);a.features=[...features.values()].sort((x,y)=>x.p-y.p);a.wildlife=[...a.wildlife,...b.wildlife].filter(v=>!a.soil[v.p]).slice(0,160).map((v,id)=>({...v,id}));for(const f of a.food)if(f.elevated&&!support(featureAt(a,f.p)))delete f.elevated;for(const v of a.wildlife)if(v.elevated&&!support(featureAt(a,v.p)))delete v.elevated;
  // Climate is a world setting, not a property of the most tropical colony.
  a.temperature=options.temperature??24;
  this.attach();
 }
 static restore(colonies){const w=Object.create(World.prototype);w.colonies=colonies;if(!Array.isArray(colonies)||colonies.length!==2)throw Error('Invalid world colonies');const [a,b]=colonies;if(a.d!==b.d||a.surfaceW!==b.surfaceW||a.surfaceD!==b.surfaceD||a.tick!==b.tick||a.bioMinutes!==b.bioMinutes||a.scenario!==b.scenario||a.nestX!==16||b.nestX!==48||a.idBase!==0||b.idBase!==1000000)throw Error('Invalid world identity');if(a.landscape){const radius=Math.max(a.worldRadiusM,b.worldRadiusM,a.rangeM,b.rangeM);for(const c of colonies){c.worldRadiusM=radius;c.surfaceScaleM=2*radius/c.surfaceW;c.terrainSeed=a.terrainSeed}}w.attach();const ok=w.invariant();if(ok!==true)throw Error(ok);return w}
 attach(){const [a,b]=this.colonies;for(const k of SHARED_FIELDS.concat(SHARED_LISTS))b[k]=a[k];const occ=new Uint8Array(a.n);for(const c of this.colonies){c.occ=occ;c.climateSeasonal=a.climateSeasonal;c.rain=a.rain;c.temperature=a.temperature;Object.defineProperty(c,'world',{value:this,configurable:true,writable:true,enumerable:false});for(const ant of c.ants)occ[ant.p]++}this.reindex()}
 get tick(){return this.colonies[0].tick}
 get scenario(){return this.colonies[0].scenario}
 get ants(){return this.colonies.flatMap(c=>c.ants)}
 get brood(){return this.colonies.flatMap(c=>c.brood)}
 get granaries(){return this.colonies.flatMap(c=>c.granaries)}
 get gardens(){return this.colonies.flatMap(c=>c.gardens)}
 ownerOf(a){return this.owners.get(a)}
 reindex(){this.cells=new Map();this.owners=new Map();this.counts=this.colonies.map(c=>new Uint8Array(c.n));for(const c of this.colonies)for(const a of c.ants)this.addAgent(a,c)}
 colonyIndex(c){return this.colonies[0]===c?0:1}
 foreignNearby(c,p){const counts=this.counts[1-this.colonyIndex(c)];if(counts[p])return true;for(const i of c.neighbors(p))if(counts[i])return true;return false}
 addAgent(a,c){this.counts[this.colonyIndex(c)][a.p]++;this.owners.set(a,c);let bucket=this.cells.get(a.p);if(!bucket)this.cells.set(a.p,bucket=new Set());bucket.add(a)}
 removeAgent(a){const c=this.ownerOf(a);if(c)this.counts[this.colonyIndex(c)][a.p]--;this.cells.get(a.p)?.delete(a);this.owners.delete(a)}
 moveAgent(a,from,to){const counts=this.counts[this.colonyIndex(this.ownerOf(a))];counts[from]--;counts[to]++;this.cells.get(from)?.delete(a);let bucket=this.cells.get(to);if(!bucket)this.cells.set(to,bucket=new Set());bucket.add(a)}
 rivals(c,p){const out=[];if(!this.foreignNearby(c,p))return out;for(const i of [p,...c.neighbors(p)])for(const b of this.cells.get(i)??[])if(this.ownerOf(b)!==c&&b.injury<1)out.push(b);return out}
 rivalWeight(a,p,c){const memory=rivalMemoryWeight(c,a,p);if(!this.foreignNearby(c,p))return memory;let count=0;for(const i of [p,...c.neighbors(p)])for(const b of this.cells.get(i)??[])if(this.ownerOf(b)!==c&&b.injury<1)count+=threat(a,b);if(!count)return memory;const caution=c.landscape?interactionProfile(c).avoid*(a.returning?1.3:1)*(1+a.injury):1;return memory*(a.size>1.35?1/(1+count*.12*caution/c.profile.settings.aggression):1/(1+count*.65*caution/c.profile.settings.aggression))}
 encounter(a,c){
 if(!c.landscape)return this.legacyEncounter(a,c);
 if(a.queen||a.injury>=1||!this.foreignNearby(c,a.p))return;
 const rivals=this.rivals(c,a.p).filter(b=>Math.abs((a.climbHeight??0)-(b.climbHeight??0))<.4&&(!(a.climbHeight>0||b.climbHeight>0)||a.p===b.p));
 if(!rivals.length)return;
 const b=rivals[Math.floor(c.rand()*rivals.length)],other=this.ownerOf(b),d=encounterDecision(c,a,other,b);
 c.stats.rivalEncounters++;if(d.risk<=0){c.stats.rivalTolerance++;return}
 rememberRival(c,a,a.p,d.risk);
 if(c.rand()<d.retreat*.45){rememberDanger(c,a,b.p,'retreat',d.risk);c.stats.rivalRetreats++;c.observeInteraction?.('retreat',a,b);return}
 c.alarm[a.p]=Math.min(10,c.alarm[a.p]+d.risk*(d.home?.24:.06));
 if(c.rand()<.045*d.hostility){
  b.injury=Math.min(1,b.injury+.055*a.size);a.injury=Math.min(1,a.injury+.018*b.size);
  c.stats.rivalAttacks++;c.observeInteraction?.('fight',a,b);other.observeInteraction?.('injured',b);
  other.alarm[b.p]=Math.min(10,other.alarm[b.p]+.65);
  rememberDanger(other,b,a.p,'retreat',d.risk);
 }else c.stats.rivalTolerance++;
 }
 legacyEncounter(a,c){if(a.queen||a.injury>=1||!this.foreignNearby(c,a.p))return;const rivals=this.rivals(c,a.p).filter(b=>Math.abs((a.climbHeight??0)-(b.climbHeight??0))<.4&&(!(a.climbHeight>0||b.climbHeight>0)||a.p===b.p));if(!rivals.length)return;c.stats.rivalEncounters++;const b=rivals[Math.floor(c.rand()*rivals.length)],other=this.ownerOf(b),risk=threat(a,b);if(risk<=0)return;rememberRival(c,a,a.p,risk);rememberRival(other,b,b.p,risk);c.alarm[a.p]=Math.min(10,c.alarm[a.p]+.08*risk);const localRisk=(a.size>1.35?.065:.022)*(a.returning?.5:1)*risk*c.profile.settings.aggression;if(c.rand()<localRisk){b.injury+=.055*a.size; a.injury+=.018*b.size;c.stats.rivalAttacks++;c.observeInteraction?.('fight',a,b);other.observeInteraction?.('injured',b);other.alarm[b.p]=Math.min(10,other.alarm[b.p]+.3);if(c.stats.rivalAttacks%20===1)c.note('rival contact',a.p)}}
 add(type,x,z,y=0,amount=20){const ok=this.colonies[0].add(type,x,z,y,amount);if(type==='rain')for(const c of this.colonies)c.rain=this.colonies[0].rain;return ok}
 setTemperature(temp){if(Number.isFinite(temp))for(const c of this.colonies)c.temperature=c.clamp(temp,0,60)}
 step(){const [a,b]=this.colonies;applyScenario(a,a.tick);a.rain*=.999;b.rain=a.rain;b.temperature=a.temperature;for(const c of this.colonies)c.tick++;a.environmentStep(true);b.environmentStep(false);
 // Alternate update priority; both colonies see current resource and position state.
 const order=a.tick%2?[a,b]:[b,a];for(const c of order)c.agentStep();a.predatorStep(this.ants);
 // A disturbance update can replace the list; synchronize references at the tick boundary.
 for(const k of SHARED_LISTS)b[k]=a[k];
 }
 metrics(){return {tick:this.tick,scenario:this.scenario,colonies:this.colonies.map(c=>({species:c.profile.id,...c.metrics()})),food:this.colonies[0].food.reduce((s,f)=>s+f.amount,0)}}
 invariant(){const [a,b]=this.colonies;if(a.tick!==b.tick||a.temperature!==b.temperature||a.rain!==b.rain)return 'world clock/climate';for(const k of SHARED_FIELDS.concat(SHARED_LISTS,['occ']))if(a[k]!==b[k])return 'unshared '+k;const occ=new Uint16Array(a.n);const ids=new Set();for(const c of this.colonies){const ok=c.invariant(true);if(ok!==true)return ok;for(const x of c.ants.concat(c.brood)){if(ids.has(x.id))return 'duplicate world id';ids.add(x.id)}for(const ant of c.ants){occ[ant.p]++;if(this.ownerOf(ant)!==c||!this.cells.get(ant.p)?.has(ant))return 'world spatial index'}}for(let p=0;p<a.n;p++)if(occ[p]!==a.occ[p]||occ[p]>(a.landscape&&a.isSurface(p)?6:3)||this.counts[0][p]+this.counts[1][p]!==occ[p])return 'shared occupancy';return layersValid(a,this.ants)?true:'shared layer occupancy'}
}
