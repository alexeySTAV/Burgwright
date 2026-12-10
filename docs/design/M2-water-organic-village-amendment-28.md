---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-11"
caller-mode: "human"
change-count: 4
cross-cutting-count: 4
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
reissue-count: 4
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 Amendment 28 — Square corners come from the streets, not the buildings

Alexey 2026-12-11: the corner-building misses (corner share ~0.80 against §13's 90%) and 31b2c's
15° corner taper are a street-and-land problem. Streets followed buildings; oblique corners, where
they occur, did not shape the buildings (rare exceptions such as St Petersburg's Five Corners).
Interview answers: cuts 75–105°; oblique corner building square to the owner frontage; L only
within 90 ± 10°; corner measured along the owner frontage. Added after review (Alexey): INV-T2's 20 m
is a design guard (Amendment 19, no source), the esplanade's 15–30 m is research (RF R14, inferred
from Lincoln, medium confidence); INV-T2 is measured from the esplanade's outer edge and the width
is drawn per castle.

## 1. Change Set

[B1] symptom: corner share 0.72–0.92 per seed (31b2c d67842d, 31b2e dadc753); buildings 3–11 m off
     the corner; derive grew 15° quad ranges to chase oblique corners.
     → wrong decision: cuts may meet streets at any angle ≥ 60° (only penalised), so oblique block
       corners are common; §6.6 Corner house assumes a square corner and the §13 point test then
       rewards bending the building.
     → [C1], [C2], [C3]

[C1] CROSS-CUTTING / changed invariant — §6.5.1 step 6: a cut's ends meet the street they land on
     at 75–105° (hard), not "near 90°, penalised under 60°".
[C2] CROSS-CUTTING / changed data contract — §6.6 Corner house and Shapes: corner buildings are
     rectangles square to the owner frontage; the L only at corners within 90 ± 10°; oblique
     leftovers are yard inside the plot; no corner-fitting quadrilaterals.
[C3] CROSS-CUTTING / changed data contract — §13 Households corner measure: along the owner
     frontage, after the acute-tip setback.
[C4] CROSS-CUTTING / changed invariant — §7.4 INV-T2 measures from the outer edge of the castle's
     esplanade; §6.5.1 castle Size draws the esplanade width per castle in 15–30 m.

## 2. Patches

#### [C1] Square cuts

**§6.5.1 step 6 — Choosing a cut**
Replace:
> - angles near 90°: a junction under 60° is heavily penalised;

With:
> - square ends [Amendment 28]: at each end the cut meets the street it lands on at
>   `CUT_ANGLE_MIN_DEG`–(180 − `CUT_ANGLE_MIN_DEG`) (75–105°), measured on the cut's straight end
>   segment (the bend profile keeps ends straight). A candidate outside the band is rejected, not
>   penalised; within the band, closeness to 90° still scores. If none of the best four passes, the
>   next candidates are tried; a cell with no passing candidate stays unsplit, except the
>   oversize last resort (a cell over 1.4 × its max area), which takes the candidate closest to 90°
>   and counts it in the progress report. Streets followed the plots: the lane leaves the frontage
>   square, so block corners on cuts are near-square. Mains, approach routes, the plaza edge and
>   quays keep their own angles (§6.6 Corner house handles their oblique corners);

**§6.5.1 step 6 — Through cuts**
Replace:
> - **Through cuts.** `THROUGH_CUT_SHARE` (0.08) of cuts continue across the street they land on,

With:
> - **Through cuts.** `THROUGH_CUT_SHARE` (0.08) of cuts continue across the street they land on
>   (the continuation meets the square-ends band too [Amendment 28]),

Rationale: oblique block corners on lesser streets come from cuts; making cut ends square removes
most of them at the source.

#### [C2] Corner buildings stay square

**§6.6 — Corner house**
Replace:
> - **Corner house.** A corner plot places an L first: the main range on its frontage and a return
>   range of the same depth on its `corner` frontage, meeting at the corner. On the second frontage
>   beyond the return range, a part longer than 12 m gets a side-street house (`row-house`). An
>   empty building corner on a rank 1–3 corner plot is a defect (§13 Households).

With:
> - **Corner house** [Amendment 28]. The main range is a rectangle square to the corner plot's
>   owner frontage (its `frontage`, the higher-rank edge), starting at the corner end of that
>   frontage; at an acute corner it starts where the shortest square fit clears the side street
>   (the acute-tip setback). Where the two frontages meet within `CORNER_SQUARE_TOL_DEG` (10°) of
>   90°, a return range of the same depth on the `corner` frontage completes an L of rectangles. At
>   a more oblique corner there is no L: the side-street frontage beyond the main range's side gets
>   its own house square to the side street (`row-house`, if that part is longer than 12 m) and
>   the wedge between the two stays yard inside the plot. On a square corner, a second-frontage
>   part longer than 12 m beyond the return range gets a side-street house as before. Corner plot
>   outlines may stay oblique (the step 8 bisector); buildings do not follow them. An empty
>   building corner on a rank 1–3 corner plot is a defect (§13 Households).

**§6.6 — Shapes**
Replace:
> taper by ≤ 10°. No other non-rectangular footprints.

With:
> taper by ≤ 10°. This applies to curved frontages only: corner buildings never taper or skew to
> fit a corner (Corner house) [Amendment 28]. No other non-rectangular footprints.

Rationale: buildings keep their own geometry; the plot absorbs the oblique leftover.

#### [C3] Corner measure along the owner frontage

**§13 — Households**
Replace:
> - ≥ 90% of rank 1–3 corner plots have a building within 1 m of their corner point;

With:
> - ≥ 90% of rank 1–3 corner plots have a building whose front reaches the corner end of the
>   owner frontage within 1 m, measured along that frontage from the acute-tip setback point
>   (§6.6 Corner house) [Amendment 28];

Rationale: with square buildings, an acute corner's tip is yard by design; the point test would
punish the intended shape.

#### [C4] Esplanade inside INV-T2

**§7.4 — INV-T2**
Replace:
> | INV-T2 | Castle reached by the town [Amendment 19]: along at least half of a `castle` footprint's perimeter that is not on water or the town wall, a core lot or a street carriageway lies within 20 m. |

With:
> | INV-T2 | Castle reached by the town [Amendment 19; Amendment 28]: along at least half of the perimeter of a `castle` footprint together with its `esplanade=1` lots that is not on water or the town wall, a core lot or a street carriageway lies within 20 m. The 20 m is a design guard against unexplained voids (no source); the esplanade is a labelled open space and counts as part of the castle. |

**§6.5.1 castle — Size**
Replace:
> bailey 2.4 ha, 5.6 ha with ditches). On the town side an open esplanade 15–30 m wide (`yard`

With:
> bailey 2.4 ha, 5.6 ha with ditches). On the town side an open esplanade 15–30 m wide, drawn
> per castle from stream `[seed, layer, "esplanade", castleId]` (`ESPLANADE_MIN_M`–`ESPLANADE_MAX_M`;
> RF R14, inferred from Lincoln, medium confidence) [Amendment 28] (`yard`

Rationale: keeps INV-T2's purpose (the town starts where the castle's open ground ends) without
capping a research-sourced width at a design guard's number.

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 6 Choosing a cut, angle term | UPDATE | patch [C1] |
| §6.5.1 step 6 Through cuts | UPDATE | patch [C1] |
| §6.5.1 step 6 Bends | UNAFFECTED | bend profile already keeps ends straight; the band is measured on the end segment |
| §6.5.1 step 6 Strip floor, Thickness, frontage-for-every-piece | UNAFFECTED | independent rejections; all apply together |
| §6.5.1 step 6 oversize last resort (30k3, Step 30k3 card) | UPDATE | covered in patch [C1] text (closest-to-90° candidate, counted) |
| §6.5.1 step 3 mains, step 7 plaza, quays | UNAFFECTED | keep their own angles by design (Alexey: corner house handles them) |
| §6.5.1 step 8 Corners (bisector), V and triangular blocks | UNAFFECTED | plot outlines unchanged; fewer oblique corners reach them |
| §13 Street net (junctions under 60° ≤ 10%) | UNAFFECTED | stays true and gets easier; mains junctions still counted |
| FR-21 lot count, §6.5.1 step 6 block size constants | UNAFFECTED (verify) | fewer passing cuts may leave bigger cells; implementer reports FR-21 and block sizes |
| §10 test list line 2679 "angle penalty" (Step 28 card) | UNAFFECTED | historical card, implemented; new card 33a carries the test |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.6 Corner house | UPDATE | patch [C2] |
| §6.6 Shapes (taper ≤ 10°) | UPDATE | patch [C2]: curved frontages only |
| §6.6 Shape rule (angles ≥ 60°, rectangularity) | UNAFFECTED | rectangles satisfy it trivially |
| §6.6 Built depth, Rear wing, Back court on corner plots | UNAFFECTED | measured from the owner frontage as before |
| §6.5.5 corner weighting (inns ×2) and `corner=` tag | UNAFFECTED | tag and owner rule unchanged |
| Implemented code: 31b2c quad corner ranges, corner-hugging fallbacks (households.ts) | UPDATE | DELTA card 33b removes the corner quad ranges; keeps rectangle searches square to the owner frontage |
| 31b2e `despikeLots` | UNAFFECTED | plot cleanup, independent of building shape |
| M3a §0 restatement "L corner houses" | UPDATE | Downstream contracts |

