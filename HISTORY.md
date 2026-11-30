# Historical development and benchmark ledger

This file preserves the previous cumulative README, including the results and limitations reported at each historical revision. Statements here describe their own revision, not current capabilities. For the current project start with [README](README.md).

# Antfarm

An experimental decentralized, individual-based ant colony observation sandbox. Watch a queen and ten first-generation workers establish a growing nest, add ecological disturbances, and inspect local worker decisions instead of issuing orders.

## Run

Node.js 20+ for tests; any modern browser for the app. From this checkout:

    python -m http.server 8000

Open http://localhost:8000. No build step or runtime dependencies. Mobile browser layout is responsive; a native Android WebView wrapper is included. The initial version has two linked views of actual lattice coordinates, an observer/placement tool, local chemical and moisture overlays, deterministic seed reset, pause, stepping, accelerated time, individual inspector, population history and event log.

    node --test

## Research and scope

Read [the model/evidence ledger](docs/model.md) before tuning. No claim of biological calibration. The initial profile is *Lasius niger*-inspired with provisional numerical values. A maximum of 280 adults plus brood is a simulation-scale choice. No omniscient task allocation or resource routing. Incomplete: granular contact physics/collapse, true 3D rendering, seasonal reproduction, individual aphids, detailed pathogens, additional species.

## Devtools

The optional [adapter](experiments/devtools-adapter.mjs) uses the pinned Devtools simulation interface at revision 5b9bf1de3a7d99bd2929fcbe5633eacc4d3266cd. With Devtools checked out alongside Antfarm at that revision, run from Antfarm:

    node --input-type=module -e "import a from './experiments/devtools-adapter.mjs'; import {runBatch} from '../Devtools/lib/simulation.mjs'; console.log(JSON.stringify(runBatch(a,[1,2,42],{maxSteps:25,traceEvery:5}),null,2))"

The adapter's outer step advances 100 colony ticks; 25 steps is the experimental horizon. Devtools is not required by the browser. Use paired seeds, invariant failures, population/resource metrics, trail and excavation curves for calibration. Do not import centralized task assignment into ant AI.

## Android

[Manual signed Android release instructions](docs/android.md). The Android wrapper uses the same simulation as the browser, offline.

## Experiments and checkpoints

Use Save colony / Load colony to persist a checkpoint locally in the browser or Android WebView. Loading pauses the simulation. Checkpoint schema 2 includes the PRNG, fields, agent memories and ongoing disturbances. It is one local slot, not cloud synchronization.

    node experiments/run.mjs 4 2500
    node experiments/run.mjs 20 7200 baseline,food_shift,pathogen

The scenario matrix uses the same seeds for each intervention and reports all failures as well as per-run and aggregate metrics. Parameters and outcomes are not yet biologically calibrated.

## Species and scenarios

New colony opens a setup dialog with four research-inspired species, a custom modular species and nine deterministic scenarios. The ceiling can be raised experimentally to 500 or 1,000 total adults and brood; default remains 280. Checkpoint schema 3 is incompatible with earlier local saves. Real profile coefficients and mature outcomes remain uncalibrated. See docs/species-roadmap.md.

## Shared ecosystems

New colony → World mode → Two independent colonies: select a first profile and a second real profile. Both share soil, occupancy, food, predators, climate and pathogens; each has independent agents and chemical recruitment fields. Colony focus controls overlays and statistics. Shared checkpoints store the common habitat once, and single-colony schema 3 saves are supported. Two colonies only; combined 2,000-agent ceiling is experimental.

Ecosystem growth and scaling: `node experiments/ecosystem.mjs 50` runs paired garden-ant and harvester colonies with identical seeds across abundant and scarce scenarios, then synthetic adult/brood stress tests up to 1,800 adults combined. Outputs detailed timing and checkpoints under validation-artifacts/. The corresponding GitHub workflow can also run longer experiments manually. These are not phone performance measurements.

Additional experimental species: rock ant, honeypot ant and fire ant. Chemical recognition uses individual learned templates and local contact, with tandem recruitment for rock ants. Single-colony schemas 3–5 and shared-world checkpoints are supported; older records initialize newly introduced recognition fields deterministically.

