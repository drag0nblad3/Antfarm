# Biological model and evidence ledger

## Design contract

Antfarm is an individual-based observation laboratory, not a strategy game. The initial profile is inspired by *Lasius niger* (black garden ant); parameters are provisional, not a validated species forecast. No global labor allocation, global food visibility, optimal trail finder or scripted tunnel/chamber generator beyond the initial nest. The queen lays eggs, not orders. Workers make stochastic decisions from their own state, a small neighborhood and individual route memory. Fixed seeds and explicit time steps permit experiments.

## Evidence and mathematical foundations

| Mechanism | Primary/peer-reviewed evidence | Current approximation / calibration |
|---|---|---|
| Founding | [Claustral colony founding is limited by body condition (2024)](https://academic.oup.com/biolinnean/article/142/4/397/7342048) | One queen + 10 nanitics + 6 brood in two pre-cut chambers: post-founding scenario, not literal first day. Queen-only founding mode deferred. |
| Task regulation | [Gordon, Ecology of collective behavior in ants (2019)](https://doi.org/10.1146/annurev-ento-011118-111923); [response-threshold verification (2019)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6586672/) | Individual thresholds sampled once, local stimuli, response P=s²/(s²+θ²), stochastic activation and temporary persistence, age bias. Thresholds and rates uncalibrated. |
| Recruitment | [Grüter et al. negative feedback (2012)](https://doi.org/10.1371/journal.pone.0044501); [Czaczkes et al. route learning](https://pubmed.ncbi.nlm.nih.gov/22972897/) | Successful trips reinforce a local scalar trail, saturation and cell crowding reduce attraction. Personal route breadcrumbs; no globally optimal route. |
| Steering | [Perna et al. (2012), Argentine ants](https://doi.org/10.1371/journal.pcbi.1002592) | Cross-species inspiration only: saturating local concentration bias rather than fitted continuous Weber-law steering. |
| Food flow | [Data-driven trophallaxis network (2022)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9655576/) | Each worker has own crop and energy; contact transfers sugar to less-filled ants. Protein carried to larvae; nutritional needs affect behavior. No global food bank. |
| Digging | [Toffin et al. shape transition (2009)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2773997/); [Agitated ants (2023), fire ants](https://pmc.ncbi.nlm.nih.gov/articles/PMC10189599/) | Accessible adjacent granules, local digging cue with saturation, crowding slows excavation, carry single pellet to surface. Cross-species rules are explicitly marked. |
| Physical soil | [Unearthing real-time 3D ant tunneling mechanics (2021)](https://doi.org/10.1073/pnas.2102267118) | Packed lattice, not discrete-element contact forces; force chains, arching, collapse and soil packing need a separate model. |
| Aphid husbandry | [Ant-tended aphid colonies (2018)](https://doi.org/10.1371/journal.pone.0204019) | Aphid growth and honeydew replenishment, predator pressure and nearby ant protection. No fungal agriculture in this species; specialized species profiles later. |
| Sanitation | [Czaczkes et al. nest etiquette (2015)](https://doi.org/10.1371/journal.pone.0118376); [Distant corpse removal (2012)](https://pubmed.ncbi.nlm.nih.gov/22955492/) | Solid waste and corpses transported away; separate toilet field; local contamination and grooming. Generic disease hazard, not pathogen ecology. |
| Life cycle | [Lasius niger experimental founding (2023)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10087202/) | Egg, larva, pupa, adult; 12/18/12 nominal days at favorable temperature as initial fit to roughly six-week development. Degree-temperature approximation, nutrition-dependent larvae, nanitic vs normal mortality; exact stage durations not independently calibrated. |

## Space, time, scaling

Overworld is x-z (64 × 15); subsurface is x-z-depth with 37 underground levels, deliberately thin for observation. Each cell contains 0–5 removable pellets, 255 is obstacle, zero is traversable. Occupancy limited to three agents. Granules are coarse physical units, not individual rendered sand grains or calibrated millimeters. Initial nest is hand-seeded; worker excavation thereafter is local. Cross section is a view of actual depth layers, not a fake 2D tunnel image.

One step represents four nominal biological minutes by default. This accelerates metabolism/development relative to discrete movement; neither spatial nor temporal scales are calibrated. Pheromone updates every 12 ticks: P_i'=(1-λ)[(1-D)P_i + incoming diffusion], with local air-only neighbor sharing. Different fields use different λ,D. Local feeding, encounters and stochastic decisions run each tick. Rain changes moisture, temperature modulates brood development. No automatic respawn after extinction.

Default population cap is 280 **individual adults and brood combined**, a computational and observational scaling choice, not real species carrying capacity. The founding 11 adults are actual simulated agents; increasing colony size is not achieved by making a worker suddenly represent hundreds of ants. A nonlinear display-only real-colony comparison could be added later but would not be used to multiply food or encounters without validation. Actual mature colonies can greatly exceed this cap.

## Experiments to validate before adding complexity

1. Two equal food sources with paired seeds; distribution and symmetry breaking, then add a richer alternative or remove first source. Measure time to discovery, trail strength, delivery, recovery and congestion.
2. Change brood demand, remove workers, introduce starvation; examine task diversity, crop distribution, larval survival, recovery and extinction (not optimize to always survive).
3. Compare digging at 10/50/150 workers; record pellets carried, chamber topology, width, dead ends and congestion. Calibrate arching against granular research before implementing dynamic collapse.
4. Aphid/predator experiments, rain/flood and contamination interventions; quantify mortality and changes in foraging.
5. Fit parameter distributions against published curves with paired-seed replications; report confidence intervals and failures. No single successful run establishes accuracy.

## Known limitations and roadmap

- Initial implementation uses broad, dimensionless rates. The source studies include other ant species; their fitted parameters cannot be blindly transferred.
- Underground navigation uses a bias toward familiar entrance/queen coordinates, a stand-in for local home-range cues; it is not an exact model of ant path integration.
- Brood is clustered near the queen; relocation under moisture stress is rudimentary. No egg sex allocation, alates, mating, diapause, multiple colonies, fungal farming, full disease transmission, flooding displacement, true fluid or DEM mechanics yet.
- Soil dropped on death is tracked as lost cargo and represented as waste; no grain collision or re-packing yet.
- Aphid patches are not simulated individual insects; no plant physiology, separate water uptake, hunting prey or full nutritional stoichiometry yet.
- Visualization is a 2D top view plus selectable slices of a flattened 3D voxel space. No perspective 3D renderer or native Android package yet.
- Keep browser playback and deterministic headless tests separated. A future Godot renderer must consume the same semantics, not introduce an alternate simulation.

## Devtools integration

Reviewed drag0nblad3/Devtools at 5b9bf1de3a7d99bd2929fcbe5633eacc4d3266cd. Reuse seeded trial/replay orchestration and parallel worker batches for calibration, performance gates, spatial hash and bounded queries when profiling warrants them, 3D mesh/instancing and UI audit later. The provided particle constraints and support DAG do not solve granular contact force chains; no pretending they do. The centralized assignment solver, shortest-path and beam planning are specifically inappropriate as ant decision policies. The optional adapter snapshots in 100-tick chunks to satisfy Devtools' plain-JSON contract, includes PRNG and fields, and reports finite numeric outcomes. See README for usage.

## Second ecology pass

Success-gated trail deposits prevent aborted trips from refreshing stale route memory. Neighbor moisture flux moves moisture between open and porous cells, distinct from rain and drying. Soil disturbance moves individual pellets downward where vacant, conserving grid granules; wet unsupported cells can settle spontaneously. This is a deliberately approximate cellular gravity rule, **not** arch/force-chain DEM. It refuses to fill occupied or brood cells, so realistic crushing/burial remains out of scope. A pathogen field, individual infection and grooming make local transmission and hygiene measurable; this is a generic dimensionless infection model, not a fitted disease. Nurses carry brood along local moisture/alarm gradients. Rates remain provisional. Experiments measure brood loss, exposure, grooming, settling, protein delivery and brood transport.

Checkpoints preserve typed fields exactly via base64-encoded binary representations and the RNG. Scenario trials use identical seed sets for a baseline and matched food shift, rain, pathogen, predator and soil disturbance interventions; compare raw outcomes and failure counts, not only means. Durations are computational diagnostic wall time, not Android frame rates.

## Nutritional feedback revision

Three founding trials (seeds 1,42,91) on the previous model lost all adults before day 7; each gathered 8.8 protein and zero carbohydrates. This motivated separate sugar and protein recruitment cues, hunger-prioritized carbohydrate search, protein exchange between workers, return toward the familiar brood area before switching tasks, and a nearby renewable aphid patch. Real Lasius uses more nuanced signals; independent scalar channels are a hypothesis, not a species-specific proof of two distinct pheromones. Egg laying increased from 1.4 to 3.5/day when reserves permit, an uncalibrated rate. No survival guarantees. Checkpoint schema 2 includes the second trail and forage goal; old saves are incompatible rather than silently losing state. The exact parity benchmark compares two historical revisions before these deliberate behavior changes.

## Founding trial, nutrient revision
Seed 42, 18,000 steps (50 nominal days), 34 adults, 100 brood, living queen, 26 births, 3 adult deaths, 41 brood losses. All invariants passed. Protein patch was exhausted by day 30; finite prey resources and brood feeding are the next bottleneck. This is one seed, not a mature-colony result. No claim of calibration.

## Shared habitat

Two shifted founding nests occupy a single 64×15×38 grid. Occupancy is shared, and independent colony signals are stored separately. Food, predators, moisture, soil, waste, toilets, and environmental pathogens are shared. Nestmate trophallaxis and brood care remain colony-local; nearby foreign ants create alarm and probabilistic injury depending on size and return state. No centralized territorial assignments. This is a simplified recognition rule (identity, not learned cuticular hydrocarbon signatures), and pairwise combat probabilities are not calibrated. Cross-colony update priority alternates each tick; environment regeneration and predators update only once. A new seasonal scenario changes ambient temperature by a sinusoidal annual term (nominal 365 days). It does not yet simulate diapause or full reproductive cycles. Shared-world saves use one copy of common fields and separate colony records. Existing schema 3 single-colony saves are accepted with new statistics initialized to zero.

### Local seed caches and nursery dispersion
Seed carriers deposit seeds in locally suitable dry cells, with positive reinforcement from existing deposits. Other workers process seeds when they encounter a cache and need nutrients; caches spoil in wet conditions. No preassigned granary chamber. Brood transport can also respond to crowding and avoids locally crowded cells. A transient brood-cell index replaces repeated scans of all brood for local sensing; it is rebuilt each agent phase and updated when brood is carried or an egg is laid. These remain approximate rules; they do not guarantee chamber-level functional organization.

### Learned odor and tandem recruitment
Four dimensionless label components approximate cuticular-hydrocarbon recognition, based on seeded founder labels, small individual differences and gradual mixing during trophallaxis/grooming. Individual templates adapt to accepted contacts. Foreign-worker avoidance and attack probability scale with label/template RMS distance; biological identity still determines brood ownership and food-sharing eligibility (no adoption). This is a reduced single-template hypothesis, not measured CHC chemistry or a claim of universal recognition. See https://pmc.ncbi.nlm.nih.gov/articles/PMC6123487/ and https://pmc.ncbi.nlm.nih.gov/articles/PMC3084846/. Tandem recruitment pairs a knowledgeable forager with one local follower at the entrance. The leader waits for close contact; the follower physically walks and stores its own route. Success requires food collection, separation or timeout can fail. See https://pubmed.ncbi.nlm.nih.gov/32414865/. Quorum relocation not implemented. Replete workers preferentially remain underground. Queens of seed-processing profiles can process locally available seeds; no remote food delivery. All coefficients provisional.

### Inheritance and scaling groundwork
A colony genome has five bounded task-threshold multipliers. Individual thresholds are sampled around this predisposition; default multipliers of one preserve existing behavior. A standalone experimental lineage runner crosses the quantitative genomes of selected surviving colonies and adds bounded variation; it explicitly uses external selection in isolated habitats, not ant mating or in-world natural selection. A per-colony cell occupancy cache avoids foreign-agent map scans when no outsider is in sensory range; checkpoint reconstruction rebuilds the cache. Exact replay is checked against the pre-index revision.

### Founding stage experiment
Default ceiling is 999 total adults plus brood per colony. The existing post-nanitic start retains queen + 10 workers + six brood, with alternative 6 or 8 workers. Additional finite aid of 1.5 model food units can be assigned to internal queen reserves or a local cache at the queen cell. Aid replenishes crop in small increments, is depleted by use, and cannot be accessed remotely. The cache is explicitly artificial for claustral species. Internal aid is an abstract carbohydrate supplement, not a full fat/protein conversion model. The current first-worker start skips independent founding, which for Lasius niger, Pogonomyrmex barbatus, Solenopsis invicta and Atta is generally claustral; semi-claustral queens forage, and dependent founders leave with workers. Atta carries fungal inoculum. No queen-to-worker map knowledge. Studies: https://doi.org/10.1093/biolinnean/blad149 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC2803755/ ; https://doi.org/10.1111/j.1095-8312.2004.00268.x . Matched-seed 6/8/10 × no aid/reserve/cache experiments retain the same six starting brood to isolate worker-number effects; these are model sensitivity experiments, not field predictions. Older saves with cap 1000 migrate to 999 if population fits, otherwise fail validation.
