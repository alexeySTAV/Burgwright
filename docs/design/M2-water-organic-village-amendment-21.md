---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-12-08"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 Amendment 21: built-cover ranges from measured historic cores

## 1. Change Set

| ID | Change | Kind |
|---|---|---|
| C1 | §6.6 built-cover ranges: core 50–70% → **45–60%**, suburb 25–45% → **25–40%** (district-wide medians). The house-rule constants (`REAR_WING_P`, `BACKHOUSE_P`, …) stay as specified. Source: Alexey, 2026-12-08, from the research in spikes/M2/cover-research/REPORT.md. | cross-cutting: changed invariant (threshold) |

Why: 28e5c could not lift land-first core cover above 0.47–0.53 with plot geometry. The [VERIFY] ranges were then measured on OSM, per block (streets, squares, parks and water excluded, 2 m raster). Cores: York 0.46, Chester 0.46, Lübeck 0.49, Nuremberg 0.48, Bruges 0.54, Tallinn 0.56 (mean 0.50). Densest blocks: 0.64 (York Shambles) and 0.71 (Chester Rows). Suburb ribbons outside the gates: 0.30–0.38 (York ×3, Chester). The old 50–70% describes dense blocks, not district medians. Caveat kept in the text: the footprints are today's (Nuremberg was rebuilt), so the values are approximate. Published figures were not retrievable, so the Nolli/Merian [VERIFY] stays open.

## 2. Patches

### [C1-a] §6.6 Built cover

Old:
```
- **Built cover** [Amendment 12]: over core districts, building footprints cover 50–70% of block
  area (median over 5 seeds of `town`, `walled-town`, `city`); over suburb districts
  25–45%. These ranges are the invariant the constants above serve [VERIFY: Nolli 1748, Merian
  town views, 19th-c. cadastral plans]; tune the constants, not the ranges.
```
New:
```
- **Built cover** [Amendments 12, 21]: over core districts, building footprints cover 45–60% of block
  area (median over 5 seeds of `town`, `walled-town`, `city`); over suburb districts
  25–40%. These ranges are the invariant the constants above serve; tune the constants, not the
  ranges. Source [Amendment 21]: OSM footprints measured per block (streets, squares, parks, water
  excluded) on well-preserved cores, York 0.46, Chester 0.46, Lübeck 0.49, Nuremberg 0.48, Bruges 0.54,
  Tallinn 0.56; dense single blocks reach 0.64–0.71; suburb ribbons beyond the gates 0.30–0.38
  (spikes/M2/cover-research/REPORT.md). Today's footprints, so approximate [VERIFY: Nolli 1748,
  Merian town views, 19th-c. cadastral plans].
```

### [C1-b] §13 Built cover

Old: `- Built cover [Amendment 12]: §6.6's ranges hold (5 seeds of \`town\`, \`walled-town\`, \`city\`);`
New: `- Built cover [Amendments 12, 21]: §6.6's ranges hold (5 seeds of \`town\`, \`walled-town\`, \`city\`);`

### [C1-c] §10 Step 28e5c — replaced (see §6, CHANGED)

## 3. Impact Table