New founding settings: 999 total individuals per colony by default, 6/8/10 first workers, no aid/finite queen reserves/local experimental cache. `node experiments/founding.mjs 50 4` compares all nine combinations with matched seeds. Full queen-only founding is not yet modeled; current starts begin after nanitics emerge.

Standard colony: eight first-generation workers, six brood, a queen with finite residual reserves, and a 999-individual ceiling. Fungus growers begin with a small inherited living garden. Older saves retain their original founding configuration.

## Wider outdoor habitat

New browser and Android colonies use 64 × 33 × 38 cells (formerly 64 × 15 × 38). The founding nest and scripted events are centered in the new depth. Distant background resources are distributed into the margins without increasing their quantities. Existing checkpoints retain their recorded depth, or 15 for older records. Headless experiments retain the legacy depth unless constructed with `{depth:33}`; `SimulationHost({depth:33})` matches the new app. New geometry for vegetation, logs, mushrooms, boulders and entrances is deterministic visual scenery; it does not change collision, food, or random streams. User-placed rocks keep their collision cells. The wider lattice has 2.2 times the field cells, so mature-colony phone performance and survival rates require remeasurement.

## Independent landscape: sparse fields, metric targets and ground relief

New landscape colonies store outdoor sugar/protein pheromones and alarm as sparse nonzero cells. The underground region stays dense; diffusion retains float32 accumulation order. Render snapshots materialize conventional typed arrays when requested. Landscape checkpoints use schema 11 with dense nest signals and sorted sparse surface entries; schema 10 and earlier remain loadable. Full signal snapshots and non-signal environmental fields are still dense.

A single landscape meter scale is shared by both colonies, using the largest configured typical foraging radius. Effective travel budgets scale with biological tick duration and species, with fractional per-ant credit, a safety cap, and injury effects. These are compressed **simulation tuning targets**, not experimentally verified locomotion speeds or anatomically scaled rendering. The outer terrain has deterministic, continuous, seeded relief; the detailed nest footprint stays flat. Ant movement and resource geometry follow this relief, while slopes and drainage influence behavior. Stacked climbing surfaces and access to elevated food are not implemented yet.

The outside camera supports close zoom and switches between outside and nest when tracking an individual across the entrance. New tests cover sparse/dense diffusion parity, old and new checkpoints, shared metric scale, travel credit and terrain picking. Mature-colony performance and survival must be measured with the landscape enabled, not inferred from legacy headless experiments.

## Living outdoor features

Landscape colonies now have shared ecological features in addition to decorative scenery: climbable plants, decaying wood and water pools. A subset of remote existing plant resources is elevated at formation; nearby founding supplies and initial food quantities are unchanged. In the World intervention menu, plant a stem, then add sugar, leaves or aphids at that cell to place a renewable elevated resource there. Workers must reach the stem, climb and descend; ground contacts do not occur across heights. A climbing ant still reserves its base grid cell (there is not yet a general multilayer outdoor navigation graph).

Pools have finite water, receive rain, evaporate, and exchange moisture locally. Workers drink directly when thirsty. Wood slowly decays, provides shelter from heat and predation, and replenishes a bounded small amount of insect food. Plant health responds to temperature and local moisture and affects resource regeneration. These are normalized experimental ecology coefficients rather than validated field measurements.

The outdoor rendering and site finder show authoritative feature state, and the ant inspector reports climbing and drinking. Checkpoints use schema 12 for landscape colonies; older saves load without the new features. Legacy small-world experiments do not generate them. Regression tests cover climbing and descent, finite water accounting, decay, vertical interpolation, and shared-world checkpoints.

## Living landscape networks (schema 13)

- **Canopy:** Adjacent branch and plant supports form local graph edges if their top elevations are compatible. Ground scouts approach nearby elevated resources through a stem. Ants climb, cross supports, harvest and find a nearby descent. Paths are local bounded searches, not globally revealed food routes. A climber still occupies a base lattice cell; this is not a general stacked-surface collision system. Branch removal is prevented when a climber could be stranded.
- **Roots:** Living plants imply roots within the detailed soil volume. Roots resist digging, stabilize wet soil and draw moisture from shallow cells. Cutaway geometry shows their extent. Root growth is inferred from plant size and health, not an individual root-tip simulation.
- **Hydrology:** Saturated catchments and overflowing pools supply sparse runoff; neighboring cells exchange water by hydraulic head using simultaneous flux. Evaporation and infiltration are tracked; water influences route preferences and soil moisture. Water uses normalized units, not a calibrated fluid solver.
- **Wildlife:** Springtails, beetles, crickets, ladybirds and spiders have independent movement, feeding, energy and age. Ants can hunt local prey; carcasses provide finite insect food. Ladybirds consume ground aphids, spiders can attack nearby ground ants. Wildlife is shared in rival-colony worlds and indexed for local ant queries.
- **Cycles:** Local daytime activity differs across species; seasonal plant health recovery, renewable plant resources and foliage color respond to annual phase. These are experimental coefficients, not validated species activity curves.

