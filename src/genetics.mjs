// Quantitative inheritance experiment. Dimensionless worker threshold predispositions, not real loci.
export const GENES=Object.freeze(['forage','nurse','dig','clean','rest']);
export function validateGenome(genome){return Array.isArray(genome)&&genome.length===GENES.length&&genome.every(x=>Number.isFinite(x)&&x>=.55&&x<=1.65)}
export function resolveGenome(genome){const g=genome??GENES.map(()=>1);if(!validateGenome(g))throw Error('Invalid threshold genome');return [...g]}
export function inheritGenome(mother,father,rng,mutation=.06){if(!validateGenome(mother)||!validateGenome(father)||!Number.isFinite(mutation)||mutation<0||mutation>.25)throw Error('Invalid parents or mutation');return mother.map((m,i)=>Math.max(.55,Math.min(1.65,(m+father[i])/2+(rng()+rng()-1)*mutation)))}