| Consumer | Resolution | Reason / new text |
|---|---|---|
| §6.6 Built cover | UPDATE | C1-a |
| §6.6 house-rule constants (REAR_WING_P, BACKHOUSE_P, front depths) | UNAFFECTED | They serve the range; current values give core medians 0.47–0.53, inside 45–60%. No retune. |
| §13 Built cover criterion | UPDATE | C1-b (cites the amendment; text refers to §6.6's ranges, so the values follow) |
| `.meta.json` `builtCover` (§ line 470) | UNAFFECTED | Reports a measurement; no threshold. |
| test/built-cover.test.ts CORE [0.5,0.7], SUBURB [0.25,0.45] | UPDATE | via 28e5c: CORE [0.45, 0.6], SUBURB [0.25, 0.4]. |
| §10 Step 23/23a (cover tooling, built-cover tuning) — done | UNAFFECTED | Historical; their test is updated by 28e5c, no re-run. |
| §10 Step 28e5 failure text "0.498 vs [0.5, 0.7]" | UNAFFECTED | Historical; card is marked split. |
| §10 Step 28e5c | UPDATE | CHANGED card, §6. |
| §10 Steps 28e5d, 28f–28h | UNAFFECTED | Do not read built cover. |
| §10 Steps 26*/27* read-lists "§13 (Built cover)" | UNAFFECTED | They cite the section; the section still exists. |
| M3a §0 restatement of §6.6 Built cover | UPDATE | §7 Downstream. |
| M3a §6.5 planned-block bands (≥1850 45–70%, pre-1850 25–45%, baroque 40–60%) | UNAFFECTED | M3a-owned ranges for planned perimeter blocks, not §6.6 old-town districts. Their [VERIFY] is a separate question for M3a. |

## 4. Contradiction Check

- §6.6 ↔ §13 ↔ built-cover.test: all three name the same ranges after C1 and the 28e5c test update. OK.
- §6.6 suburb 25–40% ↔ M3a pre-1850 planned band 25–45%: different populations (organic suburb districts vs planned perimeter blocks). No contradiction; noted for the M3a checkpoint.
- Medians at 9e1744b (core town 0.49, walled-town 0.47, city 0.53) fall inside the new core range; suburb 0.506 is outside, which 28e5c fixes. OK.

## 5. Invariant Ledger

| Value | Invariant | Verification |
|---|---|---|
| Core range 45–60% | Brackets the measured per-block cover of well-preserved historic cores (0.46–0.56) with ~1 point margin below, and stays below dense single blocks (0.64+). | Measured; implementer only re-measures the generator. |
| Suburb range 25–40% | Brackets measured ribbon suburbs (0.30–0.38). | Same. |
| RIBBON_W_M [12,17], RIBBON_D_M [28,40] (28e5c) | Suburb median in 25–40% while town/landfirst/landfirst-plots still pass; ribbon lots ≥ 14 m wide take the detached-house path. | 28e5c measured ~0.28 at 5 seeds; implementer re-verifies. |

## 6. Re-issue List

| Card | Status | Model |
|---|---|---|
| 28e5c — Built cover on land-first towns | CHANGED | sonnet |

**Step 28e5c — Built cover on land-first towns.**  model: sonnet · parallel-ok: no · depends: Step 28e5b · Doc fix 2026-12-07 (split of 28e5) · Amendment 21
Goal: built-cover.test passes at 3 seeds against Amendment 21's ranges (core median in [0.45, 0.6], suburb median in [0.25, 0.4]).
Read: §6.6 (Built cover), §6.5.1 step 8 (ribbons), §13 (Built cover)
Files: packages/layers/src/tuning.ts, packages/layers/test/built-cover.test.ts
Do:
- Test: CORE [0.45, 0.6], SUBURB [0.25, 0.4]; update its header comment (cite Amendment 21).
- Suburbs: tuning.ts RIBBON_W_M [9,14] → [12,17], RIBBON_D_M [24,34] → [28,40] (from spikes/M2/step28e5c-wip.patch; do NOT take its LOT_REL_AREA change). Measured in the WIP: suburb median ~0.28; core medians at 9e1744b town 0.488, walled-town 0.471, city 0.527.
- Do not change core derive/rules.ts or other plot geometry.
Done-check: typecheck rc 0; detlint rc 0; built-cover and wealth pass at 3 seeds; town, landfirst, landfirst-plots pass at 3 seeds; culture re-pinned and listed. city.test at 3 seeds: hand its command back.
Out of scope: rules.ts, civic, core plot geometry.

## 7. Downstream Contracts

**M3a-planned-extension.md §0** (restatement of M2 §6.6 Built cover): replace
```
- **Built cover** [Amendment 12]: over core districts, building footprints cover 50–70% of block
  area (median over 5 seeds of `town`, `walled-town`, `city`, `ward-city`); over suburb districts
  25–45%. These ranges are the invariant the constants above serve [VERIFY: Nolli 1748, Merian
  town views, 19th-c. cadastral plans]; tune the constants, not the ranges.
```
with
```
- **Built cover** [M2 Amendments 12, 21]: over core districts, building footprints cover 45–60% of block
  area (median over 5 seeds of `town`, `walled-town`, `city`); over suburb districts
  25–40%. These ranges are the invariant the constants above serve; tune the constants, not the
  ranges. Measured per block on OSM footprints of historic cores (0.46–0.56) and suburb ribbons
  (0.30–0.38), approximate [VERIFY: Nolli 1748, Merian town views, 19th-c. cadastral plans].
```
(`ward-city` dropped: removed by M2 Amendment 19.)

## 8. Open Questions

None. Noted for the M3a checkpoint (not blocking): M3a's own planned-block bands (§6.5) are also unmeasured; the same OSM method could check them against 19th-c. extensions.