New intervention tools include branches, all five wildlife types, and runoff releases. Older saves load with empty new wildlife and runoff lists. Landscape checkpoints use schema 13. Legacy small-world experiments remain supported.

### Full-landscape experiments

Run `node scripts/landscape-benchmark.mjs lasius 180 baseline` locally, or the **Living landscape survival and performance** workflow. It covers all seven species using two natural founding seeds each, 90–180 simulated days, and separate synthetic 100/400/993 adult stress trials. Artifacts include population trajectories, queen survival, activity, checkpoint size and simulation throughput. Stress trials are not evidence of natural colony growth or mobile FPS.

## Ecological resilience (schema 14)

The first landscape-enabled 14-run experiment found two black garden ant queens died by day 180 despite substantial sugar harvest; the other 12 queens survived their 90–180 day runs. All seven wildlife populations were extinct by the final samples. Peak naturally grown adult populations ranged from 24 to 122 across runs. The 993-adult synthetic stress cases ran about 32–66 ticks per second on GitHub runners. These are baseline PR #16 results, not results for the changes below.

Ground and canopy occupancy are now independently capped at three ants per cell per layer. Transfers between layers and canopy crossings respect the destination capacity, and the original total occupancy ledger remains conserved. The world still has only one modeled elevated layer at a support, not arbitrary stacked geometry. Scouts can recover nearby parts of their own blocked breadcrumb trail; congested underground movement uses bounded local detours toward familiar nest locations. Local food sharing prioritizes recipient hunger and nearby queen need without injecting resources. Some existing remote plant food is relocated onto connected branches to exercise actual canopy traversal without increasing initial stock.

Wildlife diets respond to local moisture, litter, living plants, aphids and prey. Individuals accumulate reproduction credit when fed; offspring require local habitat and energy. Occasional boundary immigration represents an open ecosystem and does not respond to ant or prey population shortfalls. The immigration rate and habitat coefficients are hypotheses, not field-calibrated.

Hygiene-capable ants have nutrition-sensitive immunity, local sanitation and grooming responses; contaminated waste is carried in fractional loads with no mass creation. Disease imposes tracked energy costs and can still kill. Legacy non-landscape simulation retains its previous infection model.

Expanded experiment output includes queen energy, crop and infection, mean crop, peak mean infection, queen death day, route recovery, wildlife births and arrivals, and direct queen feeding. The same species, seeds, durations and stress populations are retained for comparable results. Regression tests cover independent occupancy, path recovery, crop conservation, wildlife reproduction, and immune response. New outcome improvements require actual benchmark results.

## Navigation reliability and year-long resilience (schema 15)

PR #17's repeat experiments retained all 14 queens and wildlife in all 14 landscapes. Peak naturally grown adult populations reached 126 (black garden) and 110 (leafcutter); however no branch crossings were recorded, two connectivity/root tests remained red, and one sanitation assertion failed due to Float32 precision. Big-headed ant seed 73 finished with an empty queen crop and energy 0.352. Headless 993-adult throughput was approximately 33–58 ticks/s.

This revision makes branch anchor links explicit, rebuilds canopy adjacency from surface coordinates, checks root reach by coordinates, and adds direct topology assertions. Ants retain bounded individual detour plans, revalidate each step and wait briefly before retrying searches. Recovery counters now count completed detours rather than every individual detour step, and separate search counters record computational demand. Thus old recovery counts are not directly comparable. Outbound trail followers can rejoin a nearby known section, and protein foragers can switch to carbohydrate collection when they or their nearby contacts are hungry. No global demand or food map is supplied. Plans persist in schema 15 checkpoints.

