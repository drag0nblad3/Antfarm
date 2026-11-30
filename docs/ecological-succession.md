# Ecological succession and nest relocation

This batch changes non-parasitoid births into eggs, followed by juvenile development and (beetles and ladybirds) pupation. Development is temperature dependent, feeding is juvenile-dependent and flooding damages immature stages. Existing adults and old saves remain valid. Reproduction is still a resource-dependent individual credit proxy, not an explicit mating system. Grasshoppers consume actual plant health and move between local plants; they are not renewable protein tokens. Plant and insect coefficients are provisional.

Phorid movement now samples a bounded neighborhood of exposed compatible hosts, weighted by activity, shelter and distance. Actual infection remains contact-limited, daylight-limited and egg-limited.

Nest pressure is a local observation of foreign scent and exposed rivals. Eligible home defenders relay a little alarm when they encounter substantial pressure. Site assessment is a reusable local primitive combining water, excavation, shelter and pressure. It is not yet a scout memory or relocation behavior. The separate multi-colony branch must be reconciled before extending this system to relocation.

## Relocation roadmap
1. Record short-lived local observations of nest hazard and candidate sites per scout. Avoid knowledge of unseen cells; site quality is noisy and updated on revisits.
2. Model repeated adverse conditions (flooding, collapse, pathogen load, prolonged competition) before emigration becomes likely. Do not force a move just because a neighbor has a higher score.
3. Scouts recruit using the existing species-specific recruitment mechanisms, with independent repeated site visits and a quorum. Failed assessments expire.
4. Establish a physically reachable entrance and chamber before moving any queen, brood or fungus. Extend navigation to multiple known entrances, preserving original route traces. Move each adult and transported brood through actual adjacent cells, allowing interrupted relocation and split nests.
5. Retire the old entrance only after transfers or genuine abandonment. Leave remaining resources, soil, dead brood and odors behind; competitors may later occupy the old nest.
6. Update world identity, shared occupancy, checkpoint schemas, renderer overlays and validation together. Test flood recovery, contested sites, failed moves, species differences, and resource conservation. Do not relocate by rewriting positions or teleporting a nest.

## Validation
Run node --test tests/*.test.mjs. Assess stage durations and persistence across seeded seasonal habitats; compare plant recovery, herbivory pressure and parasitoid search success to the parent branch. Test mobile performance with multiple mature colonies once the branches are reconciled.

## Local observation implementation
Workers sample hazards only near their own entrance or queen chamber. Repeated exposure accumulates a decaying individual stress memory; one event does not immediately change behavior. Existing scouts record up to four sites visited on the ground, revisit after sufficient time, and exchange direct reports with nearby workers at home. Shared reports retain their original observer and never count as additional independent visits. Stress can bias normal scout departure toward a remembered site; food, danger and physiological constraints still apply. Metrics show the most independently observed sites. There is no quorum decision, new entrance construction or transfer yet.

## Local quorum and pilot excavation
Directly observing a candidate can now lead a stressed scout to wait there for up to 45 biological minutes. A quorum counts only distinct eligible workers physically on or adjacent to that site with recent firsthand assessments and active commitments. Tandem species use a smaller provisional quorum, fungus growers a larger one; contact report cadence is trait-dependent, not a full relocation tandem mechanism. The site is reassessed before work, so flooding, foreign pressure and alarms prevent new excavation. Workers remove one actual granule from the first underground cell, carry it to an adjacent surface cell and dump it; ordinary soil accounting and deaths remain in force. No chamber, secondary entrance navigation, queen or brood movement is enabled yet. Completed pilot openings remain in the terrain, even if work stops. Candidate choice and local quorum parameters need natural-run calibration.

Deliberate nest-inspection trips now use physical ground movement toward the remembered candidate ahead of food cues, subject to reserves, stress, range, danger and a time limit. Completed inspections return to the original nest without laying food trails. Pilot workers can return to their excavation site after unloading soil. Inspection movement and completion are visible in diagnostic counters.

## Secondary construction
A successful pilot opening can register one of a limited number of distinct local worksites. A small connected shaft and chamber layout is excavated one granule at a time. Only scouts with firsthand site observations who physically encounter the opening can join; a work session is bounded by reserves, stress and hazards. Each load travels through open adjacent cells to the surface before disposal. A blocked exit can delay or trap a worker rather than teleport it. Partly built chambers remain in the terrain, and a completed chamber can later become unusable through flooding or collapse. The original queen and entrance are unchanged. This is construction infrastructure only: no satellite population, brood relocation or new primary entrance has been enabled.

Run `node scripts/nest-relocation-benchmark.mjs rock 14 42` for matched control/stress trials. The experiment changes only local environmental moisture during days 2–6 and records worker survival, scouting, commitments, pilot digs, projects and completed chambers. Zero completed chambers is a valid outcome; the manual workflow covers three species and two seeds. Secondary construction does not contaminate the primary tunnel memory, and world validation rejects overlapping secondary projects.
