# Design docs — milestone index

Source: `docs/roadmap.md`, "Brainstormer Notes". One design doc per milestone, one owning agent each.
Step 17 (open-source release: CI, packaging, docs) is not its own milestone; each milestone's doc
includes the release work its packages need.

| Id | Doc | Roadmap steps | Checkpoint | Depends on | Owns contracts | Status |
|----|-----|---------------|------------|------------|----------------|--------|
| M1 | `M1-headless-core.md` | 1–4 (+17: monorepo, CI skeleton) | CP1 | — | `PROVENANCE.md`; settlement data model & schema v1; PRNG & stream derivation; operation registry API; invariant-suite API | done |
| M2 | `M2-water-organic-village.md` | 5, 6, 7, 9 | — | M1 | water/terrain layer output; layer-strategy interface (first users); bridge rules | implementing |
| M3a | `M3a-planned-extension.md` | 8, OQ-7, post-1800 bridges | CP-M3a | M1, M2 | `CityRequest`/`planCity`; growth model (population split); planned-layer conventions; post-1800 crossing rules; preset catalogue (M3a part); INV-P1…P5 | amending (amendments 1–8 folded; 8 (2026-12-04, CP-M3a3): ring only if bursting, inside first, compact E, no holes — cards 27a–27e after M2 28h; Section 0 updated for M2 Amendment 20; 9 (2026-12-08): burst share counts streets and squares; perf P7/P8 on hold; Section 0 C7/C8/C10 updated for M2 Amendment 24; INV-T2 and household corner houses updated for M2 Amendment 28) |
| M3b | `M3b-rail-industry.md` | 10 (+W1), 11 | CP2 | M1, M2, M3a | rail layer interface `{entries, stationHint?, constraints}`; preset catalogue (M3b part) | planned |
| M4 | `M4-render-app-io.md` | 12, 13, 14 | CP3 | M1 (M2/M3 for content) | SVG renderer API & styles; save-file format; CityParams v1 *consumer* side | planned |
| X1 | `spikes/X1/` (experiment, no design doc) | as-is skill bundle | — | M4 | none (findings feed M5) | planned (after CP3) |
| X2 | branch `exp/go-wasm` (experiment) | Go+wasm heavy kernels | — | M4, perf track G3 | none until merged | planned (after CP3) |
| M5 | `M5-claude-integration.md` | 15, 16 | CP4 | M1, M4 | artifact command protocol (Burgwright docs); `settlement-map` skill | planned |

M2 now: implementing the society-sim spike wave S10 (amendments 54–58).
Its cards are in `spikes/M2/society/SPIKE.md` (`### S10…`), not in the doc's §10.
M2 is amending. Amendments 1–60 are folded or logged in `M2-water-organic-village-amendment-N.md`.
The society simulation replaces the fabric approach (amendment 48, branch `society-sim`).
The current state is in `M2-progress.md`. The history is in the amendment files.


## External contracts

| Contract | File | Owner |
|----------|------|-------|
| CityParams v1 (FMG "Open city" fragment) | `docs/external/fmg-city-params-v1.md` | FMG artifact project (copied 2026-11-13) |

## Notes

- M4's renderer can start against M1 fixtures once M1 is `done`; it does not have to wait for M3.
  The orchestrator decides whether to run it in parallel with M2/M3.
- M5 reads the FMG command protocol from the private FMG project (`~/probe/FMG`, design doc +
  amendments 3–5) and restates only what it needs; those files are not copied here.

## Component files

M1, M2 and M3a are split into component files of at most 40 KB (M2 amendment 61, 2026-12-22).
Each core doc has a `## File map` that lists the file for every section. Section numbers did not change.
`archive/` holds done cards, old progress entries and amendment lists. Agents never read it.

## Hand-off and ledgers

- `DESIGN-QUEUE.md`: open design work (checkpoints, amendments, strategy reviews, questions).
- `OPTIONS.md`: every option considered, with its reason and what would reopen it.
- `GLOSSARY.md`: approved terms.
- `../research/FORCES.md`: what shaped the real thing; each doc's §4c maps it.
