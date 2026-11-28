---
skill: design-doc-amender-v2
applies-to: "M3a-planned-extension.md"
date: "2026-11-28"
caller-mode: "human"
change-count: 8
cross-cutting-count: 6
contradictions-found: 3
contradictions-resolved: 3
open-questions-count: 0
reissue-count: 5
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M3a amendment 3 — CP-M3a2: filled blocks, European blocks and patchwork, baroque Neustadt

Approved by Alexey 2026-11-28 ("Agree with everything. Fold the amendments, dispatch"). Covers the
CP-M3a2 batch B1–B6 and the gallery review D1–D3. Upstream: M2 amendment 12 (hang guard, despike,
intersectConvex, INV-L3, town built cover), restated in Section 0.

## 1. Change Set

```
[B1] keep Infill → no change (Amendment 2 stands).
[B3] leave fromPc's default → no change.
[B2] 19h drops an uncuttable overlapping E piece with a WARN; §6.2 says "no piece … is dropped silently"
     → [C1] PURELY-ADDITIVE (wording): a WARN-logged drop ≤ 0.2 m² is not silent.
[B6] core sideStreet() scans every street edge per lot
     → [C2] PURELY-ADDITIVE (perf, same output): bbox prefilter.
[B4] downstream of M2 am. 12 [C2]: holesBySpike workaround (Step 19h2) becomes dead weight
     → [C3] CROSS-CUTTING / changed data contract: remove it; Section 0 restates M2's new contracts.
[D1] planned blocks: 66% of baroque-residenz s3's planned lot area is `yard`; haussmann-city s2 has
     13 planned blocks (38.5 ha) with no lot, planned footprint cover 12%
     → wrong decisions: §6.5 lot depth U[16, 26] leaves big courtyards; §6.6 perimeter builds only a
       front range (+ one wing); no invariant bounds yard share or empty blocks.
     → [C4] CROSS-CUTTING / changed invariant (INV-P6, INV-L3 applies) + changed default (lot depth,
       derivation)
[D2] baroque-residenz s3: no palace, no fan, Neustadt wraps the wall, 75% yard
     → wrong decision: §6.10's guarantees (one side, palace for capitals) have no invariant; Step
       18b's test ran only the seeds that fit.
     → [C5] CROSS-CUTTING / changed invariant (INV-P7)
[D3a] grids read as Manhattan: thin ladder blocks one lot deep per side, one orientation
     → wrong decision: §6.4 separations (major 140 m, minor 75 m) give strip blocks; no diagonals.
     → [C6] CROSS-CUTTING / changed default (block dimensions) + altered protocol (diagonals)
[D3b] non-capital post-1850 extensions grew piecemeal over former fields
     → [C7] CROSS-CUTTING / changed data contract (new param `patchwork`, parcels in §6.4)
[S] size model consistency with denser blocks
     → [C8] CROSS-CUTTING / changed default (§8.2 households per lot, density band, net share)
```

## 2. Patches

#### [C1] B2 wording
**§6.2 step 3** Replace:
> no piece of `E`, `O`, the lot region or a yard is dropped silently. [Step 19a]

With:
> no piece of `E`, `O`, the lot region or a yard is dropped silently. [Step 19a] An `E` piece whose
> overlap with another piece cannot be cut away is dropped only if the overlap left is ≤ 0.2 m², with
> a WARN naming both pieces and the area (Step 19h). [Amendment 3]

