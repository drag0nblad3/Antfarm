import {validNestLifecycle} from './nest-lifecycle.mjs';
// One record shape for every home. IDs are local to a colony and never
// inferred from the current entrance; the colony's idBase is the namespace.
// Compatibility fields remain until old relocation jobs are retired.
export function initializePrimary(c,cells){
 c.primaryNest={nestId:0,p:c.entrance,nursery:c.queenCell,cells:[...cells],created:0,lastWork:0,completed:0};
 c.nextNestId=1;
}
export function allNests(c){return [c.primaryNest??{nestId:0,p:c.entrance,nursery:c.queenCell,cells:[],created:0,lastWork:0,completed:0},...(c.secondaryNests??[])]}
export function nestById(c,id){return allNests(c).find(s=>s.nestId===id)??null}
export function allocateNestId(c){const id=c.nextNestId??1;c.nextNestId=id+1;return id}
export function registryRecord(c){return {primary:c.primaryNest,nextId:c.nextNestId}}
export function migrateRegistry(c,record){
 if(record!=null){
  if(!record.primary||!Number.isSafeInteger(record.nextId)||record.nextId<1)throw Error('Invalid nest registry');
  c.primaryNest=record.primary;c.nextNestId=record.nextId;
 }else{
  // Old records did not track primary cells. Reconstruct only the connected
  // open component reached from its nursery, excluding other reserved sites.
  const excluded=new Set(c.secondaryNests.flatMap(s=>s.cells)),seen=new Set(),queue=[];
  for(const p of [c.queenCell,c.id(...c.xyz(c.entrance).slice(0,2),1)])if(p!=null&&!c.soil[p]&&!excluded.has(p)&&!seen.has(p)){seen.add(p);queue.push(p)}
  for(let i=0;i<queue.length;i++)for(const q of c.neighbors(queue[i]))if(!c.isSurface(q)&&!c.soil[q]&&!excluded.has(q)&&!seen.has(q)){seen.add(q);queue.push(q)}
  if(!seen.has(c.queenCell))queue.push(c.queenCell);
  initializePrimary(c,queue);
  for(const s of c.secondaryNests){s.nestId=allocateNestId(c);s.nursery=s.cells[4]}
 }
 for(const a of c.ants)if(a.homeId==null){if(a.homeNest==null)a.homeId=0;else{const s=c.secondaryNests.find(s=>s.p===a.homeNest);if(s)a.homeId=s.nestId}}
}
export function validRegistry(c){
 const records=allNests(c),ids=new Set(),cells=new Set(),p=c.primaryNest;
 if(!p||p.nestId!==0||p.p!==c.entrance||p.nursery!==c.queenCell||!Number.isSafeInteger(c.nextNestId)||c.nextNestId<1)return false;
 for(const s of records){
  if(!validNestLifecycle(c,s))return false;
  if(!Number.isSafeInteger(s.p)||!c.isSurface(s.p)||!Number.isSafeInteger(s.nestId)||s.nestId<0||s.nestId>=c.nextNestId||ids.has(s.nestId)||!Array.isArray(s.cells)||s.cells.length>c.n-c.surfaceCount||!s.cells.includes(s.nursery))return false;
  ids.add(s.nestId);
  if(!Number.isSafeInteger(s.created)||s.created<0||s.created>c.tick||!Number.isSafeInteger(s.lastWork)||s.lastWork<s.created||s.lastWork>c.tick||s.completed!=null&&(!Number.isSafeInteger(s.completed)||s.completed<s.created||s.completed>c.tick))return false;
  for(const q of s.cells){if(!Number.isSafeInteger(q)||q<c.surfaceCount||q>=c.n||cells.has(q))return false;cells.add(q)}
 }
 return true
}
