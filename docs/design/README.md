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

M2 now: implementing the society-sim spike wave S10 (amendments 54-58); its cards are in `spikes/M2/society/SPIKE.md` (`### S10…`), not in the doc's §10. M2 history: amending (amendments 12–19 folded; 19 (2026-12-04, CP-M3a3) cards 26a–26c done; 20 (2026-12-04): land-first organic towns replace streets-first growth, inspect tool — cards 28a–28h (26d–26g superseded); 21 (2026-12-08) built cover; 22 (2026-12-08, gallery cp4c): block conservation, building shapes, tracks, legend — cards 28o–28t; 23 (2026-12-09): household plots and buildings (series strip plots, households, re-plot retired, cover 35–50%, bigger core blocks, wharf/through plots, shanty paths, ≥ 2 gates) — cards 29a–29j; 24 (2026-12-09): land-value field before plots (attractor sites, C/A field, rank/wealth/households per slot, noxious trades, exchange) — cards 30a, 30b, 29c1, 29c2; owns the land-value field contract (§6.5.8, FR-45); 25 (2026-12-09): research fidelity — relative ranks and merchant gate, LV_RING_V 0.6, A tol 0.015, core depth 20–30 by rank, research widths, built depth per rank, back courts — cards 30j1, 31a–31f; 26 (2026-12-09): merchants and inns from a rich-slot mix — card 31a3; 27 (2026-12-09): reserves and frontage from research (strip floor, market area, back lane, secondary markets, castle, quay strip) — cards 32a–32c; 28 (2026-12-11): square corners from the streets (cut ends 75–105°, square corner houses, corner measure), INV-T2 from the esplanade edge — cards 33a–33c; 2026-12-11 cp7 rejected (Alexey): card dispatch stopped; approach review docs/research/generation-approach.md; spike spikes/M2/frontage-first (cards F1–F5) decides between a frontage-first amendment and the minimal fallback; amendments 29–31 (2026-12-15): plan-units / G-AP spikes, failed; 32 (2026-12-15): WFC fabric spike spikes/M2/wfc-fabric, cards W1, W2a, W2b → CP-A-M2-1; W1a, W1b fix cards; 33 (2026-12-15): W2a vetoed, street-shape gate, field-aligned mesh, line continuation — cards W2c0, W2c; 34 (2026-12-15): strategy review after W2c, WFC closed; oracle spike spikes/M2/oracle card O1, blind lineup decides, agreed exit = authored/Claude-proposed skeleton; 35 (2026-12-15): O1 lineup failed on buildings → plot and building layer first on real streets, cards B0–B2, CP-A-M2-2; O2 parked; 36 (2026-12-16): CP-A-M2-2 passed on B1, B2 dropped, density by era (burgage cycle), S1 + R1, CP-A-M2-3; 37 (2026-12-16): CP-A-M2-3 failed → O2 on a 20-town catalogue; burgage module on a StreetInput seam); 40 (2026-12-16): O2 closed, plan-type skeletons spike (K0–K2, L1), controlled lineup, era-dated streets, cards 34d–34e; 48 (2026-12-16, branch society-sim): society simulation replaces the fabric approach, Julia spike spikes/M2/society S-R1/S-R2/S-REF/S0–S2 → CP-A-sim1; 49 (2026-12-17): CP-A-sim1 automatic gate G1–G5, no placement rule on top of the sim, diagnosis card S3; 50 (2026-12-17): S3 verdict architecture → terrain + co-evolving routes and market, gate v2, wave 2 S4–S7; 51–53 (2026-12-17): terrain as cost/desire, trade market, gate v3, flood/founding; 54 (2026-12-17): v3 failed → outline (c) mechanisms S10a–S10j, calibration on research targets, gate v4; 57 (2026-12-18): rent per band before [money] bind, S10e2 changed; 58 (2026-12-18): [safety] switch S10k1/S10k2, founding diagnostic S10g2, long runs on CI (S-CI, S-CI2), S10h split S10h1/S10h2)


## External contracts

| Contract | File | Owner |
|----------|------|-------|
| CityParams v1 (FMG "Open city" fragment) | `docs/external/fmg-city-params-v1.md` | FMG artifact project (copied 2026-11-13) |

## Notes

- M4's renderer can start against M1 fixtures once M1 is `done`; it does not have to wait for M3.
  The orchestrator decides whether to run it in parallel with M2/M3.
- M5 reads the FMG command protocol from the private FMG project (`~/probe/FMG`, design doc +
  amendments 3–5) and restates only what it needs; those files are not copied here.
