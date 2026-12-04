# Species architecture proposal

> **Historical evidence and implementation ledger.** Sections below were written at different revisions; old descriptions of available species, population limits, rendering, and missing features are not current status. Consult [current status](current-status.md) and [README](../README.md) for present capabilities. The numerical coefficients remain provisional.


Keep one validated reference profile at a time. Species should be selectable per colony, not merely visual skins. Use shared engine components with profile-specific behavior, parameters and evidence. Custom combinations must be explicitly marked experimental; no claim that such combinations exist in nature. Current implementation is a provisional Lasius niger-inspired profile only.

Candidate sequence:
- Lasius niger: mass recruitment, aphids, generalized labor.
- Pogonomyrmex barbatus: seed storage, encounter-regulated outbound foraging, no food-source trail recruitment.
- Pheidole dentata: major/minor morphology and changing role thresholds.
- Atta cephalotes: fungal cultivar, vegetation processing, worker polymorphism and waste segregation.
- Temnothorax (choose exact species when researching): tandem recruitment and quorum nest relocation.
- Myrmecocystus (choose exact species): replete storage and arid ecology.
- Solenopsis invicta: aggressive recruitment, worker size diversity, flood adaptation.

Evidence: https://doi.org/10.1146/annurev-ento-011118-111923 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC3071749/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC2915909/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC12503253/ .

Architecture: separate local sensory input, recruitment policy, food processing, reproductive rules, morphology, climate tolerances and nest constraints. Each colony owns its identity and chemical signature. Shared ecosystem uses actual inter-colony encounters rather than centrally orchestrated war. Profile identity and version must persist in checkpoints. Do not simply add all available mechanisms to each species. Real-world parameter sources, uncertainty ranges and simulated scale should be documented per profile. Multi-colony execution and custom editor are not implemented yet.

## Implemented first modules

Profiles select composable trait settings in src/species.mjs. Garden ant, harvester, Pheidole and Atta are playable, as is custom. Encounter recruitment uses a worker-local decaying signal; seeds are carried and processed by returning workers (not yet a communal granary). Leaves carry substrate to a spatial fungus garden; moisture, disease, tending and substrate affect growth. Crop capacities model repletes experimentally; sizes affect transport and defense. Temperate slowdown is temperature-dependent, not a full seasonal calendar. No tandem recruitment, rafting, multiple colonies, inheritance or actual colony relocation yet. All founding scenarios intentionally share a two-chamber nest for comparison, not exact species-specific founding structures. Scenario scheduling is shared by interactive and experimental runs. Renewable insects and vegetation are patch models, not individual organisms. Source links in species profiles distinguish behavioral inspiration from uncalibrated numerical coefficients.

Shared ecosystem prototype now supports two independently selected colonies with separate recruitment fields and a common habitat. Recognition is currently exact colony identity rather than a chemical-signature similarity model. Shared surface competition and local conflict are implemented; colony founding, multiple queens, relocation, reproduction and genetic inheritance remain outstanding.

Added provisional Temnothorax albipennis, Myrmecocystus mexicanus and Solenopsis invicta profiles. Tandem food recruitment, replete storage and stronger defense are active modules; acorn nest relocation, fire-ant rafting and mating flights are not implemented. Learned recognition now modulates foreign-worker risk; ownership still uses identity.
