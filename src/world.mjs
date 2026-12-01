import {updateNestLifecycle,deteriorateVacantNests} from './nest-lifecycle.mjs';
import {makeRegions,installRegions,regionRecords,flushExterior} from './underground-fields.mjs';
import {uniqueHomes} from './nest-identity.mjs';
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
export const COLONY_COLORS=['#8fd1e8','#edab75','#bc9be8','#a8d878'];
// One habitat, separate colony-local memories and signals. Up to four colonies.
export const MAX_COLONIES=4;
export function nestSites(count,depth){const center=Math.floor(depth/2);if(count===2)return [[16,center],[48,center]];const north=center-9,south=center+9;return count===3?[[16,north],[48,north],[32,south]]:[[16,north],[48,north],[16,south],[48,south]]}
export class World {
 constructor(seed=42,options={}){
  const profiles=options.colonies??[{species:'lasius'},{species:'harvester'}];
  if(!Array.isArray(profiles)||profiles.length<2||profiles.length>MAX_COLONIES)throw Error('Choose two to four colonies');
  const depth=options.depth??profiles[0]?.depth??(profiles.length>2?33:15);if(profiles.length>2&&(depth!==33||options.landscape!==true))throw Error('Three or four colonies require expanded habitat');const sites=nestSites(profiles.length,depth);
  const landscape=options.landscape===true,side=landscape?Math.max(...profiles.map(p=>landscapeProfile(p.species).side)):0,worldRadiusM=landscape?Math.max(...profiles.map(p=>landscapeProfile(p.species).radiusM)):null;
  this.colonies=profiles.map((p,i)=>new Colony((seed+i*0x9e3779b9)>>>0,{...p,landscape,worldRadiusM,terrainSeed:seed>>>0,surfaceSide:side,depth,scenario:options.scenario??'baseline',cap:p.cap??options.cap??999,bioMinutes:options.bioMinutes??4,foundingWorkers:p.foundingWorkers??options.foundingWorkers,foundingAid:p.foundingAid??options.foundingAid,nestX:sites[i][0],nestZ:sites[i][1],idBase:i*1000000}));
  const [a,...others]=this.colonies;
  // Shared arrays are initialized once; carve all founding nests into them.
  for(const b of others){
   for(let p=0;p<a.n;p++)if(b.soil[p]===0){if(a.soil[p]!==0)a.moisture[p]=b.moisture[p];a.soil[p]=0}
   for(const f of b.food)if(!a.food.some(g=>g.p===f.p&&g.type===f.type))a.food.push(f);
  }
  const entrances=new Set(this.colonies.map(c=>c.entrance)),features=new Map();
  for(const c of this.colonies)for(const f of c.features)if(!entrances.has(f.p)&&!a.soil[f.p]&&(!features.has(f.p)||f.kind==='plant'))features.set(f.p,f);
  a.features=[...features.values()].sort((x,y)=>x.p-y.p);
  // Capture lists before replacing the first colony's list.
  a.wildlife=this.colonies.flatMap(c=>c.wildlife).filter(v=>!a.soil[v.p]).slice(0,160).map((v,id)=>({...v,id}));
  for(const v of a.wildlife)if(v.elevated&&!support(featureAt(a,v.p)))delete v.elevated;
  for(const f of a.food)if(f.elevated&&!support(featureAt(a,f.p)))delete f.elevated;
  // Climate is a world setting, not a property of the most tropical colony.
  a.temperature=options.temperature??24;
  this.attach();
 }
 static restore(colonies){
 const w=Object.create(World.prototype);w.colonies=colonies;
 if(!Array.isArray(colonies)||colonies.length<2||colonies.length>MAX_COLONIES)throw Error('Invalid world colonies');
 const a=colonies[0],sites=nestSites(colonies.length,a.d);
 if(colonies.length>2&&(!a.landscape||a.d!==33))throw Error('Invalid multi-colony habitat');
 for(const [i,c] of colonies.entries()){
  if(c.n!==a.n||JSON.stringify(regionRecords(c))!==JSON.stringify(regionRecords(a))||c.d!==a.d||c.surfaceW!==a.surfaceW||c.surfaceD!==a.surfaceD||c.tick!==a.tick||c.bioMinutes!==a.bioMinutes||c.scenario!==a.scenario||c.landscape!==a.landscape||c.nestX!==sites[i][0]||c.nestZ!==sites[i][1]||c.idBase!==i*1000000)throw Error('Invalid world identity');
 }
 if(a.landscape){const radius=Math.max(...colonies.flatMap(c=>[c.worldRadiusM,c.rangeM]));for(const c of colonies){c.worldRadiusM=radius;c.surfaceScaleM=2*radius/c.surfaceW;c.terrainSeed=a.terrainSeed}}
 w.attach();const ok=w.invariant();if(ok!==true)throw Error(ok);return w
 }
 attach(){const a=this.colonies[0];const occ=new Uint8Array(a.n);
 for(const c of this.colonies){for(const k of SHARED_FIELDS.concat(SHARED_LISTS))c[k]=a[k];c.occ=occ;c.climateSeasonal=a.climateSeasonal;c.rain=a.rain;c.temperature=a.temperature;Object.defineProperty(c,'world',{value:this,configurable:true,writable:true,enumerable:false});for(const ant of c.ants)occ[ant.p]++}
 this.reindex()
 }

