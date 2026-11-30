// Traits are independently composable, not subclasses. Numerical coefficients are hypotheses.
const trait=(name,description,settings)=>Object.freeze({name,description,settings:Object.freeze(settings)});
export const TRAITS=Object.freeze({
 trail:trait('Mass trail recruitment','Success reinforces food-specific chemical trails.',{trail:1}),
 encounter:trait('Encounter recruitment','Successful returners stimulate nearby departures; no trail reinforcement.',{encounter:1}),
 aphids:trait('Aphid husbandry','Collect renewable honeydew and tend nearby aphid patches.',{aphids:true}),
 seed:trait('Seed processing','Carry seeds to the nest and process them into carbohydrate and protein.',{seed:true}),
 fungus:trait('Fungus cultivation','Carry vegetation, process it into substrate, and tend a living fungal garden.',{fungus:true}),
 majors:trait('Major workers','Larger workers have different thresholds and defensive strength.',{majorChance:.16,majorNutrition:.78}),
 polymorphic:trait('Size polymorphism','Worker sizes vary across a continuous range.',{polymorphic:true}),
 arid:trait('Dry climate physiology','Individual water reserves, dry-air losses and local hydration-sensitive departures.',{arid:true,temp:30,humidity:.28}),
 tropical:trait('Tropical physiology','Warmer development and higher preferred nest moisture.',{temp:28,humidity:.68}),
 temperate:trait('Temperate physiology','Moderate temperatures and seasonal slowdown.',{temp:24,humidity:.55,seasonal:true}),
 memory:trait('Route memory','Workers can reuse learned routes.',{memory:true}),
 hygiene:trait('Social immunity','Grooming and refuse transport respond to contamination.',{hygiene:true}),
 tandem:trait('Tandem recruitment','A knowledgeable worker leads one follower that learns the route by walking.',{tandem:true,eggRate:1.5}),
 aggressive:trait('Strong defensive response','Local threat increases attack likelihood and reduces avoidance.',{aggression:2.2}),
 replete:trait('Living food storage','Some workers develop enlarged crop capacity and tend to stay underground.',{replete:true}),
});
const profile=(name,scientific,traits,description,refs)=>Object.freeze({name,scientific,traits:Object.freeze(traits),description,refs:Object.freeze(refs)});
export const SPECIES=Object.freeze({
 lasius:profile('Black garden ant','Lasius niger',['trail','aphids','memory','hygiene','temperate'],'Honeydew, generalist foraging and route learning. Reference profile.',['https://doi.org/10.1371/journal.pone.0044501']),
 harvester:profile('Red harvester ant','Pogonomyrmex barbatus',['encounter','seed','arid','memory','hygiene'],'Seed processing and local successful-return encounters.',['https://doi.org/10.1086/339461','https://pubmed.ncbi.nlm.nih.gov/23717415/']),
 pheidole:profile('Big-headed ant','Pheidole dentata',['trail','majors','memory','hygiene','temperate'],'Major and minor workers, overlapping but distinct task tendencies.',['https://doi.org/10.1371/journal.pone.0031618']),
 atta:profile('Leafcutter ant','Atta cephalotes',['trail','fungus','polymorphic','tropical','hygiene'],'Plant collection, fungal cultivation and varying worker sizes.',['https://doi.org/10.1111/j.1365-2311.1979.tb00570.x','https://pmc.ncbi.nlm.nih.gov/articles/PMC11581030/']),
 rock:profile('Rock ant','Temnothorax albipennis',['tandem','memory','hygiene','temperate'],'One-to-one tandem recruitment; nest relocation not implemented.',['https://pubmed.ncbi.nlm.nih.gov/32414865/','https://doi.org/10.1093/beheco/ari020']),
 honeypot:profile('Honeypot ant','Myrmecocystus mexicanus',['trail','replete','arid','memory','hygiene'],'Replete workers retain and share enlarged carbohydrate reserves.',['https://www.desertmuseum.org/books/nhsd_ants.php']),
 fire:profile('Red imported fire ant','Solenopsis invicta',['trail','aphids','polymorphic','aggressive','tropical','hygiene'],'Size variation, honeydew mutualism and stronger local defense; rafting not implemented.',['https://animaldiversity.org/accounts/Solenopsis_invicta/','https://pubmed.ncbi.nlm.nih.gov/18419921/']),
 custom:profile('Experimental species','Artificial trait combination',['trail','aphids','memory','hygiene','temperate'],'Choose modules independently; not a real species.',[])
});
export function resolveSpecies(id='lasius',custom){
 if(!Object.hasOwn(SPECIES,id))throw Error('Unknown species');
 const p=SPECIES[id],ids=id==='custom'?(custom??p.traits):p.traits;
 if(!Array.isArray(ids)||ids.length>Object.keys(TRAITS).length||new Set(ids).size!==ids.length||ids.some(t=>!Object.hasOwn(TRAITS,t)))throw Error('Invalid trait collection');
 if(ids.filter(t=>['arid','tropical','temperate'].includes(t)).length>1)throw Error('Choose at most one climate physiology');
 const settings={trail:0,encounter:0,aphids:false,seed:false,fungus:false,majorChance:0,majorNutrition:.78,eggRate:3.5,polymorphic:false,arid:false,temp:24,humidity:.55,seasonal:false,memory:false,hygiene:false,replete:false,tandem:false,aggression:1};
 // Canonical trait order preserves deterministic custom profile identity.
 const traits=Object.keys(TRAITS).filter(t=>ids.includes(t));for(const t of traits)Object.assign(settings,TRAITS[t].settings);
 return {id,name:p.name,scientific:p.scientific,traits,settings};
}