#### [C3] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §13 Households corner line | UPDATE | patch [C3] |
| households.test corner measure | UPDATE | card 33b |
| Step 31e (§13 numbers hard) | UPDATE | CHANGED: its corner number uses the Amendment 28 definition |
| Cards 31b2c, 31b2e done-checks (≥ 90% corner) | UNAFFECTED | implemented, partial; superseded by 33b's check |

#### [C4] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.4 INV-T2 row | UPDATE | patch [C4] |
| §6.5.1 castle Size (esplanade) | UPDATE | patch [C4] |
| FR-34 / §6.5.1 line "The town reaches it (INV-T2)" | UNAFFECTED | still true, measured from the esplanade edge |
| INV-T1 note "a 30 m band leaves an empty disk ≤ 15 m" | UNAFFECTED | already assumes up to 30 m |
| code: tuning.ts `ESPLANADE_M` 15, reserves.ts ring lane at ESPLANADE_M + half a lane | UPDATE | card 33c |
| M3a §0 restatement of INV-T2 (line ~389) | UPDATE | Downstream contracts |

## 4. Contradiction Check

Paired: §6.6 Corner house (square building, tip is yard) ↔ §13 corner point test (building within
1 m of the corner point)
  Verdict: CONFLICT — at an acute corner the intended building never reaches the point.
  Resolution: [C3] measures along the owner frontage from the setback point.

