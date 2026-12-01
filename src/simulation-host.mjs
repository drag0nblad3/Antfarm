import {regionRecords,makeRegions} from './underground-fields.mjs';
import {Colony,LEGACY_DEPTH} from './colony.mjs';
import {World} from './world.mjs';
import {serializeColony,restoreColony,serializeWorld,restoreWorld} from './checkpoint.mjs';
// The host is sole simulation authority. Render snapshots omit internal search state.
const fields=['soil','moisture','trail','proteinTrail','alarm','digScent','waste','toilet','pathogen','mound'];
const antKeys=['id','p','prev','queen','nanitic','size','replete','task','foodGoal','returning','age','energy','water','experience','returnSignal','crop','protein','material','cargo','contamination','infection','injury','odor','template','thresholds','tandemRole','lastReason','recentPositions','taskHistory','stall','memory','route','carryingBrood','partner','climbHeight','nutritionSignal','rivalMemory','delivery','tunnelMemory','scout','scoutHistory','danger','preySignal','parasite','flyAvoidUntil','intrusion','foreignNestObservation','nestStress','nestObservations','nestReport','nestCommitment','nestPilot','secondaryWork','nestLink','nestTransfer','homeId','homeNest','homeRoutes','nestJourney','satelliteDuty','nurseryObservation','nurseryReport'];
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
export class SimulationHost {
 constructor({depth=LEGACY_DEPTH,landscape=false}={}){this.depth=depth;this.landscape=landscape;this.sim=new Colony(42,{depth,landscape});this.world=null;this.fieldCache=new WeakMap()}
 snapshot(requestedFields=fields,{delta=false,track=false}={}){
  const source=this.world?.colonies??[this.sim],layoutChanged=source.some(c=>this.layoutSizes?.get(c)!==c.n);this.layoutSizes??=new WeakMap();
  const chosen=layoutChanged?fields:Array.isArray(requestedFields)?fields.filter(k=>requestedFields.includes(k)):fields;
  if(track)for(const c of source)this.layoutSizes.set(c,c.n);
  const common=new Map(),transfer=[];
  const copy=(source,key)=>{if(!common.has(source)){const cacheable=key==='soil'||key==='mound',prior=cacheable?this.fieldCache.get(source):null;if(delta&&!layoutChanged&&prior&&prior.length===source.length&&source.every((v,i)=>v===prior[i])){common.set(source,undefined);return undefined}const value=source.slice();if(track&&cacheable)this.fieldCache.set(source,value.slice());common.set(source,value);transfer.push(value.buffer)}return common.get(source)};
  const colonies=(this.world?.colonies??[this.sim]).map(c=>({
   ...pick(c,['w','d','h','n','surfaceW','surfaceD','surfaceCount','minX','minZ','surfaceSide','landscape','rangeM','surfaceTravel','worldRadiusM','surfaceScaleM','terrainSeed','climateSeasonal','seed','tick','bioMinutes','temperature','rain','scenario','profile','genome','cap','entrance','queenCell','nestX','nestZ','idBase','foundingWorkers','foundingAid','foundingRemaining','food','predators','features','runoff','wildlife','territory','rivalRecords','primaryNest','nextNestId','secondaryNests','brood','gardens','granaries','events']),
   undergroundRegions:regionRecords(c),ants:c.ants.map(a=>pick(a,antKeys)),summary:c.metrics(),
   ...Object.fromEntries(chosen.map(k=>[k,copy(c[k],k)]).filter(([,v])=>v!==undefined))
  }));
  return {state:{colonies,shared:!!this.world},transfer};
 }
 command(msg,clock=()=>performance.now()){
  let result={},snapshot=true;
  switch(msg.type){
   case 'init':case 'observe':break;
   case 'advanceHour':{
    // Jump processing bypasses the normal wall-clock batch budget, never biological ticks.
    const minutes=this.sim.bioMinutes,steps=60/minutes;if(!Number.isSafeInteger(steps)||steps<1||steps>60)throw Error('Unsupported simulation hour');
    for(let i=0;i<steps;i++)(this.world??this.sim).step();result.steps=steps;break;
   }
   case 'advance':{
    if(!Number.isInteger(msg.steps)||msg.steps<1||msg.steps>60)throw Error('Invalid batch size');
    const begin=clock();let steps=0;const interactions=[],moves=[],colonies=this.world?.colonies??[this.sim];
    if(msg.observeInteractions===true)for(const c of colonies)c.observeInteraction=(kind,a,b,amount=0)=>{if(interactions.length>=96){if(!['infection','injured','birth','egg','recovery','replete','harvest','death'].includes(kind))return;const i=interactions.findIndex(e=>!['infection','injured','birth','egg','recovery','replete','harvest','death'].includes(e.kind));if(i<0)return;interactions.splice(i,1)}interactions.push({kind,tick:c.tick,actor:a.id,target:Number.isSafeInteger(b?.id)?b.id:null,from:a.p,to:b?.p??a.p,amount,resource:b?.type??null})};
    if(msg.observeMotion===true)for(const c of colonies)c.observeMotion=(id,from,to)=>moves.push({id,from,to});
    try{do{(this.world??this.sim).step();steps++}while(steps<msg.steps&&clock()-begin<18)}finally{for(const c of colonies){delete c.observeInteraction;delete c.observeMotion}}
    result.steps=steps;if(msg.observeInteractions===true)result.interactions=interactions;if(msg.observeMotion===true)result.moves=moves;break;
   }
   case 'new':{
    if(msg.shared){const w=new World(msg.seed,{landscape:this.landscape,depth:msg.config.depth??this.depth,scenario:msg.config.scenario,cap:msg.config.cap,foundingWorkers:msg.config.foundingWorkers,foundingAid:msg.config.foundingAid,colonies:[msg.config,...(msg.rivals??[msg.rival]).map(species=>({species}))]});this.world=w;this.sim=w.colonies[0]}
    else {const c=new Colony(msg.seed,{depth:this.depth,landscape:this.landscape,...msg.config});this.sim=c;this.world=null}
    result.active=0;break;
   }
   case 'add':result.ok=(this.world??this.sim).add(...msg.args);break;
   case 'temperature':{
    const v=msg.value;if(!Number.isFinite(v))throw Error('Invalid temperature');
    if(this.world)this.world.setTemperature(v);else this.sim.temperature=this.sim.clamp(v,0,60);
    break;
   }
   case 'save':result.checkpoint=this.world?serializeWorld(this.world,msg.active):serializeColony(this.sim);result.day=this.sim.metrics().days;snapshot=false;break;
   case 'load':{
    if(JSON.parse(msg.checkpoint).worldSchema){const v=restoreWorld(msg.checkpoint);this.world=v.world;this.sim=v.world.colonies[v.active];result.active=v.active}
    else{const c=restoreColony(msg.checkpoint);this.sim=c;this.world=null;result.active=0}
    break;
   }
   default:throw Error('Unknown simulation command');
  }
  if(!snapshot)return {result,transfer:[]};
  const view=this.snapshot(msg.type==='advance'||msg.type==='advanceHour'?msg.viewFields:fields,{delta:(msg.type==='advance'||msg.type==='advanceHour')&&msg.deltaTerrain===true,track:true});return {result:{...result,state:view.state},transfer:view.transfer};
 }
}
// Prototype supplies only existing pure coordinate helpers to rendering consumers.
// State has no RNG, occupancy or mutable simulation internals.
export function renderView(state){
 const colonies=state.colonies.map(c=>{const v=Object.assign(Object.create(Colony.prototype),c,{metrics:()=>c.summary});if(c.undergroundRegions?.length)v.regions=makeRegions(v,c.undergroundRegions);return v});
 if(!state.shared)return {sim:colonies[0],world:null};
 const world={colonies,ants:colonies.flatMap(c=>c.ants),brood:colonies.flatMap(c=>c.brood),gardens:colonies.flatMap(c=>c.gardens),granaries:colonies.flatMap(c=>c.granaries),ownerOf:a=>colonies.find(c=>a.id>=c.idBase&&a.id<c.idBase+1000000)};
 return {sim:colonies[0],world};
}

// A 3D advance may omit fields irrelevant to the visible view. Full snapshots are returned
// on initialization, new/load, interventions and explicit observation.
export function mergeRenderState(previous,state){
 if(!previous||previous.shared!==state.shared||previous.colonies.length!==state.colonies.length||previous.colonies.some((c,i)=>c.n!==state.colonies[i].n||c.d!==state.colonies[i].d||c.surfaceW!==state.colonies[i].surfaceW))return state;
 return {...state,colonies:state.colonies.map((c,i)=>({...previous.colonies[i],...c}))};
}