 allocateUnderground(x,z){
  const a=this.colonies[0];if(!a.landscape||!a.valid(x,z,0)||a.valid(x,z,1))return false;
  const r=makeRegions(a);if(!r.allocate(x,z))return false;
  installRegions(a,r);for(const c of this.colonies.slice(1))installRegions(c,r,a);
  this.reindex();return true
 }
 get tick(){return this.colonies[0].tick}
 get scenario(){return this.colonies[0].scenario}
 get ants(){return this.colonies.flatMap(c=>c.ants)}
 get brood(){return this.colonies.flatMap(c=>c.brood)}
 get granaries(){return this.colonies.flatMap(c=>c.granaries)}
 get gardens(){return this.colonies.flatMap(c=>c.gardens)}
 ownerOf(a){return this.owners.get(a)}
 reindex(){this.cells=new Map();this.owners=new Map();this.indices=new Map(this.colonies.map((c,i)=>[c,i]));this.counts=this.colonies.map(c=>new Uint8Array(c.n));for(const c of this.colonies)for(const a of c.ants)this.addAgent(a,c)}
 colonyIndex(c){return this.indices.get(c)}
 foreignNearby(c,p){const counts=this.counts[this.colonyIndex(c)];if(c.occ[p]>counts[p])return true;for(const i of c.neighbors(p))if(c.occ[i]>counts[i])return true;return false}
 addAgent(a,c){this.counts[this.colonyIndex(c)][a.p]++;this.owners.set(a,c);let bucket=this.cells.get(a.p);if(!bucket)this.cells.set(a.p,bucket=new Set());bucket.add(a)}
 removeAgent(a){const c=this.ownerOf(a);if(c)this.counts[this.colonyIndex(c)][a.p]--;const bucket=this.cells.get(a.p);bucket?.delete(a);if(bucket?.size===0)this.cells.delete(a.p);this.owners.delete(a)}
 moveAgent(a,from,to){const counts=this.counts[this.colonyIndex(this.ownerOf(a))];counts[from]--;counts[to]++;const old=this.cells.get(from);old?.delete(a);if(old?.size===0)this.cells.delete(from);let bucket=this.cells.get(to);if(!bucket)this.cells.set(to,bucket=new Set());bucket.add(a)}
 rivals(c,p){const out=[];if(!this.foreignNearby(c,p))return out;for(const i of [p,...c.neighbors(p)])for(const b of this.cells.get(i)??[])if(this.ownerOf(b)!==c&&b.injury<1)out.push(b);return out}
 rivalWeight(a,p,c){const memory=rivalMemoryWeight(c,a,p);if(!this.foreignNearby(c,p))return memory;let count=0;for(const i of [p,...c.neighbors(p)])for(const b of this.cells.get(i)??[])if(this.ownerOf(b)!==c&&b.injury<1)count+=threat(a,b);if(!count)return memory;const caution=c.landscape?interactionProfile(c).avoid*(a.returning?1.3:1)*(1+a.injury):1;return memory*(a.size>1.35?1/(1+count*.12*caution/c.profile.settings.aggression):1/(1+count*.65*caution/c.profile.settings.aggression))}
 recordRival(c,other,key){let r=c.rivalRecords.find(v=>v.other===other.idBase);if(!r){r={other:other.idBase,encounters:0,retreats:0,attacks:0,raids:0};c.rivalRecords.push(r)}r[key]++}
 encounter(a,c){
 if(!c.landscape)return this.legacyEncounter(a,c);
 if(a.queen||a.injury>=1||!this.foreignNearby(c,a.p))return;
 const rivals=this.rivals(c,a.p).filter(b=>Math.abs((a.climbHeight??0)-(b.climbHeight??0))<.4&&(!(a.climbHeight>0||b.climbHeight>0)||a.p===b.p));
 if(!rivals.length)return;
 const b=rivals[Math.floor(c.rand()*rivals.length)],other=this.ownerOf(b),d=encounterDecision(c,a,other,b);
 c.stats.rivalEncounters++;this.recordRival(c,other,'encounters');if(d.risk<=0){c.stats.rivalTolerance++;return}
 rememberRival(c,a,a.p,d.risk);
 if(c.rand()<d.retreat*.45){rememberDanger(c,a,b.p,'retreat',d.risk);c.stats.rivalRetreats++;this.recordRival(c,other,'retreats');c.observeInteraction?.('retreat',a,b);return}
 c.alarm[a.p]=Math.min(10,c.alarm[a.p]+d.risk*(d.home?.24:.06));
 if(c.rand()<.045*d.hostility){
  b.injury=Math.min(1,b.injury+.055*a.size);a.injury=Math.min(1,a.injury+.018*b.size);
  c.stats.rivalAttacks++;this.recordRival(c,other,'attacks');c.observeInteraction?.('fight',a,b);other.observeInteraction?.('injured',b);
  other.alarm[b.p]=Math.min(10,other.alarm[b.p]+.65);
  rememberDanger(other,b,a.p,'retreat',d.risk);
 }else c.stats.rivalTolerance++;
 }
 legacyEncounter(a,c){if(a.queen||a.injury>=1||!this.foreignNearby(c,a.p))return;const rivals=this.rivals(c,a.p).filter(b=>Math.abs((a.climbHeight??0)-(b.climbHeight??0))<.4&&(!(a.climbHeight>0||b.climbHeight>0)||a.p===b.p));if(!rivals.length)return;c.stats.rivalEncounters++;const b=rivals[Math.floor(c.rand()*rivals.length)],other=this.ownerOf(b),risk=threat(a,b);if(risk<=0)return;rememberRival(c,a,a.p,risk);rememberRival(other,b,b.p,risk);c.alarm[a.p]=Math.min(10,c.alarm[a.p]+.08*risk);const localRisk=(a.size>1.35?.065:.022)*(a.returning?.5:1)*risk*c.profile.settings.aggression;if(c.rand()<localRisk){b.injury+=.055*a.size; a.injury+=.018*b.size;c.stats.rivalAttacks++;c.observeInteraction?.('fight',a,b);other.observeInteraction?.('injured',b);other.alarm[b.p]=Math.min(10,other.alarm[b.p]+.3);if(c.stats.rivalAttacks%20===1)c.note('rival contact',a.p)}}
 add(type,x,z,y=0,amount=20){const ok=this.colonies[0].add(type,x,z,y,amount);if(type==='rain')for(const c of this.colonies)c.rain=this.colonies[0].rain;return ok}
 setTemperature(temp){if(Number.isFinite(temp))for(const c of this.colonies)c.temperature=c.clamp(temp,0,60)}
 step(){const a=this.colonies[0];applyScenario(a,a.tick);a.rain*=.999;
 for(const c of this.colonies){c.rain=a.rain;c.temperature=a.temperature;c.tick++}
 a.environmentStep(true);
 // Synchronize shared lists before any workers act, including after decay.
 for(const c of this.colonies.slice(1)){for(const k of SHARED_LISTS)c[k]=a[k];c.environmentStep(false)}
 // Rotate priority so every colony is first equally often.
 const n=this.colonies.length,offset=(a.tick-1)%n;
 for(let i=0;i<n;i++)this.colonies[(i+offset)%n].agentStep();
 a.predatorStep(this.ants);
 for(const c of this.colonies.slice(1))for(const k of SHARED_LISTS)c[k]=a[k];
 for(const c of this.colonies){updateNestLifecycle(c);deteriorateVacantNests(c)}
 flushExterior(this);
 }

