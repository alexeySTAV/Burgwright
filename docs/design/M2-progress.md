# M2 progress

Format: docs/design/PROGRESS-TEMPLATE.md. Steps 1–11 were done by the former milestone agent (pre-AGD-revision).

## M2: Package scaffold and plugin wiring — done — d617732
## M2: Robustness — done — a6e308f
## M2: Stubs and placeholders — done — b2d991d
## M2: geom2 — done — c62e3c1
## M2: base.water — done — f78befd
## M2: Size model and planner skeleton — done — a82ea16
## M2: Shared machinery — done — aa5837b
## M2: Building derivation — done — 3187030
## M2: village.forms — done — 2ad7a89
## M2: organic.streets — done — 72e14fd
## M2: Debug SVG and gallery — done — adfb805

## CP-M2a — Gallery review — amendment 1 raised 2026-11-18

## 11b–14 — amendment-1 fixes + early steps 12–14 — WIP — uncommitted
- done-check: none run; the agent was paused (usage limit, then stopped) before verifying
- last hand-back: "add provenance/decisions, then run the quick test pass (3 seeds) for all layers tests"
- WIP only: edited files:
   M DECISIONS.md
   M PROVENANCE.md
   M packages/layers/scripts/debug-svg.ts
   M packages/layers/src/index.ts
   M packages/layers/src/planner/plan.ts
   M packages/layers/src/presets.ts
   M packages/layers/src/shared/approach.ts
   M packages/layers/src/shared/assemble.ts
   M packages/layers/src/shared/districts.ts
   M packages/layers/src/shared/graph.ts
   M packages/layers/src/shared/growth.ts
   M packages/layers/src/shared/invariants.ts
   M packages/layers/src/shared/lots.ts
   M packages/layers/src/shared/town.ts
   M packages/layers/src/shared/walls.ts
   M packages/layers/src/strategies/organic-streets.ts
   M packages/layers/src/strategies/village.ts
   M packages/layers/src/tuning.ts
   M packages/layers/src/water/base-water.ts
   M packages/layers/src/water/spec.ts
   M packages/layers/test/city.test.ts
   M packages/layers/test/shared.test.ts
   M packages/layers/test/town.test.ts
   M packages/layers/test/village.test.ts
  ?? packages/layers/src/planner/cityparams.ts
  ?? packages/layers/src/shared/envelope.ts
  ?? packages/layers/src/shared/roads.ts
  ?? packages/layers/src/strategies/organic-wards.ts
  ?? packages/layers/src/water/terrain-input.ts
  ?? packages/layers/test/cityparams.test.ts
  ?? packages/layers/test/inputs.test.ts
  ?? packages/layers/test/replay.test.ts
  ?? packages/layers/test/shape.ts
  ?? packages/layers/test/wards.test.ts
  ?? packages/layers/testdata/
- remaining: everything from Step 11b-0 on (§10 cards); testdata/ is scratch, delete

## 11b-0 — Baseline commit of WIP — done — 8c1abb2
- done-check: npm run typecheck → exit 0; commit exists
- failing in BURGWRIGHT_SWEEP_SEEDS=3 npm test (4 tests, 3 files, not fixed here):
  - city.test.ts: "city × s0…s2" (assertShape overall compactness 0.33), "ward-city × s0…s2" (also fails)
  - cityparams.test.ts: "planFromCityParams + planSettlement + generate … 40 fixtures" (INV-07: 2-node street component at town.0.snn5 disconnected)
  - village.test.ts: "presets hamlet, village, river-village × s0…s19"
- testdata/ deleted (scratch).