#### [C2] B6 sideStreet prefilter
**§6.6** append:
> - Core `sideStreet()` prefilters street edges by bounding box (an edge whose box is farther than
>   the side-street distance from the lot's box is skipped). Output identical for every caller.
>   [Amendment 3]

#### [C3] Section 0 restatements; holesBySpike removed
**Section 0 C4, C5, C6**: replace with M2 amendment 12's FR-32, §7.4 table (adds INV-L3) and §6.6
narrow/wide-lot bullets, verbatim (see M2 amendment 12 §2 [C4]).
**Section 0** add:
> ### C9 — geom2 boolean contracts (M2 FR-04, §6.9, amendment 12)
> - polygon-clipping is called only through `geom2/boolean.ts`, which re-quantizes its output to the
>   0.1 m grid and drops slivers under 1 m². Every call is bounded by a step budget; a call over
>   budget throws `PcBudgetError`, which `tryOp` treats like any clipper error (next snap/shift).
> - `toPc` despikes the outer ring and every hole at the same default threshold, never at a
>   per-hole value.
> - `intersectConvex(subject, convex)` returns exactly `subject ∩ convex` for any subject, including
>   holes that cross or touch the convex boundary.

**§12** Replace:
> The
> only runtime dependency remains `polygon-clipping@0.15.7`, through `geom2/boolean.ts`.

With:
> The
> only polygon library remains `polygon-clipping@0.15.7` (vendored with a step budget, C9), through
> `geom2/boolean.ts`.

**§13 Concrete** Replace:
> - M2 presets' output hashes are unchanged by M3a (5 seeds each).

With:
> - M2 presets' output hashes are unchanged by M3a code (5 seeds each), against the M2 baseline
>   recorded by M2 amendment 12's last card. [Amendment 3]

#### [C4] Planned blocks are filled
**§6.5** Replace:
> - Lots: strips perpendicular to the frontage, width `PLANNED_LOT_W` U[12, 22] m (wealth-scaled,
>   §6.9), depth `PLANNED_LOT_D` U[16, 26] m; corners get one corner lot whose frontage is the longer
>   street. The remainder at the block centre becomes one `yard` lot (the courtyard), or, if it is
>   over 4 000 m², a second ring of lots on an inserted lane (the FR-32 lane rule, C4).

With:
> - Lots: strips perpendicular to the frontage, width `PLANNED_LOT_W` U[12, 22] m (wealth-scaled,
>   §6.9); each lot runs from the frontage to the block's centre line (the medial axis of the
>   block), clamped to [`PLANNED_LOT_D_MIN` 16, `PLANNED_LOT_D_MAX`] m (year ≥ 1800: 45; baroque:
>   40) [VERIFY]; corners get one corner lot whose frontage is the longer street. Only a centre band
>   the lots cannot reach becomes a `yard` lot (the shared court, tag `garden=1` when baroque or
>   villa); if it is over 4 000 m², a second ring of lots on an inserted lane (the FR-32 lane rule,
>   C4). A planned block gets lots on every street side; a block that cannot hold one lot is merged
>   with its neighbour across the shortest street, or dropped with that street (served rule).
>   [Amendment 3]
> - **Fill invariants:** INV-L3 (C5) and INV-P6. Built cover (footprints ÷ block area, perimeter
>   blocks): year ≥ 1850: 45–70%; before 1850 incl. baroque: 25–45%; villa blocks: 10–25% [VERIFY:
>   Berlin/Vienna tenement blocks, Cerdà blocks, Mannheim/Erlangen Neustadt plans]; checked by the
>   sweep test on the medians per preset.

**§6.6** Replace:
> Two new cases, dispatched on the lot tag `form` before the C6 cases; lots without `form` are
> unchanged (all M2 output hashes stay identical).
> - **`perimeter`**: a front range on the full lot width, depth U[12, 16] m, storeys from
>   `lot.storeys`. Lots ≥ 16 m wide get one rear side wing (party-wall side, 6–8 m wide, to 70% of the
>   remaining depth). A corner lot gets an L along both frontages.