 metrics(){return {tick:this.tick,scenario:this.scenario,colonies:this.colonies.map(c=>({species:c.profile.id,rivalRecords:c.rivalRecords,...c.metrics()})),food:this.colonies[0].food.reduce((s,f)=>s+f.amount,0)}}
 invariant(){const first=this.colonies[0];if(this.colonies.some(c=>c.n!==first.n||JSON.stringify(regionRecords(c))!==JSON.stringify(regionRecords(first))))return 'underground region mismatch';if(!uniqueHomes(this.colonies))return 'overlapping or invalid homes';const a=this.colonies[0];for(const b of this.colonies.slice(1)){if(a.tick!==b.tick||a.temperature!==b.temperature||a.rain!==b.rain)return 'world clock/climate';for(const k of SHARED_FIELDS.concat(SHARED_LISTS,['occ']))if(a[k]!==b[k])return 'unshared '+k;}const occ=new Uint16Array(a.n);const ids=new Set(),projectCells=new Set();for(const c of this.colonies){for(const s of c.secondaryNests){for(const q of [s.p,...s.cells]){if(projectCells.has(q))return 'overlapping secondary projects';projectCells.add(q)}}if(c.rivalRecords.some(r=>!this.colonies.some(other=>other.idBase===r.other)))return 'unknown rival record';const ok=c.invariant(true);if(ok!==true)return ok;for(const x of c.ants.concat(c.brood)){if(ids.has(x.id))return 'duplicate world id';ids.add(x.id)}for(const ant of c.ants){occ[ant.p]++;if(this.ownerOf(ant)!==c||!this.cells.get(ant.p)?.has(ant))return 'world spatial index'}}for(let p=0;p<a.n;p++){let count=0;for(const v of this.counts)count+=v[p];if(occ[p]!==a.occ[p]||occ[p]>(a.landscape&&a.isSurface(p)?6:3)||count!==occ[p])return 'shared occupancy'}return layersValid(a,this.ants)?true:'shared layer occupancy'}
}