The **One-year landscape resilience** workflow runs 365 simulated days for seven species and two seeds, plus six matched challenge runs: pathogen pulses at days 30 and 120 for Lasius and Atta, and the same pulses plus runoff/rain at day 60 for Pheidole. These are simulated interventions, not claims about real disease susceptibility. Baseline 90/180-day workflow remains available for direct comparison. For example: `node scripts/landscape-benchmark.mjs pheidole 365 baseline combined 42,73`. Artifacts contain queen survival and energy, colony trajectory, disease, wildlife, food supply and navigation counters. No minimum survival is imposed. New outcomes require CI confirmation.

## Mature colony resource cycles (schema 16)

PR #18's year-long controls retained 5/14 queens: both Lasius, both Atta and one Temnothorax. Both Lasius and both Atta queens also survived the pathogen interventions; both Pheidole queens died in the combined challenge. In a fire-ant run, the mean crop fell to about 0.02 around day 100 despite over 400 normalized units of aggregate outdoor food. This suggests a resource-access and delivery mismatch; total food includes protein, inaccessible patches and other resources and does not establish carbohydrate availability. Canopy crossings were observed and simulation unit tests passed. The browser week-jump check timed out.

Mature colony development now includes a queen's slowly integrated local nutritional signal, nearby brood load and seasonal reproductive response. Hungry workers retain a minimum personal reserve during food sharing; local hunger increases foraging drive. Failed returns lower trail confidence temporarily and a worker abandons its remembered food destination only after sensing local depletion. Existing renewable patches regrow at rates depending on moisture, temperature, season and plant health; no resource is added in response to colony population. This is a hypothesis, not a field-calibrated population model. Resource inventories by food type, cumulative regrowth, suppressed egg potential and exploration counts support diagnosis of failure.

In shared worlds, local rival encounters give individual ants short-lived danger memories, and nearby competitors affect food acquisition. Same-species and mixed-species competition experiments cover eight 180-day shared worlds (two seeds each). Existing species-specific starting habitats are combined, so outcomes are not controlled head-to-head rankings. Run `node scripts/competition-benchmark.mjs lasius pheidole 180 baseline`. The existing annual experiment workflow is rerun on the new model. The 2D map caches static soil textures and uses selected render fields for playback; the browser test continues to require exactly 168 hourly frames and now reports the status on failure.

## Foraging throughput and delivery (schema 17)

PR #19 passed all 11 workflows, including the exact 168-frame week-jump test. Annual unchallenged queen survival improved from 5/14 to 6/14 (Lasius, Atta and Temnothorax both survived); Pheidole, Solenopsis, Pogonomyrmex and Myrmecocystus remain vulnerable. Shared worlds retained 13/16 queens over 180 days. Both fire-ant queens survived in productive shared habitats, but both baseline solo runs failed. These are different habitat treatments and are not evidence that rivals improve fire-ant survival.

Returners now have a separate unloading timer and record the amount of crop/protein physically entering the nest and transferred during delivery. Loaded workers pause beside actual hungry contacts, while lightly loaded returners release the delivery task and reconsider local demand. Returning workers are less inclined to share outdoor cargo except when well supplied. Inbound crop is the total carried crop, not necessarily net new harvest; delivery counters measure transfers, not unique food mass. The same stored crop can be transferred again by another carrier. No new food inventory or resource subsidy is introduced.

Workers learn their own contiguous underground route while walking out, reverse it on return and reuse it on subsequent departures; every step checks current obstacles and occupancy. Disconnected routes fall back to existing bounded local planning. Reused topology caches and a capacity fast path reduce lookup overhead without changing available moves. Hunger and distance influence the relative attractiveness of sensed food. Checkpoint schema 17 preserves delivery and route state; older saves do not require these optional records.

Observational diagnostics distinguish total inventory, nominal foraging range, current sensory reach, outside and inside crop, local queen contacts and seed/fungus reserves. The annual and competition experiments now capture this information, including a snapshot at queen loss (after the queen is removed, so her final crop is not recorded). The new **Struggling species habitat comparison** workflow runs 24 matched 180-day trials, two seeds per species and baseline/productive/sparse treatment. These compare habitat productivity and availability together, not a single isolated causal coefficient. All new results require verification.

## Adaptive scouting (schema 18)

