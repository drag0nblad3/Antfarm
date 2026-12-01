# Current status and development gates

Baseline under review: main `b3df2c54545c83ec6a6bedcbc5bd4f0f67efc0c2` (PRs 28–34 integrated). The prior main `a8d4197` passed the simulation suite; the full integrated revision had a queued simulation run when reviewed. PR 29's simulation, renderer, and selected experimental checks completed successfully. Neither those results nor controlled fixture tests establish natural relocation frequency. Do not present historical benchmark values as current measurements.

## Priority 1: consolidation

- Fast CI and a seven-day matched natural smoke run on PRs and main, with cancellation of superseded runs in the same group. Preserve the long experiment definitions, dispatch them deliberately at milestones.
- Shared resource acquisition accounting and route validation, independent of each worker's recruitment policy. Avoid RNG changes in primary behavior.
- Repair concrete issues revealed by inspection and tests; run exact checkpoint roundtrips, multi-colony invariants, renderer and mobile layout checks.
- Report natural relocation funnel, first event times, surviving brood, resident occupancy and sustained activity in paired runs. Report zero outcomes. Compare against matched baseline seeds; no simulated rescue.
- Profile actual natural populations and phone performance. Synthetic stress fixtures are separate.
- Current README is authoritative for capabilities; HISTORY.md and evidence documents retain historical descriptions.

## Priority 2: finish relocation

1. Separate stable colony identity, original founding coordinates, current primary site, and secondary sites; keep all identity stable across physical movement.
2. Provide shared entrance ownership, connected chamber discovery, individual route memories and local movement policies. Remove hardcoded primary-only assumptions progressively.
3. Grow secondary architecture by actual excavation, including repair, capacity and resident recruitment. Preserve old routes while dual homes remain active.
4. Relocate brood, living food stores and fungal resources with physical carriers. A queen should move only via adjacent cells when a viable destination has been independently assessed and sustained by workers.
5. Preserve abandoned resources, odors, soil and dead brood. Retire active entrance ownership only after actual departure. Other organisms may reoccupy the site.
6. Checkpoint migrations and shared-world validation must support relocated homes. Do not change positions by serialization or teleportation.

Current detailed underground grid is fixed. Exterior candidate observations are allowed only where subsurface exists. A later spatial architecture milestone should add bounded lazily allocated underground regions, with stable cell coordinates, local neighbor topology, rendering and checkpoint migration. Do not simply make the entire surface a dense 38-layer volume.

## Further goals, in order

3. Observation: meaningful worker histories, real decision inputs, recruitment trace, chamber and colony summaries, mobile clarity, visual inspection.
4. Physical habitat: soil types, porosity and stability, moisture and temperature gradients, ventilation; approximate rather than full grain physics.
5. Succession: persistent insect populations, plant reproduction, decomposers, resource competition, parasites and shared habitats.
6. Colony life cycles: reproductives, mating/dispersal, founding, budding and inheritance, with stable world identity.
7. Scaling and calibration: repeatable multi-season measurements, sensitivity/ablation, actual naturally grown populations, device timing; do not force survival.

## Validation acceptance

Each functional milestone needs mechanism tests, invariant/resource checks, save/load continuation, natural matched-seed runs and relevant browser/device checks. Separate implemented behavior from observed natural behavior; record revision, seed, treatment, horizon and limitations. No numerical coefficient is automatically biological truth.

### Cargo consistency consolidation
Primary and satellite refuse disposal now use a common physical unload operation, retaining the caller's destination policy. Ordinary nursery and secondary relocation pickup/drop use the same cargo helpers. Carried brood must have one carrier at its actual position; dead brood clears the assignment at the brood-phase boundary, and older checkpoints with this transient dangling reference are normalized on restore. A duplicate or position mismatch is rejected, not silently teleported. Added focused roundtrip, loss and conservation tests. Full simulation and browser checks remain pending.

Central worker movement also synchronizes carried brood when a competing local policy (defense, drinking, etc.) moves the carrier before its normal nursery action. This closes a position inconsistency without selecting tasks centrally.

### Resource storage consolidation
Primary and satellite policies share physical seed deposition, fungal fragment extraction and deposition, leaf delivery, and discarded garden material accounting. Expired fungal fragments no longer succeed through the ordinary garden path; destination moisture and contamination are checked by a common predicate. Seed-site selection remains policy-specific. Satellite work and transport do not rewrite primary tunnel memories. Focused conservation and rejection tests accompany the shared primitives.

