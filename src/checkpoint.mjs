import {isHybridSignal} from './signal-field.mjs';
import {Colony} from './colony.mjs';
import {initOdor,validOdor} from './recognition.mjs';
import {initTandem} from './tandem.mjs';
import {initPhysiology} from './physiology.mjs';
import {World,SHARED_FIELDS,SHARED_LISTS} from './world.mjs';
const typed={soil:Uint8Array,moisture:Float32Array,trail:Float32Array,proteinTrail:Float32Array,alarm:Float32Array,digScent:Float32Array,waste:Float32Array,toilet:Float32Array,pathogen:Float32Array,mound:Uint32Array,occ:Uint8Array};
const scalars=['seed','rng','tick','nextId','cap','bioMinutes','rain','temperature'];
const lists=['granaries','gardens','ants','brood','food','predators','events','disturbances','features','runoff','wildlife'];
function encode(a){const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function decode(s,Type,length){if(typeof s!=='string'||s.length!==4*Math.ceil(length*Type.BYTES_PER_ELEMENT/3))throw Error('Invalid field size');const v=atob(s);if(v.length!==length*Type.BYTES_PER_ELEMENT)throw Error('Invalid byte length');const a=new Uint8Array(v.length);for(let i=0;i<v.length;i++)a[i]=v.charCodeAt(i);const out=new Type(a.buffer);if(Type===Float32Array&&out.some(v=>!Number.isFinite(v)||v<0))throw Error('Invalid numeric field');return out}
export function serializeColony(c){const result={schema:c.landscape?13:10,depth:c.d,landscape:c.landscape,surfaceSide:c.surfaceSide,worldRadiusM:c.worldRadiusM,terrainSeed:c.terrainSeed,foundingWorkers:c.foundingWorkers,foundingAid:c.foundingAid,foundingRemaining:c.foundingRemaining,genome:c.genome,nestX:c.nestX,idBase:c.idBase,species:c.profile.id,traits:c.profile.traits,scenario:c.scenario,stats:c.stats,fields:{}};for(const k of scalars.concat(lists))result[k]=c[k];for(const [k,T] of Object.entries(typed))result.fields[k]=isHybridSignal(c[k])?{core:encode(c[k].core),surface:c[k].entriesSorted()}:encode(c[k]);return JSON.stringify(result)}
export function restoreColony(text){
 if(typeof text!=='string'||text.length>8_000_000)throw Error('Checkpoint is too large');
 const v=JSON.parse(text);if(![3,4,5,6,7,8,9,10,11,12,13].includes(v?.schema)||!Number.isInteger(v.seed)||v.seed<0||v.seed>4294967295||!Number.isInteger(v.cap)||v.cap<17||v.cap>(v.schema>=7?999:1000)||!Number.isFinite(v.bioMinutes)||v.bioMinutes<=0||v.bioMinutes>1440)throw Error('Incompatible checkpoint');
 const c=new Colony(v.seed,{depth:v.depth??15,landscape:v.landscape===true,surfaceSide:v.surfaceSide??0,worldRadiusM:v.worldRadiusM??undefined,terrainSeed:v.terrainSeed??undefined,cap:v.cap,bioMinutes:v.bioMinutes,species:v.species,traits:v.traits,scenario:v.scenario,genome:v.genome,foundingWorkers:v.foundingWorkers??10,foundingAid:v.foundingAid??'none',nestX:v.nestX??32,idBase:v.idBase??0});
 for(const k of scalars){if(!Number.isFinite(v[k]))throw Error('Invalid scalar '+k);c[k]=k==='cap'?Math.min(999,v[k]):v[k]}
 if(v.schema>=7){if(![6,8,10].includes(v.foundingWorkers)||!['none','reserve','cache'].includes(v.foundingAid)||!Number.isFinite(v.foundingRemaining))throw Error('Invalid founding record');c.foundingRemaining=v.foundingRemaining}
 if(!Number.isInteger(c.rng)||c.rng<=0||c.rng>4294967295||!Number.isSafeInteger(c.tick)||c.tick<0||!Number.isSafeInteger(c.nextId)||c.nextId<0||c.rain<0||c.rain>1||c.temperature<0||c.temperature>60)throw Error('Invalid world state');
 for(const [k,T] of Object.entries(typed)){const field=c[k],raw=v.fields?.[k];if(isHybridSignal(field)){if(typeof raw==='string')field.set(decode(raw,T,field.length));else{if(v.schema<11||!raw||!Array.isArray(raw.surface)||raw.surface.length>field.surfaceCount)throw Error('Invalid sparse signal');field.core.set(decode(raw.core,T,field.core.length));let last=-1;for(const entry of raw.surface){if(!Array.isArray(entry)||entry.length!==2)throw Error('Invalid sparse entry');const [p,value]=entry;if(!Number.isInteger(p)||p<=last||p>=field.surfaceCount||!Number.isFinite(value)||value<=0||!Number.isFinite(Math.fround(value)))throw Error('Invalid sparse entry');field[p]=value;last=p}}}else c[k]=decode(raw,T,field.length)}
 for(const k of lists){if((k==='granaries'||k==='features'&&v.schema<12||['runoff','wildlife'].includes(k)&&v.schema<13)&&v[k]==null){c[k]=[];continue}if(!Array.isArray(v[k])||v[k].length>(k==='ants'||k==='brood'?1000:10000))throw Error('Invalid list '+k);c[k]=v[k]}
 for(const a of c.ants){if(a.surfaceCredit!=null&&(!Number.isFinite(a.surfaceCredit)||a.surfaceCredit<0||a.surfaceCredit>=1))throw Error('Invalid travel credit');if(v.schema<9&&a.water==null)initPhysiology(a);if(v.schema<10){a.recentPositions??=[];a.taskHistory??=[];a.stall??=0}if(!Array.isArray(a.recentPositions)||a.recentPositions.length>8||a.recentPositions.some(p=>!Number.isInteger(p)||p<0||p>=c.n)||!Array.isArray(a.taskHistory)||a.taskHistory.length>12||a.taskHistory.some(h=>!h||!Number.isInteger(h.tick)||h.tick<0||h.tick>c.tick||!['queen','idle','forage','nurse','dig','clean','rest'].includes(h.task))||!Number.isInteger(a.stall)||a.stall<0||a.stall>30)throw Error('Invalid local memory');if(!Number.isFinite(a.water)||a.water<0||a.water>1||!Array.isArray(a.experience)||a.experience.length!==5||a.experience.some(v=>!Number.isFinite(v)||v<0||v>1)||!Number.isSafeInteger(a.returnPulse)||![-1,0,1].includes(a.returnOutcome))throw Error('Invalid physiology');if(v.schema<5){initOdor(c,a);initTandem(a)}if(!validOdor(a)||!Array.isArray(a.tandemRoute)||a.tandemRoute.length>220||!Number.isFinite(a.tandemUntil)||![null,'leader','follower'].includes(a.tandemRole)||a.partner!==null&&!Number.isSafeInteger(a.partner))throw Error('Invalid recognition/tandem state')}
 const isPos=p=>Number.isInteger(p)&&p>=0&&p<c.n;
 const finite=(a,keys)=>keys.every(k=>typeof a[k]==='number'&&Number.isFinite(a[k]));
 if(c.ants.some(a=>!a||!isPos(a.p)||!isPos(a.prev)||!finite(a,['id','size','returnSignal','age','energy','crop','protein','contamination','infection','injury','trailStrength','decision','trip','memoryIndex'])||!Array.isArray(a.thresholds)||a.thresholds.length!==5||a.thresholds.some(t=>!Number.isFinite(t)||t<=0)||!['sugar','protein'].includes(a.foodGoal)||!['sugar','protein'].includes(a.memoryFood)||!['queen','idle','forage','nurse','dig','clean','rest'].includes(a.task)||a.tandemRoute.some(p=>!isPos(p))||!Array.isArray(a.route)||a.route.length>220||a.route.some(p=>!isPos(p))||!Array.isArray(a.memory)||a.memory.length>221||a.memory.some(p=>!isPos(p))))throw Error('Invalid ant record');
 if(c.brood.some(b=>!b||!isPos(b.p)||!finite(b,['id','nutrition','progress'])||!['egg','larva','pupa'].includes(b.stage)))throw Error('Invalid brood');
 if(c.food.some(f=>!f||!isPos(f.p)||!c.isSurface(f.p)||!finite(f,['amount','capacity','aphids'])||f.amount<0||!['sugar','protein','aphids','insects','seeds','leaves'].includes(f.type)))throw Error('Invalid food');
 if(c.granaries.some(g=>!g||!isPos(g.p)||!finite(g,['amount'])||g.amount<0))throw Error('Invalid granary');
 if(c.gardens.some(g=>!g||!isPos(g.p)||!finite(g,['biomass','substrate','health'])))throw Error('Invalid garden');
 if(c.ants.some(a=>a.material!=null&&(!['seeds','leaves','fungus'].includes(a.material.type)||!Number.isFinite(a.material.amount)||a.material.amount<=0)))throw Error('Invalid material');
 if(c.ants.some(a=>a.material?.type==='fungus'&&(!isPos(a.material.target)||!Number.isFinite(a.material.health)||a.material.health<0||a.material.health>1)))throw Error('Invalid fungal fragment');
 if(c.predators.some(p=>!p||!isPos(p.p)||!c.isSurface(p.p)||!finite(p,['age','health'])))throw Error('Invalid predator');
 if(c.disturbances.some(d=>!d||!isPos(d.p)||!finite(d,['remaining'])))throw Error('Invalid disturbance');
 const ids=c.ants.concat(c.brood).map(a=>a.id);if(ids.some(id=>!Number.isSafeInteger(id)||id<c.idBase||id>=c.nextId)||new Set(ids).size!==ids.length)throw Error('Invalid individual IDs');
 if(!v.stats||typeof v.stats!=='object')throw Error('Invalid statistics');
 for(const k of Object.keys(c.stats)){if(['runoffInput','runoffEvap','runoffSeep','canopyCrossings','wildPreyCaught','climbs','poolDrinks','constructionCues','nurseryCues','storageCues','gardenSpaceCues','trafficCues','blockedMoves','alternativeSteps','contestedHarvests','waterLost','waterDrunk','waterMetabolic','waterFood','waterShared','waterSharedEvents','dehydrationDeaths','queenDehydrationDeaths','successfulReturns','failedReturns','departureDelays','taskSwitches','broodDiseaseMoves','hygieneExcavations','gardenSplits','fungusMoved','fungusLostInTransit','hygienicWaste','isolatingTicks','unloadedTrips','metabolicDemand','fungusNutritionWaste','deathStarvation','deathInjury','deathNatural','deathInfected','queenDeathStarvation','queenDeathInjury','majorBirths','repleteTransitions','eggProteinUsed','fungusGrowth'].includes(k)&&v.stats[k]==null)continue;if(v.schema<8&&['seedNutritionWaste','fungusConsumed'].includes(k)&&v.stats[k]==null)continue;if(v.schema<7&&k==='foundingAidUsed'&&v.stats[k]==null)continue;if(v.schema<5&&['tandemStarts','tandemSuccess','tandemLost','odorExchanges'].includes(k)&&v.stats[k]==null||['seedStored','seedSpoiled'].includes(k)&&v.stats[k]==null||v.schema===3&&['rivalEncounters','rivalAttacks'].includes(k)&&v.stats[k]==null)continue;if(!Number.isFinite(v.stats[k])||v.stats[k]<0)throw Error('Invalid statistic '+k);c.stats[k]=v.stats[k]}
 if(v.stats.lostSoil!=null){if(!Number.isFinite(v.stats.lostSoil)||v.stats.lostSoil<0)throw Error('Invalid lost soil');c.stats.lostSoil=v.stats.lostSoil}
 const ok=c.invariant();if(ok!==true)throw Error(ok);return c;
}

export function serializeWorld(w,active=0){
 const records=w.colonies.map(c=>{const occ=new Uint8Array(c.n);for(const a of c.ants)occ[a.p]++;return JSON.parse(serializeColony({...c,occ}))});
 // Common arrays and resource objects are stored once. Occupancy is per-colony in the records.
 for(const k of SHARED_FIELDS)delete records[1].fields[k];for(const k of SHARED_LISTS)delete records[1][k];
 return JSON.stringify({worldSchema:1,active,records});
}
export function restoreWorld(text){
 if(typeof text!=='string'||text.length>16_000_000)throw Error('World checkpoint is too large');
 const v=JSON.parse(text);if(v?.worldSchema!==1||!Array.isArray(v.records)||v.records.length!==2||![0,1].includes(v.active))throw Error('Invalid world checkpoint');
 const [a,b]=v.records;if(!a?.fields||!b?.fields)throw Error('Invalid world fields');
 for(const k of SHARED_FIELDS)b.fields[k]=a.fields[k];for(const k of SHARED_LISTS)b[k]=a[k];
 const world=World.restore([restoreColony(JSON.stringify(a)),restoreColony(JSON.stringify(b))]);
 return {world,active:v.active};
}
