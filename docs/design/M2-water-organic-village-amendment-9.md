---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-24"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
status: folded
---

# M2 amendment 9 — served streets by touching, plus stub removal

Approved by Alexey 2026-11-24 ("Sure, go for it"), on the evidence of Step 19b's WIP (d13cbd5).

## Change set

C1 — cross-cutting, changed data contract / invariant: the served-street test in §6.5.1 step 9 and
§13 changes from `lot.frontage === edge` to "touches the carriageway", and pruning gains a bounded
stub-removal rule.

Evidence (19b): strict frontage left ~12% of edges unserved (short house-less junction links that
INV-07 needs); re-instating pruned lots inflated ward-city to 8439 lots vs target 5926; touching
alone left 1.1–1.2% unserved (limit 1%).

## Patches

P1 — §6.5.1 step 9, replace
"A non-approach street edge must be the `frontage` of at least one kept lot that carries derived
buildings or a landmark (open, yard and market lots don't count unless a landmark stands on them).
[Amendment 8] Edges that fail are removed, dead ends first and repeatedly. An edge is kept anyway
only if removing it would disconnect two lot-bearing parts of the graph (INV-07); that is logged at
DEBUG."
with
"A non-approach street edge is served if at least one kept lot that carries derived buildings
touches its carriageway, or a landmark / special site stands on it (open, yard and market lots
don't count unless a landmark stands on them). [Amendments 8, 9] Edges that fail are removed, dead
ends first and repeatedly. An edge is kept anyway only if removing it would disconnect nodes that
were connected to the market before pruning (INV-07); that is logged at DEBUG. [Amendment 9] Such
an unserved link may instead be removed together with a dead-end stub of at most `STUB_EDGES` (2)
edges that only it connects, dropping the stub's lots, within a per-town budget of
`STUB_LOT_SHARE` (3%) of lots **and never taking the lot count below the ±10% band of N**."

P2 — §13 "Served streets and bridges", replace
"every non-approach street edge fronts a kept lot with buildings or a landmark"
with
"every non-approach street edge is touched by a kept lot with buildings or carries a landmark
[Amendment 9]"

P3 — §10 Step 19b, Do bullet 1, replace
"served test by frontage (lot.frontage === edge, with buildings derived or a landmark)"
with
"served test by touching (a kept lot with derived buildings touches the carriageway, or a
landmark) [Amendment 9]"

P4 — §10: add Step 19b2 (below) after Step 19b.

## Impact table

| Consumer | Resolution |
|----------|-----------|
| §6.5.1 step 9 prune text | UPDATE → P1 |
| §6.5.1 step 9 "count within ±10% of N" | UPDATE → P1 (stub budget bounded by the band; see contradiction) |
| §13 Served streets and bridges | UPDATE → P2 |
| §13 Shape / lot-count targets (±10%) | UNAFFECTED: P1 makes stub removal respect them |
| §6.4 bridge served rule (120 m both bridgeheads) | UNAFFECTED: bridges keep the distance rule |
| INV-07 | UNAFFECTED: wording unchanged; P1 states the market-connectivity guard explicitly |
| Step 19b card | UPDATE → P3; remaining work → 19b2 |
| Step 19c (gallery, README) | UNAFFECTED: runs after 19b2; README served section already updated by 19b WIP, 19b2 checks it |
| tuning.ts `STUB_EDGES`, `STUB_LOT_SHARE` | UPDATE (already in code at d13cbd5) |

## Contradiction check

Found 1: stub removal (up to 3% of lots) vs prune's "count within ±10% of N" and the sweep's
lot-count target. A town already pruned near −10% loses stub lots and falls below the band; this
matches the 19b failure "lots 533 vs target 593" (−10.1%). Resolved in P1: the stub budget is
min(3% of lots, lots above N·0.9). 19b2 verifies this is the cause.

## Invariant ledger

- `STUB_EDGES` = 2: a stub must be a short dead end (≤ 2 edges) so no lot-bearing district is
  removed. Verify: no ward/city sweep loses a district.
- `STUB_LOT_SHARE` = 3%: must stay well below the ±10% lot band; capped by the band's slack per
  town. Verify: lots within ±10% of N for every preset and seed.

## Re-issue list

| Card | Kind | Covers |
|------|------|--------|
| 19b2 — Finish 19b: lot band under stub removal | NEW (DELTA on 19b WIP) | C1 |

**Step 19b2 — Finish 19b: lot band under stub removal.**  model: sonnet · parallel-ok: no · depends: Step 19b (WIP d13cbd5)
Goal: §13 "Served streets and bridges" and the lot-count targets hold together at 20 seeds; town s2 and ward-town s2 have no house-less streets.
Read: §6.5.1 (step 9), §13 (Served streets and bridges, Shape), INV-07
Files: packages/layers/src/shared/{served,town}.ts, src/tuning.ts, test/served.ts, test/culture.test.ts, packages/layers/README.md (served section only)
Do:
- find the town seed at "lots 533 vs target 593" (20-seed town sweep at d13cbd5); confirm the cause (stub removal below the ±10% band, or the market-connectivity guard) with `STUB_EDGES=0`
- cap the stub budget at min(`STUB_LOT_SHARE` · lots, lots above 0.9 · N); fix the other cause if that is it
- generate town s2 and ward-town s2 and check no non-approach street lacks a touching house lot (one rendered image each at most)
- README served section matches §6.5.1 step 9; `npm run detlint`; re-pin culture
Done-check: per file, three at a time, ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then culture.test.ts.
Out of scope: bridges; strict frontage.

## Downstream contracts

None (M3–M5 don't consume the served rule).

## Open questions

None.