### Nest identity foundation and checkpoint audit
Stable colony IDs and original founding coordinates remain unchanged. The active entrance and nursery anchors now have an explicit optional checkpoint record, with legacy fallback to founding anchors. Validate anchors against allocated underground space and reject duplicate primary/project reservations across colonies. New shared saves reject diverging clock/climate/terrain/scale metadata instead of silently normalizing it. This is a serialization and ownership foundation, not a queen relocation policy; route migration, connected chamber discovery and true relocation remain future work. A deliberately altered anchor is used only in a focused serialization fixture. Added legacy migration, conflicting entrance, corrupt metadata, and paired deterministic continuation tests.

### Replay and performance instrumentation
The replay audit executes natural single-, two-, and four-colony worlds; checkpoints at multiple boundaries and compares SHA-256 of exact serialized state against uninterrupted continuation, with phase timings, checkpoint sizes and render-snapshot transfer/clone timings. Instrumentation is external to worker decisions. `node experiments/replay-audit.mjs 180 60` is a short CI diagnostic, not a mature performance claim. The long natural-performance CLI now defaults to the actual wide landscape (legacy mode is explicit); its previous default measured the small legacy habitat. No new long-run or device measurements are claimed.

### Exterior underground address prototype
An append-only tile allocator preserves every original core and surface ID, assigns new contiguous ranges only to exterior columns, bounds allocations and restores their original order. Coordinate/neighbor queries do not allocate. It supports partial overlap at the core boundary and deterministic tile records. This is not wired into live fields, navigation, rendering, excavation or checkpoint encoding. Those require an explicit topology migration, cache invalidation at the region boundary, shared-field resizing, sparse iteration and mesh support before exterior nest sites can be enabled. No additional live underground cells are allocated by this prototype.

### Live exterior fields (experimental headless API)
Explicit phase-boundary `allocateUnderground(x,z)` now appends solid coordinate-seeded soil, extends dense environmental/local fields and hybrid signals, preserves agent RNG and existing IDs, and uses dynamic neighbors for expanded moisture exchange/diffusion. Shared worlds resize common fields once and reindex occupancy. Schema 23 saves allocation order before restoring field bytes; ordinary saves remain schema 22/10. Snapshot consumers can reconstruct exterior addresses. Allocation is not exposed as a user intervention or triggered by scouts; visual mesh, navigation, and construction admission need further integration before enabling natural exterior relocation. Added focused full-engine tests; CI pending.

The 3D terrain mesh now enumerates allocated negative/exterior chunk coordinates, samples actual neighboring cells and removes outdoor ground faces over real exterior shafts. Region topology caches invalidate upon allocation; renderer identity includes allocation order. Snapshot-based overview/cavity bounds can include exterior cells. The legacy 2D slice dimensions and cut slider still use the original core; normal UI allocation and exterior construction remain disabled. Ground/shaft transitions outside the core need visual inspection against nonflat relief.

### Exterior admission
Surface scouts can now record provisional exterior candidates from the local surface only. A species-specific quorum of recent firsthand observers can request one bounded exterior tile per simulation tick. The request is applied only after all agents have acted, so resizing cannot invalidate an active turn's spatial buckets; no excavation or resources are granted by allocation. On a subsequent action workers reassess actual soil and hazards and remove real granules. The 24-tile limit is a conservative engineering cap, not a measured phone budget. Natural exterior construction frequency and full validation remain unmeasured.

### Expanded scientific and 3D observation
Scientific slices and cut controls use allocated extent, with explicit unallocated regions rather than fabricated open space. Overlay, selection, tracing and interventions use the translated world coordinates. Full snapshot fields are forced when live topology changes; network view frames actual cavity bounds. Surface relief remains the visual ground reference for exterior soil, while the underground lattice remains flat. Exterior shaft-mouth transitions still need device visual verification. No phone timing or natural exterior relocation result is claimed.

## Stage 2: resident recruitment
Workers may volunteer for an advance nursery shift using their own recent link and sustained stress, provided nearby healthy workers remain. Arrival is physical; crops are not replenished artificially. Local route exchanges at a satellite let new workers learn the path from nearby workers, retaining original source attribution. A routine supply trip is delayed if it would leave locally encountered dependent brood unattended; critical reserves still allow self-preserving retreat. Leaving workers retain actual return memories, and worksite BFS avoids a blocked first step. These are revocable individual assignments, not a colony-wide relocation order. Queen movement and long-term sustained occupancy remain unfinished.

