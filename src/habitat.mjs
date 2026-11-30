// Initial habitat only. No intervention, resource rescue, or worker memory writes.
export function seedHabitat(c){
 const t=c.profile.settings,common=c.scenario==='common';
 const put=(type,x,z,amount,renewable=false)=>{if(c.add(type,x,z+Math.floor(c.d/2)-7,0,amount)&&renewable)c.food.at(-1).capacity=amount};
 const broad=c.d>15&&['baseline','common','distant','poor_habitat','climate_stress','productive','insect_meadow','aphid_meadow','canopy_meadow','parasitoid_habitat'].includes(c.scenario);
 // Redistribute distant background patches into the new margins, keeping the original
 // quantities, nearby founding resources and scripted intervention fixtures intact.
 put('sugar',13,broad?-3:4,40);put('protein',39,broad?19:11,20);put('insects',41,broad?-2:10,25);put('insects',24,broad?17:11,18);
 // Preserve the original intervention fixtures; adapt only the standard habitat and its control.
 if(!['baseline','common','distant','poor_habitat','climate_stress','productive','insect_meadow','aphid_meadow','canopy_meadow','parasitoid_habitat'].includes(c.scenario)){
  if(t.aphids){put('aphids',47,3,12);put('aphids',25,4,12)}
  if(t.seed){put('seeds',25,4,45);put('seeds',47,3,45)}
  if(t.fungus){put('leaves',25,4,60);put('leaves',47,3,60)}
  return;
 }
 // Independent deterministic placement, does not consume the behavioral RNG.
 const side=(c.seed&1)?-1:1, jitter=(c.seed>>>1)%3;
 const near=(type,dx,z,amount,renewable=false)=>put(type,c.nestX+side*dx,z+(c.nestZ-Math.floor(c.d/2)),amount,renewable);
 const far=(type,dx,z,amount,renewable=false)=>put(type,c.nestX-side*dx,z+(c.nestZ-Math.floor(c.d/2)),amount,renewable);
 // Every start has finite prey and renewable plant sugars, not a pantry in the nest.
 near('sugar',5+jitter,5,24,true);far('sugar',10,9,32,true);
 near('insects',6,10,20);
 if(common||t.aphids){near('aphids',5,8,12);far('aphids',12,3,12)}
 if(common||t.seed){near('seeds',5,9,45);far('seeds',12,4,45)}
 if(common||t.fungus){near('leaves',5,6,60);far('leaves',12,10,60)}
 if(common){c.temperature=24;return}
 if(t.replete){far('sugar',7,5,30,true)}
 if(t.tandem){near('sugar',3,5,12,true);far('insects',4,8,12)}
 if(t.majorChance){near('insects',7,4,32);far('protein',5,10,12)}
 if(t.aggression>1){far('insects',7,5,35);near('protein',8,8,16)}
 // Local founding nest moisture gradient, not permanent environmental assistance.
 for(let p=0;p<c.n;p++)if(!c.soil[p]&&!c.isSurface(p)&&c.dist(p,c.queenCell)<=5)
  c.moisture[p]=Math.min(.9,Math.max(.1,t.humidity+(c.moisture[p]-t.humidity)*.25));
 if(t.arid)for(let p=0;p<c.surfaceCount;p++)c.moisture[p]=.12;
 if(c.scenario==='productive'){
  // Fixed landscape productivity, not a population-responsive rescue. Additional patches remain discoverable.
  for(const [dx,z] of [[4,3],[9,11],[14,5],[18,10],[23,7]])for(const sign of [-1,1]){const x=c.nestX+sign*dx;if(x<0||x>=c.w)continue;const dz=c.nestZ-Math.floor(c.d/2);put('sugar',x,z+dz,55,true);put('insects',x,Math.min(14,z+2)+dz,38);if(t.seed)put('seeds',x,Math.max(0,z-2)+dz,65);if(t.fungus)put('leaves',x,z+dz,75);if(t.aphids)put('aphids',x,Math.max(0,z-1)+dz,20)}
 }
 if(c.landscape&&['baseline','common','distant','poor_habitat','climate_stress','productive','insect_meadow','aphid_meadow','canopy_meadow','parasitoid_habitat'].includes(c.scenario)){
  // Outer resources are finite, discoverable, and not signaled to individual ants.
  const radii=[.27,.40,.44];for(let j=0;j<6;j++){const u=((c.seed%97)/97+j/6)*Math.PI*2,r=radii[j%3]*c.surfaceW,x=Math.round(c.nestX+Math.cos(u)*r),z=Math.round(c.nestZ+Math.sin(u)*r);if(!c.valid(x,z,0))continue;const type=j%3===0?'sugar':t.fungus?'leaves':t.seed?'seeds':'insects';c.add(type,x,z,0,j%3===0?35:24);if(type==='sugar')c.food.at(-1).capacity=35}
 }
 if(c.landscape&&c.scenario==='insect_meadow')for(const [dx,z] of [[4,3],[8,11],[14,6]]){near('insects',dx,z,14);far('insects',dx,z,14)}
 if(c.landscape&&['aphid_meadow','canopy_meadow'].includes(c.scenario))for(const [dx,z] of [[4,4],[6,9],[9,6]]){near('aphids',dx,z,14);far('aphids',dx,z,14)}
 if(c.scenario==='distant')for(const f of c.food){const [x,z]=c.xyz(f.p),dir=x===c.nestX?side:Math.sign(x-c.nestX);f.p=c.id(Math.max(c.minX,Math.min(c.minX+c.surfaceW-1,x+dir*10)),z,0)}
 if(c.scenario==='poor_habitat')for(const f of c.food){f.amount*=.35;f.capacity*=.35;f.aphids*=.35}
 if(c.scenario==='climate_stress'){c.temperature=Math.min(42,t.temp+8);for(let p=0;p<c.n;p++)if(!c.soil[p]&&!c.isSurface(p)&&c.dist(p,c.queenCell)<=5)c.moisture[p]=t.arid?.75:.20}
}