With:
> Two new cases, dispatched on the lot tag `form` before the C6 cases; lots without `form` follow C6
> (M2's derivation, whose outputs M3a does not change). [Amendment 3]
> - **`perimeter`**: a front range on the full lot width, depth U[12, 16] m, storeys from
>   `lot.storeys`. Then, by year and wealth [Amendment 3]:
>   - year ≥ 1850 and wealth < `WEALTH_GARDEN_COURT` (0.7): a side wing along one party wall
>     (6–8 m wide) to the back of the lot; on lots deeper than 35 m a rear range (Quergebäude,
>     depth 8–12 m, full width) at the back; courts between ranges ≥ `COURT_MIN_M` (5.3) in both
>     directions [VERIFY: Berlin building order 1853];
>   - year ≥ 1850 and wealth ≥ 0.7: one side wing to 70% of the remaining depth; the rest is a
>     garden court;
>   - before 1850 (baroque included): a rear outbuilding (6–10 m deep, 50–100% of the width) with
>     probability 0.5; the rest is garden.
>   A corner lot gets an L along both frontages, plus the same rear rules on its longer side.

**§7.4** Insert after INV-P5:
> | INV-P6 | In every non-demolished planned block that holds no `park=1` and no landmark lot, `yard` lots cover ≤ `PLANNED_YARD_MAX_SHARE` of the block area (year ≥ 1850: 0.25; baroque and villa blocks: 0.5) [VERIFY], and at least one lot is a non-open lot with a building. [Amendment 3] |

**§3 FR-30** Replace:
> - FR-30 [REQUIRED] — Register INV-P1…P5 (§7.4), scoped mode per C1.

With:
> - FR-30 [REQUIRED] — Register INV-P1…P7 (§7.4), scoped mode per C1. [Amendment 3]

**§3 FR-32** append:
> Gardens (`yard` lots) and the per-layer cover numbers follow C4/M2 FR-82 as amended (same
> script); the m3a gallery index shows them per map. [Amendment 3]

#### [C5] Baroque Neustadt guarantees
**§6.10** append:
> - Guarantees [Amendment 3]: the Neustadt lies on one side: every planned lot without `from` has its
>   centroid within ±100° [VERIFY], seen from the main market, of the direction of the chosen gate
>   road. For a capital, exactly one `palace` landmark lot and 3 or 5 `avenue` edges tagged
>   `role=fan` start at its forecourt square. INV-P7 checks both; if no fan site exists after
>   scaling (Step 18b), the layer is retried (§9b) and finally refuses, naming the side and `E`'s
>   depth there; it never ships without the palace.

**§7.4** Insert after INV-P6:
> | INV-P7 | A planned layer with style `baroque` places every planned lot without `from` within ±100° of its gate-road direction seen from the main market; if `capital`, it has exactly one `palace` landmark and 3 or 5 `avenue` edges tagged `role=fan` with an end within 40 m of the palace lot's forecourt square. [Amendment 3] |

**§8.1** Replace:
> - Tags: street edges `role=ring|percee|gate-link|planned-link`,

With:
> - Tags: street edges `role=ring|percee|gate-link|planned-link|fan|diagonal|seam` [Amendment 3],

#### [C6] European block dimensions; diagonals
**§6.4** Replace:
> Separation: major `dsep` 140 m
>   (class `avenue` if it reaches the ring at both ends, else `street` 18 m wide), minor `dsep` 75 m
>   (class `street` 14 m wide); `dtest` = 0.5 · `dsep`.

With:
> Separation [Amendment 3]: major `dsep` = `BLOCK_LONG_M` U[150, 250] m (class `avenue` if it
>   reaches the ring at both ends, else `street` 18 m wide), minor `dsep` = `BLOCK_SHORT_M`
>   U[100, 140] m (class `street` 14 m wide), drawn once per layer (per parcel with `patchwork`);
>   baroque: major U[90, 130], minor U[70, 95] [VERIFY: Cerdà 113 m, Hobrecht 150–400 m, Vienna
>   80–150 m, Mannheim ~80–100 m]; `dtest` = 0.5 · `dsep`. **Block shape invariant** (sweep test):
>   over a preset's planned perimeter blocks (parks, landmarks and pieces cut by `E`'s edge
>   excluded), the median short side ≥ 70 m (baroque 55 m), median aspect ≤ 2.5, and ≤ 10% of blocks
>   are thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m [VERIFY].

**§6.4** Insert after the Graph bullet ("…a grid demand (§6.7). [Amendment 1]"):
> - **Diagonals and star squares** (styles grid, mixed, radial; not baroque) [Amendment 3]: after the
>   streamlines, add straight diagonal streets (class `street` 18 m, `role=diagonal`) between
>   anchors (ring×avenue junctions, gate junctions, squares, park and church sites, parcel corners on
>   avenues): a candidate lies ≥ 90% inside `E`, crosses no water, landmark or `O`, and meets both
>   local grid families at ≥ 25°; take candidates by length (ties by anchor ids) up to one per
>   `DIAG_HA` (60 ha [VERIFY]) of `E`. Their junctions with avenues and other diagonals become
>   ≥ 5-arm junctions and get a `square` (§6.9 rule, unchanged).