PR #20 passed all 12 workflows, but annual baseline queen survival fell from 6/14 to 3/14. The matched 180-day habitat trials retained 1/8 queens in sparse habitat, 4/8 in standard habitat, and 8/8 in productive habitat. At most baseline queen deaths, substantial sugar remained within nominal range, while less than a single normalized unit was within workers' current sensory reach. This is consistent with a discovery bottleneck as well as an unloading problem. Final inventory alone does not establish causality.

Individuals now select exploratory sectors based on their own failed trips, remembered sector outcomes, and deterministic individual RNG. Search distance expands after failures, with a nominal range limit and a tangential search after reaching a waypoint. Scouts discount existing trails, avoid retracing visited cells, and can bypass tiny sensed food yields when their reserves permit. A starving scout still accepts usable food. Known food and sensed nearby resources can override exploratory movement; no food coordinates are used to select a scout waypoint. Sector outcomes are bounded and expire, and successful returns end the scout state. The approach represents a simplified path-integration/area-search heuristic, not a species-specific measured navigation model.

Returners also use shorter delivery dwell times, and no longer pause simply because a well-fed queen is adjacent. The new diagnostics include scout trips, successful scout returns, scout movement and maximum scout distance. New tests verify that removing unseen food does not change the selected exploratory waypoint, sector memories survive the checkpoint, and starvation changes harvest thresholds. The habitat matrix now includes the existing distant-resource scenario, for 32 matched 180-day trials. No new resource stocks were introduced in this batch. All survival and performance improvements require new validation.

## Local airborne cues and scout observation (schema 19)

PR #21's early habitat results retained all 14 queens across its first seven completed two-seed treatments, including distant resources for Pheidole, Myrmecocystus and Pogonomyrmex. Unit, browser/Android and WebGL checks passed. Its year-long results were still running when this work began, so annual improvement is not yet established.

Airborne food cues are a finite-range, analytic odor approximation separate from deposited recruitment pheromone. A deterministic wind direction and intensity change with time and rain, and available food determines cue strength. An exploratory worker samples its own cell and immediate neighboring cells; only a sufficiently strong increasing gradient can redirect a step. It never receives a distant food coordinate from the odor sampler. Direct local sensing and learned targets take priority. The per-step sampler caches sparse concentration queries, and the maximum plume reach is twelve compressed surface cells; this is a numerical hypothesis, not a measured physical odor dispersal model. Walls block occupied sampling cells but full fluid airflow around obstacles is not modeled.

Recruitment strength is more proportional to actual harvested quantity, reducing the influence of tiny food returns without suppressing successful-return feedback. Cyan scout status dots, scout-start events and inspector details expose exploratory state. Diagnostics now distinguish direct four-cell sensory reach from approximate airborne cue reach and count odor-directed steps.

The new **Local odor cue ablation** workflow compares on/off cues with identical seeds, species and habitat (16 runs total, Pheidole and Myrmecocystus in baseline and distant treatments). Yield-based recruitment and all other changes are held constant across this comparison. Run `node scripts/landscape-benchmark.mjs pheidole 180 distant none 42,73 off` to disable only airborne cues. Schema 19 persists the switch and counters; old saves default to the new behavior. New performance and survival results require validation.

## Context-dependent ecosystem interactions (schema 20)

PR #22 passed all 13 workflows. Annual controls retained 9/14 queens, compared with 3/14 before scouting and odor cues. The isolated odor comparison retained 7/8 with odor and 8/8 without, so improved annual survival cannot be attributed to odor alone. Harvester ants remain vulnerable.

The interaction kernel derives tendencies from existing modular traits: cautious rock ants, route-avoiding seed collectors, recruitment-capable generalists, specialized fungus collectors, major-worker defense and aggressive fire ants. Actual encounters depend on odor mismatch, local relative strength, injury, crop, energy, carrying state, proximity to the home nest and locally contested food. Workers can tolerate a contact, retreat, raise a local alarm or attack. Nearby retreating workers can relay alarm, and majors are more likely to respond near the entrance. No rival-wide threat knowledge or centralized defense orders are available. These coefficients are hypotheses, informed by the review https://pmc.ncbi.nlm.nih.gov/articles/PMC11195475/ and harvester range orientation https://pmc.ncbi.nlm.nih.gov/articles/PMC388667/.