Paired: §6.5.1 step 6 square-ends rejection ↔ oversize-cell last resort and Strip floor rejection
  Verdict: OK — the last resort picks the closest-to-90° candidate; strip floor and square ends are
  both rejections; a cell with no candidate passing both stays unsplit unless oversize.

Paired: §6.5.1 esplanade 15–30 m ↔ §7.4 INV-T2 within 20 m (found by Step 32c)
  Verdict: CONFLICT — a lane beyond 20 m of the castle fails INV-T2 once the esplanade exceeds ~17 m.
  Resolution: [C4] INV-T2 measures from the esplanade edge.

Paired: §6.6 Shapes curved-frontage taper ↔ Corner house no-taper
  Verdict: OK — scoped: taper for curved frontages, never to fit a corner.

## 5. Invariant Ledger

| Value | Invariant | Supplied number | Verify? |
|---|---|---|---|
| `CUT_ANGLE_MIN_DEG` | cut ends square enough that corner buildings on cut streets need no setback in ≥ 90% of corners, while cells still split to FR-21 | 75 (Alexey) | report FR-21, unsplit cells, corner share |
| `CORNER_SQUARE_TOL_DEG` | an L of rectangles fits without a visible wedge (wedge ≤ ~1 m over a 10 m return) | 10 (Alexey) | gallery |
| `ESPLANADE_MIN_M`/`ESPLANADE_MAX_M` | open ground wide enough to read as an esplanade/ditch, narrow enough that INV-T1 holds (empty disk ≤ 15 m < `HOLE_MAX_R_M`) | 15 / 30 (RF R14) | report widths drawn |
| corner measure tolerance | front reaches the corner end within plot-quantisation noise | 1 m (unchanged) | — |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 33a — Square cut ends | NEW | — | [C1] |
| Step 33b — Square corner houses and the new corner measure (delta of 31b2c) | DELTA | yes (31b2c, d67842d) | [C2], [C3] |
| Step 33c — Esplanade width per castle; INV-T2 from its edge | NEW | — (changes 32c's ESPLANADE_M) | [C4] |
| Step 31e — §13 Households numbers become hard asserts | CHANGED | no | [C3] |

**Step 33a — Square cut ends.**  model: sonnet · parallel-ok: no · depends: Step 32b8 · Amendment 28
Goal: every split cut meets the street it lands on at 75–105° at both ends; FR-21 holds.
Read: §6.5.1 step 6 (Choosing a cut, Through cuts, Bends, Strip floor); §13 (Street net)
Files: packages/layers/src/tuning.ts (`CUT_ANGLE_MIN_DEG`), src/shared/landfirst/split.ts, test/landfirst.test.ts (cut-angle assert), test/culture.test.ts (pins)
Do:
- Reject candidates whose end segment meets the landed street outside the band (through-cut continuations too); keep closeness-to-90° scoring; oversize last resort takes the closest-to-90° candidate and counts it.
- landfirst.test: every `cut` edge end at a T-junction with a non-cut street is within 75–105° (report the count of last-resort exceptions, asserting it is ≤ 2% of cuts); probe with `gen()` from test/sweep.ts.
- Report per preset (3 seeds): cut-angle histogram before/after, unsplit cells, FR-21, block-size median, generate time.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test town green; town s1, port-town s1 pass `gen()`; FR-21 within ±10% on town, walled-town, port-town s0–s2; culture re-pin (five town presets).
Out of scope: mains/plaza/quay angles; corner buildings (33b).

**Step 33b — Square corner houses and the new corner measure (delta of 31b2c).**  model: sonnet · parallel-ok: no · depends: Step 33a · Amendment 28
Goal: corner buildings are rectangles square to the owner frontage (L only within 90 ± 10°); the §13 corner number, measured along the owner frontage, is ≥ 90% on town and walled-town.
Read: §6.6 (Corner house, Shapes, Shape rule); §13 (Households corner line)
Files: packages/core/src/derive/households.ts, packages/core/src/derive/buildings.ts (corner house only), packages/layers/test/households.test.ts (corner measure), test/culture.test.ts (pins only if the model hash moves)
Do:
- Remove 31b2c's corner quadrilateral ranges (≤ 15° taper); keep its rectangle searches only when square to the owner frontage; place the main range from the corner end (or the acute-tip setback); L only within `CORNER_SQUARE_TOL_DEG`; oblique: separate side-street house square to the side street, wedge stays yard.
- households.test: corner measure per §13 [Amendment 28]; report per seed.
Done-check: typecheck rc 0; detlint rc 0; core derive tests green; corner number ≥ 0.90 on town and walled-town s0–s2 (the 31b2c probe `scripts/_31b2c.ts` or households.test); town s1, port-town s1 pass `gen()`.
Out of scope: plot outlines; cut angles (33a).

**Step 33c — Esplanade width per castle; INV-T2 from its edge.**  model: sonnet · parallel-ok: no · depends: Step 33b · Amendment 28
Goal: each castle's esplanade is 15–30 m wide (drawn per castle); INV-T2 counts the esplanade as part of the castle; INV-T1 and INV-T2 hold.
Read: FR-34; §6.5.1 castle (Size); §7.4 (INV-T1, INV-T2); §13 (Holes)
Files: packages/layers/src/tuning.ts (`ESPLANADE_MIN_M`, `ESPLANADE_MAX_M` replace `ESPLANADE_M`), src/shared/landfirst/reserves.ts (ring lane at the drawn width), the INV-T2 check (where it is registered), test/castle.test.ts (width range, exercised widths > 20 m), test/culture.test.ts (pins)
Do:
- Draw the width from `[seed, layer, "esplanade", castleId]`; place the ring lane beyond it; INV-T2 measures from the castle ∪ esplanade outline.
- castle.test: every esplanade 15–30 m wide (measured as its mean width); at least one seed with a width > 20 m passes INV-T2.
Done-check: typecheck rc 0; detlint rc 0; castle.test walled-town cases 3 seeds green (handed back if over 115 s); cityparams fx24 and walled-town s0 pass `gen()` (test/sweep.ts); town s1, port-town s1 pass `gen()`; culture re-pin.
Out of scope: castle size and siting (32c).

**Step 31e — §13 Households numbers become hard asserts.**  CHANGED: add to Do: "the corner number uses the Amendment 28 measure (along the owner frontage)"; depends on Step 33b as well. Everything else unchanged.

## 7. Downstream Contracts

**M3a-planned-extension.md — Section 0 restatement of M2 household buildings (line ~438)**
Replace:
> tail or an era-scaled back court [M2 Amendment 25], L corner houses); lots

With:
> tail or an era-scaled back court [M2 Amendment 25], corner houses square to the owner frontage,
> an L only at corners within 90 ± 10° [M2 Amendment 28]); lots

Affects M3a cards: none (M3a planned lots use their own cases).

**M3a-planned-extension.md — Section 0 restatement of M2 INV-T2 (line ~389)**
Replace:
> - INV-T2 [M2 Amendment 19]: along at least half of a `castle` footprint's perimeter that is not on water or the town wall, a core lot or a street carriageway lies within 20 m.

With:
> - INV-T2 [M2 Amendment 19; M2 Amendment 28]: along at least half of the perimeter of a `castle` footprint together with its `esplanade=1` lots that is not on water or the town wall, a core lot or a street carriageway lies within 20 m.

## 8. Open Questions

None.