#### [C7] Patchwork extension
**§6.4** Insert after the Field bullet:
> - **Patchwork** (`patchwork: true`, §7.5) [Amendment 3]: before the field, split `E` into
>   **parcels** (former fields): first along avenues, the ring, kept lower streets and water; then
>   cut any piece over `PARCEL_MAX_HA` (25) by straight cuts across its longest axis at positions
>   from stream `[seed, "planned", "parcel", pieceIndex]` until every parcel is
>   `PARCEL_MIN_HA`–`PARCEL_MAX_HA` (6–25 ha, aspect ≤ 4) [VERIFY]. Each parcel gets its own grid
>   field: angle of its longest bounding road (else its longest edge) + U[−10°, 10°] (stream
>   `[seed, "planned", "parcel", parcelId]`), weight 1, plus the water-bank grids within 150 m; no
>   radial field; no blending across parcel borders. Streamlines are traced per parcel and stop at
>   its border. Every parcel border not on an existing street becomes a planned street (class
>   `street` 14 m, `role=seam`); streamline ends within 40 m of a seam or bounding road join it.
>   **Invariant** (sweep test, `E` ≥ 50 ha): planned street length binned by orientation (10° bins,
>   mod 180°) has ≥ 4 bins each holding ≥ 8% of the length [VERIFY].

**§7.1** Replace:
> style?: "auto" | "grid" | "radial" | "mixed";   // default auto

With:
> style?: "auto" | "grid" | "radial" | "mixed";   // default auto
>   patchwork?: "auto" | boolean;       // default auto: !capital && year ≥ 1850 (never baroque) [Amendment 3]

**§7.5** Replace:
> percees: number;                    // 0..3

With:
> percees: number;                    // 0..3
>   patchwork: boolean;                 // §6.4 parcels; false for baroque [Amendment 3]

**§7.3** append below the table:
> With `patchwork: auto` [Amendment 3]: `ring-city`, `grid-port` and `open-town-1900` are patchwork;
> `haussmann-city` and `baroque-residenz` (capitals) are not; `planned-city` follows the planner.

#### [C8] Size model follows the denser blocks
**§8.2** Replace:
> | households per lot | storeys × `DWELLINGS_PER_FLOOR` (2 at 15 m width, ∝ width) | a 5-storey tenement holds ~8–14 households |

With:
> | households per lot | expected footprint of the lot's derivation (§6.6 means for its width, depth, year, wealth) × storeys × 0.8 ÷ `DWELLING_M2` (year ≥ 1850: 55, wealth ≥ 0.7: 150; before 1850: 70) [Amendment 3] | a 5-storey front house holds ~8–14 households; with side wing and rear range ~20–35 [VERIFY: Berlin Mietskaserne] |

**§8.2** Replace:
> | residential lots | households / households-per-lot at mean width and storeys, in base-lot equivalents (15 m) | gross density of the extension 250–500 people/ha |

With:
> | residential lots | households / households-per-lot at mean width, depth and storeys, in base-lot equivalents (15 m wide at the mean depth) | gross density of the extension: year ≥ 1870 300–800, else 200–500 people/ha [VERIFY] [Amendment 3] |

**§6.2 step 2** Replace:
> area / `PLANNED_NET_SHARE` (0.38, settled at CP-M3a: gross 296–450 people/ha).