Residents record bounded firsthand nursery observations (local open cells, moisture, pathogen, brood, nearby residents and viable fungus). A returning worker can report that evidence by contact at the original nursery, with original source and time; copies do not relay further. These records are diagnostic and groundwork for queen relocation, not a global vote. Leafcutter brood carriers can now attempt a transfer, but delivery requires a viable nearby fungal garden and dependent brood still requires a healthy resident. A failed attempt reverses physically. Added tests for nursery reports and settlement contact.

Active satellite workers and brood carriers may drink from actual nearby pools without changing their route or granting hydration. Arrival at an occupied satellite always passes through delivery before becoming resident, preserving carried material. Recruitment, nursery evidence and care delays are exposed in the stats panel and natural relocation benchmark. Controlled fungus transfer fixtures cover missing and present viable fungus. Full natural frequency and validation remain pending.

### Adaptive satellite chamber maintenance
The original five shaft/nursery cells remain stable anchors; a satellite can now append up to 27 contiguous cells in response to locally encountered crowding or fungal biomass. Residents physically dig one granule at a time, carry spoil through the known shaft and dump it outside before returning. Partially dug extensions remain reserved and can be repaired on later visits. A connected exit is required before a maintenance shift begins, dependent brood requires another local caregiver, and ordinary retreat thresholds still apply. Core readiness is independent of optional unfinished extensions. Reservations exclude rock, protected cells, nearby foreign/other projects and links to unrelated open underground space. Checkpoints validate bounded, connected extension records. No global chamber optimization, automatic excavation, or colony-level labor allocation. The 32-cell cap and crowding thresholds are experimental, not biological measurements.

Usable, uncontaminated excavated extensions increase provisional brood capacity; unfinished reservations do not. A carrier at the original nursery may discover one adjacent suitable extension when the initial nursery is crowded, with the same actual nurse/fungus requirements at delivery. Original nursery anchors do not shift when space is added. New stats distinguish added reservations, excavation/continuation, opened cells and actual maintenance dumps. Controlled tests cover conservation, checkpoint integrity, caregiver presence, blocked exits and capacity; no full-engine test results are yet available.

## Shared-nest migration, first integration
The primary nest and secondary projects expose a common home descriptor, and workers can adopt a physically reached, completed secondary nursery. A settled resident or newly hatched worker becomes an ordinary worker with an individual home entrance/nursery; the same worker task dispatcher, food search, recruitment, return routing, delivery, seed processing, fungal work, replete development, hygiene, brood carrying and excavation are used. Home-specific route memories reset on adoption; colony genetics, nutrition and nest-link evidence do not. Existing active satellite trips finish on legacy code; their resident phase migrates on the next worker action. Ordinary local excavation can grow registered nests without the prototype 32-cell/8-distance cap. The old pilot/inter-nest transfer and unfinished construction policies still exist; primary storage is still a compatibility adapter, home keys are entrance IDs, and true multi-entrance ownership and queen movement remain separate follow-up work. No new centralized scheduling or free food. Full CI pending.

The common task loop counts affiliated workers and actual affiliated food sharing. Diagnostic food reach is measured from the closest known colony entrance rather than only the founding nest. Legacy inter-nest brood delivery accepts ordinary home-affiliated caregivers, and the artificial 24-brood total cap was replaced with connected capacity bounded by the colony's population cap. The 32-cell restriction remains only in the old in-flight maintenance policy, not in ordinary excavation or save validation. Focused regression fixtures exercise adoption, ordinary return and excavation, and legacy resident migration.

### Common persistent nest registry
Every nest now has the same stored record shape (stable colony-local nest ID, entrance, nursery, reserved cells and creation/work/completion times). The original nest records its initial excavated volume and subsequent excavation; secondary records are compatibility views of the same shape. Individuals store a stable home ID alongside the legacy entrance mirror, and old saves reconstruct the original connected underground component and assign IDs to existing secondary records. Home geometry is not copied into a second inventory. Old relocation jobs still reference entrance IDs pending migration. No new queen-movement policy in this commit.

### Generic inter-nest journeys
New voluntary settlements use a temporary stable-ID journey rather than starting a satellite duty cycle. The route must be physically learned, and travel checks actual terrain, reserves and local hazards on each step. The same journey can reverse from a secondary home to the original home; resident stress is measured relative to the individual's affiliation. Actual carried fungus uses the shared material operation, and arrival adopts the new home and returns to the ordinary task loop. Existing saved satellite duty jobs continue only as legacy in-flight jobs; no new legacy resident or supply cycle is started by the main worker dispatcher. Primary-to-secondary brood transport and initial construction remain legacy workflows; arbitrary satellite-to-satellite learned links are not yet implemented.
