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
