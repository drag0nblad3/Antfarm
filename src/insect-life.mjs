// Explicit life stages for non-parasitoid surface arthropods. Day lengths
// are provisional model parameters, not field measurements. Legacy adults
// have no stage property; their age and reproductive credit are preserved.
const profiles={
 springtail:{egg:4,juvenile:8},beetle:{egg:5,juvenile:18,pupa:8},
 cricket:{egg:8,juvenile:20},grasshopper:{egg:12,juvenile:25},
 ladybird:{egg:4,juvenile:12,pupa:6},spider:{egg:9,juvenile:24}
};
export const lifeStage=b=>b.stage??'adult';
export const canReproduce=b=>lifeStage(b)==='adult';
export const mobileStage=b=>!['egg','pupa'].includes(lifeStage(b));
export function sizeFactor(b){return ({egg:.25,juvenile:.62,pupa:.45,adult:1})[lifeStage(b)]??1}
export function lifeRate(temp){return Math.max(0,Math.min(1.35,(temp-8)/16,(42-temp)/12))}
export function advanceLife(c,b,dt,diet,flood){
 const profile=profiles[b.kind],stage=lifeStage(b);
 if(!profile||stage==='adult')return 'adult';
 const rate=lifeRate(c.effectiveTemperature());
 const feeding=stage==='juvenile';
 if(feeding)b.energy=Math.max(0,Math.min(1,b.energy+dt*(diet*.12-.045)));
 b.health=Math.max(0,(b.health??1)-dt*(.002+Math.max(0,flood)*.13+(feeding&&b.energy<.1?.06:0)));
 if(b.health<=0||b.energy<=0)return 'dead';
 b.progress=Math.min(1,b.progress+dt*rate*(feeding?Math.min(1,b.energy*1.6):1)/profile[stage]);
 if(b.progress>=1){b.stage=stage==='egg'?'juvenile':stage==='juvenile'&&profile.pupa?'pupa':'adult';b.progress=0;b.age=0;b.offspringCredit=0;
  if(b.stage==='adult')b.energy=Math.min(1,b.energy+.05);
  return 'transition';
 }
 return stage;
}
export function validLife(b){
 if(b.stage==null)return b.progress==null;
 const p=profiles[b.kind];
 return !!p&&['egg','juvenile','pupa','adult'].includes(b.stage)&&(b.stage!=='pupa'||!!p.pupa)&&Number.isFinite(b.progress)&&b.progress>=0&&b.progress<=1;
}