Live prey capture depends on hunting traits, size, nearby protein-seeking allies, prey health and shelter. A failed attempt may produce a short-lived local recruitment cue that nearby eligible workers can follow. Remaining captured prey becomes finite nonrenewable carcass food. Spiders can injure ants but sufficiently strong local groups may repel them; ladybirds consume aphids more slowly when actual tending ants are nearby, and may be attacked or displaced. Aphid-tending ants can switch to consuming finite aphid biomass when seeking protein and well supplied with carbohydrates. This conditional mutualism is motivated by https://pmc.ncbi.nlm.nih.gov/articles/PMC4553619/ and https://doi.org/10.1146/annurev-ecolsys-102220-014840. Fire ants now include the aphid trait, supported by https://pubmed.ncbi.nlm.nih.gov/18419921/; consequently newly founded fire-ant habitats also have additional aphid patches, so comparisons with older fire-ant runs are not single-variable tests. Existing checkpoints retain their saved resources.

Two new selectable habitats, **Insect-rich meadow** and **Honeydew meadow**, seed fixed starting wildlife and resource patches. New contextual interaction counters and event labels expose retreat, defense, hunting assistance, tending and aphid predation. Wildlife interactions index nearby ants rather than repeatedly scanning the entire colony. Schema 20 retains optional danger, prey signals and wildlife health; older checkpoints default missing optional records.

The **Contextual ecosystem interactions** workflow runs 32 independent 90-day shared-world trials, two seeds each for four species pairings in shared-food, scarce, predator and heat treatments. A fixed resource patch is placed inside both nominal foraging ranges, but ants are not forced to discover it. Local proximity, encounters, retreats, attacks, predator/aphid interactions and colony outcomes are measured. The model still supports two colonies per shared world; ladybird defense is ground-level, and full multilevel insect locomotion and measured species-specific attack rates are future work. All new validation and biological outcomes are pending.

## Territorial overlap, scavenging and parasitoids (schema 21)

The first 13 completed groups of PR #23's 90-day contextual interaction workflow had very few direct intercolony encounters; the checks for simulation, browser/Android and WebGL had passed. Aphid protection and occasional assisted hunting occurred, but a shared patch inside nominal range alone did not reliably produce contact. This motivates the longer corridor comparison, not an artificial increase in aggression.

Returning workers and local guards leave bounded, fading colony-specific surface marks (up to 4096 records per colony). A worker only samples marks on candidate movement cells. Cautious traits, carried food, hunger and familiarity influence avoidance; the marks do not define permanent territory polygons or convey distant coordinates. The scientific map offers a colony-color scent overlay. Territory state is independent for each colony and expires over simulated days.

Dead surface workers and dead or partly captured wildlife leave finite, tagged carrion that never merges with renewable insect patches. Ants can collect it and beetles/springtails can consume it; remaining biomass decays faster in moist and warm conditions. Phorid flies are a new user intervention. The simplified Pseudacteon-like parasitoid only targets fire-ant workers, interrupts foraging during local daytime contact, and sometimes produces a delayed lethal infestation. Other ant species are not susceptible to this modeled parasitoid. The real host specificity and indirect competitive effects are supported by https://doi.org/10.1146/annurev-ento-020117-043049 and https://pubmed.ncbi.nlm.nih.gov/28307879/. Adult fly reproduction and pupal emergence are not yet implemented; modeled infection timing and attack probabilities are provisional.

Aggressive protein-seeking workers may occasionally probe a rival entrance they physically encounter. An intruder walks through open neighboring tunnel cells, remembers its actual route, responds to injury and defenders, and can consume one locally encountered uncarried brood item before retreating. No remote brood coordinates or organized raid orders are available. This is an experimental opportunistic predation heuristic rather than a calibrated raiding strategy. Nest probing, brood losses and parasite status have observation events/counters. Schema 21 persists territorial marks, tagged carrion, parasite and intrusion state; older saves default missing records.

The **Territorial corridor and parasitoid competition** workflow compares black garden/fire and big-headed/fire in 12 matched 180-day runs. Each corridor treatment concentrates renewable supplies around a shared site while reducing other starting resources; repeated environmental phorid or finite carrion pulses are compared against the same corridor without those pulses. No worker is teleported, encounters are not guaranteed, and the model still supports two colonies per world. New regression tests cover local scent decay, host specificity, delayed injury, scavenging conservation and walked intrusion/exit. New outcomes and performance require CI verification.

