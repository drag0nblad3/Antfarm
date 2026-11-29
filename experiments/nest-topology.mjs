// Observational only: never enters agent decisions.
export function nestTopology(c){
 const start=c.entrance,depth=new Map([[start,0]]),queue=[start],adj=new Map();
 for(let i=0;i<queue.length;i++){
  const p=queue[i],ns=c.neighbors(p).filter(q=>!c.soil[q]&&(!c.isSurface(q)||q===start));adj.set(p,ns);
  for(const q of ns)if(!depth.has(q)){depth.set(q,depth.get(p)+1);queue.push(q)}
 }
 const disc=new Map([[start,1]]),low=new Map([[start,1]]),parents=new Map(),cuts=new Set();
 let time=1,bridges=0;const stack=[{p:start,i:0,children:0}];
 while(stack.length){
  const f=stack.at(-1),ns=adj.get(f.p);
  if(f.i<ns.length){const q=ns[f.i++];if(!disc.has(q)){f.children++;parents.set(q,f.p);disc.set(q,++time);low.set(q,time);stack.push({p:q,i:0,children:0})}else if(q!==parents.get(f.p))low.set(f.p,Math.min(low.get(f.p),disc.get(q)));continue}
  stack.pop();const parent=parents.get(f.p);
  if(parent===undefined){if(f.children>1)cuts.add(f.p);continue}
  low.set(parent,Math.min(low.get(parent),low.get(f.p)));
  if(low.get(f.p)>disc.get(parent))bridges++;
  if(parents.has(parent)&&low.get(f.p)>=disc.get(parent))cuts.add(parent);
 }
 let edges=0,junctions=0,deadEnds=0,contaminatedCells=0,totalPathogen=0,maxDepth=0;
 for(const p of queue){const n=adj.get(p).length;edges+=n;if(n>=3)junctions++;if(n===1&&p!==start)deadEnds++;if(c.pathogen[p]>.28)contaminatedCells++;totalPathogen+=c.pathogen[p];maxDepth=Math.max(maxDepth,depth.get(p))}
 edges/=2;const bd=c.brood.filter(b=>depth.has(b.p)).map(b=>depth.get(b.p));
 const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
 return {reachableCells:queue.length-1,edges,cycles:edges-queue.length+1,bridges,articulationCells:cuts.size,junctions,deadEnds,maxDepth,queenDepth:depth.get(c.queenCell)??null,meanBroodDepth:mean(bd),disconnectedBrood:c.brood.length-bd.length,broodPathogen:mean(c.brood.map(b=>c.pathogen[b.p])),meanNestPathogen:totalPathogen/queue.length,contaminatedCells};
}
