# Species architecture proposal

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
