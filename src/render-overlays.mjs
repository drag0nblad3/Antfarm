import {worldPosition} from './render-ants.mjs';
const colors={trail:[.92,.68,.12],proteinTrail:[.72,.30,.90],alarm:[1,.20,.12],moisture:[.18,.62,.94],pathogen:[.86,.22,.59],waste:[.64,.37,.14],digScent:[.96,.57,.18]};
export function overlayInstances(c,field,mode,cut,limit=1200){
 const source=c[field],color=colors[field];if(!source||!color)return [];
 const candidates=[];
 for(let p=0;p<c.n;p++){
  const value=source[p];if(value<(field==='moisture'?.30:field==='pathogen'?.10:.08))continue;
  const [x,z,y]=c.xyz(p);if(mode==='network'&&y===0||mode==='surface'&&y>0||mode==='cutaway'&&y>0&&z<cut)continue;
  if(c.soil[p]&&field!=='digScent')continue;
  const intensity=field==='moisture'||field==='pathogen'?Math.min(1,value):value/(.35+value);
  candidates.push({p,intensity});
 }
 // Strongest signals first, bounded rendering cost. Sparse 3D hints complement exact 2D fields.
 candidates.sort((a,b)=>b.intensity-a.intensity||a.p-b.p);
 const out=[];for(const {p,intensity} of candidates.slice(0,limit)){
  const [x,y,z]=worldPosition(c,p),r=.12+.28*intensity;
  out.push(x,y-.16,z,r,.035,r,0,...color.map(v=>v*(.55+.45*intensity)));
 }
 return out;
}