## Multi-colony ecosystems (schema 22)

PR #24 completed all twelve territorial corridor trials. The largest control contact count was 3,293 combined encounters (Pheidole/fire, seed 73); maximum observed overlap across treatments was 398 marked cells. Carrion boosted black garden ant scavenging in both matched seeds. Phorid disturbances occurred, but only one recorded infection across the four phorid-treatment worlds; none of the runs produced spontaneous nest probes. Those results do not establish a causal survival benefit from phorids or carrion. Thirteen of fifteen workflows had completed successfully when this revision began; two were still queued.

The shared habitat now supports two to four independent colonies. Two-colony positions and original world checkpoint envelope remain supported. Three/four-colony worlds require the expanded 33-cell-depth landscape; founding nests occupy separate north/south rows, with local starting resources offset to each entrance. Terrain, wildlife, food, runoff, moisture and pathogens are shared once, while pheromones, territory, brood, stored food, individual decisions and identity remain colony-specific. Spatial contact checks use total occupancy minus own-colony occupancy, and update priority rotates among all colonies. Empty spatial buckets are pruned. Each colony retains its own 999-adult-plus-brood cap, so a four-colony world may be more expensive than a single colony; actual mobile frame rate at maximum population is not yet measured. No attempt is made to normalize total habitat resources per colony: starting resources are combined and duplicate patches suppressed, so comparisons are not controlled resource-density experiments.

The app provides two/three/four-colony creation, separate species selection, dynamic focus, colony-colored 3D body marks and pairwise encounter/attack summaries. Pairwise records are directed observations (not unique fights) and start at zero for older checkpoints. Schema 22 stores nest Z coordinates and directed contacts; world envelope 2 supports more than two colonies. Old two-colony checkpoints retain their default centered Z coordinates. Tests cover identity, shared occupancy, third/fourth rival contacts, deterministic continuation after checkpoint restore, and browser creation/focus/save/load. The **Multi-colony ecosystems** workflow adds twelve 90-day runs across mixed and same-species groups, scarcity, productive habitats and insect/aphid meadows, recording pairwise territorial overlap, growth and headless throughput. New validation is pending.

## Persistent insect ecology (schema 22)

PR #24's unit tests, browser/Android and WebGL checks passed; the long corridor experiments were still incomplete when this revision was prepared. No new long-term survival conclusion is claimed.

Phorid flies now have a host-dependent modeled life cycle: adult contact and a finite egg budget, temperature-sensitive internal development, a late-stage host's attempt to walk to its own entrance, pupation at the host's actual outdoor death location, and subsequent adult emergence. Early host death, failure to exit, flooding, unsuitable moisture and predation may interrupt the cycle. Pupa biomass is deducted from the normalized host carcass when created, and offspring/loss counters belong to the actual host colony even in a shared world. The 24-day reference pupal duration, temperature-response curve and egg budget are simplified numerical hypotheses; no explicit mating, sex, or species-level Pseudacteon differentiation is simulated. See https://doi.org/10.1146/annurev-ento-020117-043049 and https://pmc.ncbi.nlm.nih.gov/articles/PMC7073655/ for the biological motivation.

Ladybirds can access raised aphid patches by climbing or following connected supports. Ground ants do not defend an elevated patch merely by occupying its base; defenders must be at the feeding height. Removing a support drops insects and resources to ground. Crowded aphid populations can transfer existing aphids and a small amount of honeydew to a nearby healthy plant, with no population creation from dispersal itself. The simplified predator movement is discrete, not a continuous flight model. See https://doi.org/10.1111/j.0030-1299.2007.15578.x for density-dependent ant defense and https://doi.org/10.1111/j.1365-2311.2008.01009.x for ladybird avoidance.

Two additional scenarios, **Canopy honeydew meadow** and **Phorid habitat**, establish fixed initial insect populations and habitats. No subsequent parasitoid releases occur in the latter. The new **Persistent insect ecology** workflow compares 12 matched 180-day trials (fire-ant baseline/parasitoid, and fire/black-garden ground/canopy honeydew). The corridor benchmark also records hourly day/night worker activity and co-visitation to the shared resource site, not just a midnight snapshot. Schema 22 retains optional insect development and canopy state. New tests and biological outcomes remain to be validated. More than two colonies, full nest relocation, and coordinated raids remain outside this revision.
