# Antfarm

An experimental, decentralized ant colony observation sandbox. Individual workers learn, forage, excavate, feed brood and interact with other organisms in a persistent shared environment. The queen does not issue orders. The observer can change environmental conditions but is not a colony commander.

## Run and test

Requires Node.js 20+ (CI uses 22) for tests and a modern browser with WebGL 2 for the 3D view. No browser runtime dependencies or compilation step.

```sh
python -m http.server 8000
# visit http://localhost:8000
node --test
```

The Android WebView wrapper shares the browser engine and runs offline; see [Android release instructions](docs/android.md). Signing and release builds are separate from ordinary validation.

## Current capabilities

- Seven research-inspired modular species profiles (black garden, red harvester, big-headed, leafcutter, rock, honeypot and fire ants), plus an explicitly experimental custom profile.
- Default first-generation start: queen, eight nanitic workers, six brood and finite residual queen reserves; selectable 6/8/10 workers and aid options. The cap is **999 adults plus brood per colony**, not a biological carrying capacity.
- A solo colony or a shared landscape with 2–4 independently selected colonies. Terrain, food, weather and wildlife are shared; local memories, pheromones, identity and owned brood/resources are separate.
- Individual energy, crop/protein, water, age, experience, infection, injury, local sensing, stochastic task thresholds, route memory, scouting, recruitment and contact-based food exchange.
- Actual lattice excavation, local soil settling, waste handling, seed caches, living fungal gardens, aphid mutualism and living food stores.
- Surface terrain relief, vegetation, canopy connections, roots, finite water pools and runoff, seasonal activity, mobile wildlife, herbivory, predation, carrion and simplified insect developmental cycles. Host-specific phorid development and emergence.
- Local competition, territorial scent, recognition, retreat, opportunistic attacks and nest probes.
- Experimental secondary nest chain: local stress and scouting, firsthand reports, quorum, pilot excavation, connected chambers, remembered surface routes, limited brood transport, resident nurses, real supply and sanitation trips, local foraging, seed deposits and fungal inoculum. **No queen relocation or complete abandonment cycle yet.**
- WebGL overview, cutaway, tunnel-network and surface views; individual following, movement/event annotations, scientific maps and overlays; pause, slow/normal/high playback and a week jump. The simulation runs in a separate worker.
- Deterministic seeds and checkpoint state; landscape checkpoint schema 22 and world envelope 2 (legacy supported where documented). The app has local save/load, not cloud synchronization.

## Scale and limits

App landscape core: 64 × 33 × 38 cells, with a separate species-dependent larger surface. Legacy depth-15 worlds remain supported. A cell is a coarse simulation unit, not a calibrated physical length. Default tick is four nominal biological minutes. Species-specific foraging ranges and movement budgets are provisional compressed simulation targets.

The simulation is not a biological prediction model. Most coefficients need sensitivity analysis and species-specific evidence. Short unit tests establish invariants and specific mechanisms, not natural behavior frequency or long-term viability. Secondary construction currently fits only inside the detailed underground core, with small connected templates. The primary entrance and queen cell remain fixed. Four colonies at the population limit have not been demonstrated on a real phone.

## Validation and experiments

Fast simulation tests are automatic for pull requests and main pushes. Browser/unsigned Android checks and renderer checks run on relevant pull requests. Expensive research matrices are manual milestone workflows to avoid consuming runner capacity for every incremental commit. See [validation guide](docs/validation.md).

```sh
node scripts/landscape-benchmark.mjs lasius 180 baseline
node scripts/nest-relocation-benchmark.mjs rock 60 42 30
node scripts/competition-benchmark.mjs lasius pheidole 180 baseline
```

The relocation experiment compares identical initial seeds, one untreated and one with localized wetting. No worker or relocation state is seeded. Failure and zero relocations are reportable outcomes. Synthetic stress tests do not establish natural population growth or phone performance.

## Development references

- [Current consolidation and roadmap](docs/current-status.md)
- [Biological evidence ledger](docs/model.md)
- [Species roadmap](docs/species-roadmap.md)
- [Research and maturation](docs/research-maturation.md)
- [Ecological succession and nest relocation](docs/ecological-succession.md)
- [Historical development and results](HISTORY.md)

The optional Devtools adapter in `experiments/devtools-adapter.mjs` is for seeded experimental orchestration and profiling, not centralized task assignment. See historical setup instructions in [HISTORY.md](HISTORY.md).
