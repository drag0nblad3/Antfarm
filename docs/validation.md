# Validation and performance

## Automatic gates

- **simulation checks:** Node 22, `node --test`, on pull requests and main pushes, plus a seven-day matched rock-ant natural smoke run that checks invariants and checkpoint roundtrip (not mandatory relocation). Superseded runs in the same group may be canceled.
- **Browser, Android and simulation validation:** relevant pull requests exercise Chromium layouts and interactions at 360×780, 780×360 and 1280×800, and unsigned Android compilation. Historical exact-state and intervention diagnostics remain available through manual dispatch.
- **WebGL renderer performance and pixel validation:** relevant renderer/host/UI changes run actual Chromium WebGL stress and pixel checks.

These gates are not a substitute for device testing. Android unsigned compilation is not a signed release; Chromium captures are not device screenshots. No signed APK is built by this policy.

## Research milestone workflows

Long experiments are retained as manual GitHub Actions workflows (founding, species viability, habitat/maturation, annual resilience, ecology, competition, odor ablation, natural performance, relocation, etc.). Choose a revision and dispatch the relevant matrix rather than automatically launching all of them on every change. Old queued runs are not automatically canceled by this change. Record revision, seeds, treatments, duration and all outcomes. Do not silently omit failed colonies or zero-emergence trials.

Relocation:
```sh
node scripts/nest-relocation-benchmark.mjs rock 60 42 30
```
Arguments: species, nominal days (7–90), seed, first day of four-day localized water intervention. Default duration 60 days and first stress day 30, with a matched untreated world. The stress day must leave at least four days for the intervention. Natural runs never assign workers, brood moves or construction. Output includes daily metrics, first stage times, daily-sampled peak resident/site counts and elapsed wall time. Checkpoints roundtrip exactly.

For every experiment distinguish:
- Controlled mechanism tests and invariants.
- Natural behavior counts, timing and unsuccessful outcomes.
- Synthetic population load, which tests computation rather than viability.
- Actual phone frame timing and memory use, which require device measurements.

Earlier exact-state benchmarks compare pinned historical revisions, not the latest source. See [HISTORY](../HISTORY.md) for old numerical results. No fixed speedup or universal survival target is claimed.
