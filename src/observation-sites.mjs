// Observational clusters of actual contents, not assigned rooms or guaranteed chambers.
export function broodSites(c){
 const byCell=new Map();
 for(const b of c.brood){if(!byCell.has(b.p))byCell.set(b.p,[]);byCell.get(b.p).push(b)}
 const sites=[],remaining=new Set(byCell.keys());
 for(const p of [...remaining].sort((a,b)=>a-b)){if(!remaining.delete(p))continue;const cells=[p],brood=[];
  for(let i=0;i<cells.length;i++){const q=cells[i];brood.push(...byCell.get(q));for(const n of c.neighbors(q))if(remaining.delete(n))cells.push(n)}
  const sorted=cells.slice().sort((a,b)=>byCell.get(b).length-byCell.get(a).length||a-b),anchor=sorted[0];
  sites.push({id:'nursery:'+p,kind:'nursery',p:anchor,count:brood.length,label:'Brood cluster · '+brood.length+' individuals'});
 }
 return sites.sort((a,b)=>b.count-a.count||a.p-b.p);
}
export function observationSites(c){
 const queen=c.ants.find(a=>a.queen),sites=[{id:'entrance',kind:'entrance',p:c.entrance,label:'Nest entrance'}];
 if(queen)sites.push({id:'queen',kind:'queen',p:queen.p,label:'Living queen'});
 sites.push(...broodSites(c));
 for(const g of c.gardens.filter(g=>g.biomass>.01).sort((a,b)=>b.biomass-a.biomass||a.p-b.p))sites.push({id:'garden:'+g.p,kind:'garden',p:g.p,label:'Fungus · '+g.biomass.toFixed(1)+' biomass'});
 for(const g of c.granaries.filter(g=>g.amount>.01).sort((a,b)=>b.amount-a.amount||a.p-b.p))sites.push({id:'granary:'+g.p,kind:'granary',p:g.p,label:'Granary · '+g.amount.toFixed(1)+' seeds'});
 const stores=c.ants.filter(a=>a.replete).sort((a,b)=>b.crop-a.crop||a.id-b.id);for(const a of stores)sites.push({id:'replete:'+a.id,kind:'replete',p:a.p,label:'Replete '+a.id+' · '+a.crop.toFixed(2)+' crop'});
 for(const f of c.features??[]){const label=f.kind==='plant'?'Living plant · '+Math.round(f.health*100)+'% health':f.kind==='branch'?'Elevated branch':f.kind==='pool'?'Water pool · '+f.water.toFixed(2)+' reserve':'Decaying log · '+Math.round(f.decay*100)+'% decay';sites.push({id:'feature:'+f.p,kind:f.kind,p:f.p,label})}
 return sites.slice(0,160);
}
