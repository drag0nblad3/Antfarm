// Scenario scheduling is deterministic, runs inside Colony.step, and is persisted by ID and tick.
const event=(tick,type,x,z,y,amount)=>({tick,type,x,z,y,amount});
export const SCENARIOS=Object.freeze({
 canopy_meadow:{name:'Canopy honeydew meadow',description:'Aphid patches on climbable plants, with ladybirds able to climb and move between branches.',events:[]},
 parasitoid_habitat:{name:'Phorid habitat',description:'A small initial parasitoid population near suitable host colonies; later generations depend on successful parasitism.',events:[]},
 insect_meadow:{name:'Insect-rich meadow',description:'Several localized prey, shelter and predator habitats encourage hunting and avoidance.',events:[]},
 aphid_meadow:{name:'Honeydew meadow',description:'Ground-level aphid populations, competing honeydew sources and ladybird predation.',events:[]},
 seasonal:{name:'Changing seasons',description:'A yearly temperature cycle affects development and energy expenditure.',events:[]},
 baseline:{name:'Species habitat',description:'Nearby resources and founding moisture suit the selected traits, but still require discovery.',events:[]},
 common:{name:'Common habitat control',description:'Identical external resources and initial climate for each species at the same seed.',events:[]},
 productive:{name:'Productive landscape',description:'More widely distributed renewable plants and prey, independent of colony population.',events:[]},
 distant:{name:'Distant resources',description:'Species habitat with the same resource quantities displaced farther from the entrance.',events:[]},
 poor_habitat:{name:'Sparse species habitat',description:'Species habitat with reduced food quantities and renewable capacity.',events:[]},
 climate_stress:{name:'Unsuitable microclimate',description:'Species habitat with hot conditions and less suitable founding nest moisture.',events:[]},
 food_shift:{name:'Changing food landscape',description:'Two comparable sources disappear and a distant rich source appears.',events:[event(0,'removeFood',13,4,0,1),event(0,'sugar',9,7,0,50),event(0,'sugar',55,7,0,50),event(1200,'removeFood',9,7,0,1),event(1200,'removeFood',55,7,0,1),event(1200,'sugar',48,13,0,100)]},
 rain:{name:'Storm and flooding',description:'Rain begins, followed by a local chamber flood.',events:[event(600,'rain',0,0,0,20),event(900,'water',27,7,8,20)]},
 pathogen:{name:'Disease challenge',description:'A pathogen enters near the founding brood.',events:[event(600,'pathogen',27,7,8,20)]},
 predator:{name:'Predator pressure',description:'Two predators enter near the nest and a protein source.',events:[event(600,'predator',32,7,0,20),event(600,'predator',39,11,0,20)]},
 settling:{name:'Unstable ground',description:'Localized settling threatens the entrance area.',events:[event(600,'settle',30,7,6,20)]},
 drought:{name:'Heat and drought',description:'Temperature increases and surface moisture falls before recovery.',events:[event(600,'temperature',0,0,0,38),event(600,'dry',0,0,0,20),event(4200,'temperature',0,0,0,24)]},
 scarcity:{name:'Resource scarcity',description:'Few resources and reduced renewable surface patches.',events:[event(0,'scarcity',0,0,0,1)]},
 abundant:{name:'Abundant ecosystem',description:'More renewable resources, without guaranteed survival.',events:[event(0,'insects',28,10,0,45),event(0,'insects',43,5,0,45),event(0,'sugar',34,3,0,100),event(0,'seeds',27,2,0,80),event(0,'leaves',39,4,0,80),event(0,'aphids',34,12,0,24)]}
});
export function applyScenario(c,tick){const s=SCENARIOS[c.scenario];if(!s)throw Error('Unknown scenario');for(const e of s.events){if(e.tick!==tick)continue;if(e.type==='temperature')c.temperature=e.amount;else if(e.type==='dry'){for(let i=0;i<c.surfaceCount;i++)c.moisture[i]*=.15}else if(e.type==='scarcity'){for(const f of c.food){f.amount*=.2;if(f.capacity)f.capacity*=.25;if(f.aphids)f.aphids*=.25}}else {const x=e.y>0?e.x+c.nestX-32:e.x;c.add(e.type,x,e.z+(e.y>0?c.nestZ:Math.floor(c.d/2))-7,e.y,e.amount)}c.note('scenario: '+e.type,c.id(e.y>0?e.x+c.nestX-32:e.x,e.z+(e.y>0?c.nestZ:Math.floor(c.d/2))-7,e.y))}}