With:
> area / `PLANNED_NET_SHARE` (0.38 settled at CP-M3a for the old blocks; re-measured after
>    Amendment 3's larger blocks, whose street share is smaller [VERIFY]).

**§13 Concrete** Replace:
> gross density of `E` between
>   250 and 500 people/ha (median over the sweep).

With:
> gross density of `E` within
>   §8.2's band for the preset's year (median over the sweep); block shape, patchwork orientation,
>   built cover and INV-P6/P7 hold. [Amendment 3]

## 3. Impact Table

#### [C3] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| Section 0 C4/C5/C6 | UPDATE | restated from M2 am. 12 |
| Section 0 (new C9) | UPDATE | geom2 contracts M3a code relies on |
| strategy.ts holesBySpike (Step 19h2) | UPDATE | removed, Step 23 |
| §12, §13 M2-hash criterion | UPDATE | patches above |
| Step 19g/19j notes on looping clipper | UNAFFECTED | historical; their fixes (erosionBand, cleanRing) stay |

#### [C4] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5 lots | UPDATE | patch |
| §6.6 perimeter | UPDATE | patch |
| §6.6 "M2 hashes stay identical" | UPDATE | reworded (M2 changes its own hashes) |
| §6.9 villa (< 150 m² → yard) | UNAFFECTED | villa lots keep their rule; INV-P6 allows 0.5 in villa blocks |
| §6.9 parks / landmarks | UNAFFECTED | exempt from INV-P6 |
| §6.5 served streets | UNAFFECTED | fewer, bigger blocks; rule unchanged |
| INV-P5 | UNAFFECTED | still served by built lots |
| FR-13 lot count ±10% | UNAFFECTED (rule) | target recomputed by §8.2 [C8] |
| §6.2 Infill copies (from=) | UNAFFECTED | copies keep their polygons; INV-L3 counts them as lots of their block |
| FR-30, §7.4 | UPDATE | INV-P6, P7 |
| FR-32 gallery | UPDATE | cover numbers, gardens |
| Steps 7/8 (implemented) | UPDATE | superseded by DELTA Step 24 |

#### [C5] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.10 | UPDATE | guarantees |
| §6.9 palace row | UNAFFECTED | still fan centre, capitals |
| §7.4 | UPDATE | INV-P7 |
| §8.1 tags | UPDATE | `role=fan` |
| Steps 12, 18b (implemented) | UPDATE | DELTA Step 21 |
| §6.2 step 3 growth (hole fill, avenue pull) | UPDATE (by card) | for baroque the growth seeds from the gate road only (§6.10 already says so); Step 21 finds which rule (hole fill of Step 19a, Infill) spreads it around the wall |

#### [C6] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.4 separations | UPDATE | patch |
| Step 5 test "spacing within ±20% of dsep" | UNAFFECTED | relative to dsep |
| §6.4 avenue class for majors reaching the ring | UNAFFECTED | |
| §6.9 square rule (≥ 5 arms) | UNAFFECTED | now also fires on diagonal junctions — intended |
| §6.8 percées | UNAFFECTED | cut through `O`, not `E` |
| §6.10 baroque grid | UPDATE | baroque dimensions; no diagonals (the fan is its diagonal) |
| §8.1 tags | UPDATE | `role=diagonal` |
| INV-P4 corridors | UNAFFECTED | diagonals are `street` |
| §13 performance | UNAFFECTED (verify) | fewer streets; per-parcel tracing must stay within budgets |

#### [C7] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.1 CityRequest, §7.5 PlannedParams | UPDATE | `patchwork` |
| §7.1 refusals | UNAFFECTED | boolean/auto validated like `style` (unknown → invalid-params, existing rule) |
| §7.3 presets + equivalence test | UPDATE | presets carry the planner's patchwork value; the test keeps asserting equivalence |
| §7.1 style auto | UNAFFECTED | style still picked; patchwork applies inside parcels for grid/mixed/radial (radial weight dropped inside parcels) |
| §8.1 tags | UPDATE | `role=seam` |
| INV-P5 (seams are `street`) | UNAFFECTED | seams must be served or are removed by the served pass like any street |
| §6.3 avenues/ring | UNAFFECTED | parcel borders |

#### [C8] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §8.2 rows | UPDATE | patch |
| §6.2 `A_t` / `PLANNED_NET_SHARE` | UPDATE | re-measured |
| §13 density | UPDATE | patch |
| §7.2 growth shares | UNAFFECTED | population split unchanged |

## 4. Contradiction Check

Paired: §6.6 "lots without form unchanged (M2 hashes identical)" ↔ M2 am. 12 changing C6.
  CONFLICT → resolved: M3a code must not change M2 output; M2 changes its own baseline (patch).

Paired: deeper lots + rear ranges (more dwellings per lot) ↔ §8.2 lot target and 250–500 density.
  CONFLICT → resolved: households per lot from expected floor area; density band widened by era ([C8]).

Paired: INV-L3 (every block covered, a block with no lot is a violation) ↔ §6.5 served-street
  pruning that can leave lot-less blocks. CONFLICT → resolved: lot-less blocks are merged or dropped
  (§6.5 patch).

Value coherence: BLOCK_SHORT_M (100–140) vs PLANNED_LOT_D_MAX (45): two lot rows reach 90 m, so the
centre yard band is ≤ 50 m and INV-P6's 0.25 is reachable (a 120 × 200 m block: yard ≈ 14%).
Baroque: 70–95 vs 40 → yard band ≤ 15 m.

## 5. Invariant Ledger

| Value | Invariant | Supplied | Verify? |
|---|---|---|---|
| BLOCK_SHORT_M / BLOCK_LONG_M | European perimeter blocks, not strips: median short side ≥ 70 m, aspect ≤ 2.5 | U[100,140] / U[150,250]; baroque U[70,95] / U[90,130] | [VERIFY] |
| PLANNED_LOT_D_MAX | two lot rows nearly fill a block's short side; yard ≤ 25% | 45 (baroque 40) | [VERIFY] |
| PLANNED_YARD_MAX_SHARE | courts are courts, not fields | 0.25; 0.5 baroque/villa | [VERIFY] |
| COURT_MIN_M | minimum court for fire access (Berlin 1853) | 5.3 m | [VERIFY] |
| WEALTH_GARDEN_COURT | wealthy houses kept garden courts | 0.7 | [VERIFY] |
| built cover ranges | 1850+ 45–70%, pre-1850 25–45%, villa 10–25% | ranges | [VERIFY] |
| DWELLING_M2 | consistent with built cover and the density band | 55 / 150 / 70 | [VERIFY] |
| density band | 1870+ tenement districts 300–800 people/ha | band | [VERIFY] |
| PARCEL_MIN/MAX_HA, aspect | fields of the urban fringe | 6–25 ha, ≤ 4 | [VERIFY] |
| parcel angle jitter | parcels visibly differ in orientation | ±10° | [VERIFY] |
| orientation test | patchwork reads as patchwork | ≥ 4 bins ≥ 8% | [VERIFY] |
| DIAG_HA | a few diagonals per district, not a web | 60 ha | [VERIFY] |
| baroque sector | one side of the town | ±100° | [VERIFY] |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 21 — Baroque Neustadt on one side, always with its palace | DELTA | yes (Steps 12, 18b) | [C5] |
| Step 22 — Prefilter sideStreet by bounding box | NEW | — | [C2] |
| Step 23 — Remove holesBySpike | DELTA | yes (Step 19h2, acdca89) | [C3] |
| Step 24 — European perimeter blocks, filled | DELTA | yes (Steps 6, 7, 8) | [C4], [C6] block dims, [C8] |
| Step 25 — Patchwork parcels and diagonals | NEW | — | [C6] diagonals, [C7] |

**Step 21 — Baroque Neustadt on one side, always with its palace.**  model: opus · parallel-ok: yes (with M2 Step 21) · depends: — [Amendment 3]
Goal: every baroque-residenz seed has its Neustadt on one side of the town with a palace and fan; INV-P7 registered.
Read: §6.10, §6.2, §6.9 (palace row), §7.4, §9b
Files: packages/layers/src/planned/{baroque,area,strategy,tuning}.ts, packages/layers/src/invariants/ (INV-P7), packages/layers/test/baroque.test.ts
Do:
- baroque-residenz s3 (gallery): no palace, no fan, `E` spread around the wall, 75% of planned lot area `yard`. Find why (fan site search, growth seeding from the gate road, Step 19a hole fill or Infill adding land on other sides) and fix per §6.10.
- Register INV-P7; tag fan avenues `role=fan`.
- baroque.test.ts: s0–s5 at least (the seeds that fit; s3 included), asserting palace, fan, sector.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts` passes with 0 violations; report the 20-seed command for the orchestrator.
Out of scope: block dimensions and fill (Step 24); other presets.

**Step 22 — Prefilter sideStreet by bounding box.**  model: sonnet · parallel-ok: yes · depends: — [Amendment 3]
Goal: core `sideStreet()` skips far edges by bbox; identical output, faster derivation for every caller.
Read: §6.6 (last bullet)
Files: packages/core/src/derive/buildings.ts (or the file defining sideStreet), packages/core/test/ (one test)
Do: bbox prefilter (an index built once per model, or a cheap per-call box test); a test that the results equal the unfiltered scan on a generated model.
Done-check: `npm run detlint` rc 0; core tests pass; `hash.ts ring-city s2` and `open-town-1900 s0 s1` hashes unchanged (5026e94f81ae5b69, ca9bb53146442fa3, fe33c4e13b9e7d0a) or, if M2 Step 22+ already landed, unchanged from the HEAD you started at; report times before/after.
Out of scope: Step 19i's strategy.ts stub (keep it).

**Step 23 — Remove holesBySpike.**  model: sonnet · parallel-ok: no · depends: M2 Step 22 [Amendment 3]
Goal: the Step 19h2 hole-ordering workaround is gone now that `toPc` despikes every hole alike (C9).
Read: Section 0 C9
Files: packages/layers/src/planned/strategy.ts, DECISIONS.md
Do: remove `holesBySpike` and its call sites; DECISIONS entry superseding Step 19h2's.
Done-check: detlint rc 0; planned-city s7 (cached town, `scripts/x19h-cache.ts`) 0 violations; `BURGWRIGHT_SWEEP_SEEDS=3` sweeps of planned-city and haussmann-city 0 violations.
Out of scope: anything else in strategy.ts.

**Step 24 — European perimeter blocks, filled.**  model: opus · parallel-ok: no · depends: M2 Step 23, Steps 21, 23 [Amendment 3]
Goal: planned blocks are large near-square perimeter blocks whose lots reach the centre and whose courts are built per era; INV-L3 and INV-P6 hold; the size model matches.
Read: §6.4 (Separation, block shape invariant), §6.5, §6.6, §6.10 (dimensions), §7.4, §8.2, §6.2 step 2, §13
Files: packages/layers/src/planned/{streets,lots,size,tuning,strategy}.ts, packages/core/src/derive/ (perimeter case), packages/layers/src/invariants/ (INV-P6), packages/layers/test/*.ts, DECISIONS.md
Do:
- Measure first with `scripts/cover.ts` (M2 Step 23) and a block-shape probe: haussmann-city s2 planned had 13 lot-less blocks (38.5 ha), yard 32 ha, built cover 12%.
- New separations; lots to the medial line; centre yard; merge/drop lot-less blocks; perimeter derivation per §6.6; INV-P6.
- §8.2 households per lot; re-measure `PLANNED_NET_SHARE` so `E`'s area hits `A_t`; lot count ±10%.
- Sweep tests: block shape, built cover, density band.
Done-check: detlint rc 0; 3-seed sweeps of all six §7.3 presets 0 violations, the new assertions pass; `node scripts/gallery.ts --set m3a --presets ring-city,baroque-residenz --seeds 1 --no-index` + one `rsvg-convert -w 1200` look. Full 20-seed sweeps: orchestrator.
Out of scope: diagonals and patchwork (Step 25); old-town lots (M2).

**Step 25 — Patchwork parcels and diagonals.**  model: opus · parallel-ok: no · depends: Step 24 [Amendment 3]
Goal: non-capital post-1850 extensions are a patchwork of differently oriented small grids joined by seams; non-baroque styles get diagonals and star squares.
Read: §6.4 (Patchwork, Diagonals and star squares), §7.1, §7.3, §7.5, §8.1
Files: packages/layers/src/planned/{field,streets,strategy,tuning}.ts, packages/layers/src/planner/ (city.ts or wherever planCity lives), packages/layers/src/presets.ts, packages/layers/test/*.ts
Do: `patchwork` param + planner rule + preset values (equivalence test); parcels; per-parcel fields and tracing; seams; diagonals; orientation and block-shape assertions in the sweep tests.
Done-check: detlint rc 0; 3-seed sweeps of all six §7.3 presets 0 violations with the orientation assertion on ring-city, grid-port, open-town-1900; one rendered look at ring-city s0. Full 20-seed sweeps and the gallery: orchestrator (CP-M3a3).
Out of scope: block fill (Step 24).

**CP-M3a3 — Third gallery review.** After M2 Steps 21–23 and Steps 21–25: the orchestrator runs the
full sweeps (M2 and M3a), records the M2 baseline, re-renders both galleries, and puts them, the
cover numbers and the §13 numbers to Alexey.

## 7. Downstream Contracts

None — no downstream doc consumes M3a yet (M3b and M4 are `planned`, not drafted).

## 8. Open Questions

None. (Ring-city `E` belt VERIFY and villa lots with no footprint stay for CP-M3a3: Step 24's
villa rules and patchwork change both.)
