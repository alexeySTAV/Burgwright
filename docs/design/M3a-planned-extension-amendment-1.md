---
doc: M3a-planned-extension.md
amendment: 1
date: 2026-11-26
source: CP-M3a gallery review (Alexey, 2026-11-26)
status: folded
---

# M3a amendment 1 — CP-M3a review

## 1. Change set

| # | Change (Alexey's words → change) | Class |
|---|---|---|
| A1 | Q4 "plan that as soon as possible": a profiling card first; a sweep-feasibility target | cross-cutting (changed constant: §13 targets) |
| A2 | Gallery: "the legend gulps too much space"; anchors one shade; streets/lanes/paths one colour; districts vs lots overlap; "names … keep them just as dots" | cross-cutting (data contract: FR-32 debug SVG) |
| A3 | Q2 "adjust presets" to the planner's split | cross-cutting (data contract: §7.3, owned O3) |
| A4 | Open towns: "streets and lanes lead nowhere", serve at most one house | cross-cutting (changed invariant: new INV-P5; §6.5 pruning) |
| A5 | Q5 "group the villas in one place" | cross-cutting (data contract: §6.9 villas) |
| A6 | Q5 recommendations: parks ≥ 2 ha; one church per Neustadt; pruning aims at the target | cross-cutting (changed constants §6.9, §6.10, §6.5) |
| A7 | haussmann-city s2 "a star surrounded by a ring of boulevard"; s5 "a huge hole closer to its north"; ring-city E a thin belt | cross-cutting (changed invariant: shape of `E`, §6.2) |
| A8 | Q3 fold two agent decisions: an unfollowable wall stays; cut-off components get a link | cross-cutting (altered protocol §6.3, §6.4) |
| A9 | Q6 confirmations: planned-link ford/ferry fallback; iron by `era.from`; gate-link fallback | cross-cutting (§6.3, §6.7 text vs code) |
| A10 | Q7 density settled: `PLANNED_NET_SHARE` 0.38 | changed constant (§6.2 still says 0.55) |
| A11 | Q1 M2 `chooseMarket` finer fallback pass | upstream: M2 amendment 11 (owning doc); no M3a Section 0 text restates it |

## 2. Patches (scoped; applied in the fold)

- **Header:** `**Amendments:** none` → `**Amendments:** 1 (2026-11-26, CP-M3a review: performance, map legend, preset splits, served streets, villa quarter, E shape; folded in)`.
- **§4 Visual quality row:** "CP-M3a" → "CP-M3a, CP-M3a2".
- **§6.2 step 2:** `(0.55: streets, courtyards, squares)` → `(0.38, settled at CP-M3a: gross 296–450 people/ha)`.
- **§6.2 step 3, appended:** "`E` must not be a uniform belt: growth is pulled along the approach avenues (the avenue-distance weight is a tuning constant) so that, on ring-style presets, the deepest of 8 sectors around the market reaches ≥ 2× the depth of the shallowest non-water sector [VERIFY at CP-M3a2]. `E` has no hole ≥ 2 ha that is dry, gentle (≤ 10%), not `O`, not a kept lower block or landmark, and enclosed by `E`; such a hole is added to `E`."
- **§6.3 walled town, appended:** "A town wall that the ring, measured on the final `role=ring` edges by INV-P2's own measure, covers < 80% stays standing with its gates (logged WARN)."
- **§6.3 gate junctions, appended:** "Where the inner street is kept (lots front it), the gate is joined to the ring by a short `role=gate-link` street from the gate node to the nearest ring point."
- **§6.4 Graph, appended:** "After planarizing and bridges, every street component cut off from the main graph and not touching the frame gets one straight link (class `street`, `role=planned-link`, ≤ 400 m) to the nearest kept street node that crosses no street, wall or landmark lot; a link over water is a grid demand (§6.7)."
- **§6.5 pruning:** replace the pruning bullet with: "Pruning: if the planned residential count exceeds the target by > 10%, drop whole blocks from `E`'s outer edge (by distance to the ring, ties by block id) until the count is ≤ target + 2%. If it falls short by > 10%, grow `E` and re-run §6.4 (at most 3 re-grows, §9b). **Served streets** (always, after lots and landmarks): every planned street edge of class `street` or `lane` that no non-open lot with a building and no landmark fronts is removed, dead ends first, unless INV-07 needs it (then it stays and is logged); kept lower edges in `E` follow §6.2 step 4. Ring, avenue, percée, gate-link and planned-link edges are exempt."
- **§6.7 material:** "`iron` if `w` ≥ 40 m and the year ≥ 1820" → "`iron` if `w` ≥ 40 m and the planned layer's `era.from` ≥ 1820 (the bridge is built when the extension starts)".
- **§6.7 grid demand last sentence:** "An unserved grid demand gets no fallback; the street ends at the bank." → "An unserved grid demand gets no fallback; the street ends at the bank — except a `planned-link` edge, which falls back to a ford (w ≤ 30 m) or a ferry."
- **§6.9 storeys bullet, second sentence** → "**Villa quarter** (year ≥ 1860, not baroque): one contiguous group of whole blocks at the outer part of `E` (d/D > 0.5), chosen as the group with the highest mean wealth, preferring blocks next to a park or water; every residential lot in it is `form=villa`, there are no villas elsewhere, and its lots are 5–10% of planned residential lots [VERIFY]. Its district `use` is `villas`."
- **§6.9 park row:** "whole block(s) near the ring" → "whole block(s) near the ring, merged with adjacent blocks to reach ≥ 2 ha; a park under 2 ha is not placed (logged)".
- **§6.9 church row:** count "1 per 15 000 planned P" → "1 per 15 000 planned P, ≥ 1 per planned layer".
- **§6.10 landmarks:** "`church` per the table" → "`church` per the table (≥ 1 per Neustadt)".
- **§7.3 table:** populations become the planner's split (and the preset `era` equals the planner's): ring-city town 35 000 / planned 65 000; haussmann-city 50 000 / 200 000; grid-port 36 000 / 84 000; open-town-1900 6 250 / 18 750 (planned era from 1840); baroque-residenz 22 400 / 5 600. Closing line → "The fixed presets are equivalent to `planCity` with the stated values, populations and eras included; a test asserts that."
- **§7.4:** add row `INV-P5 | Every non-demolished planned street edge of class street or lane, other than role gate-link or planned-link, has a non-open lot with a building or a landmark lot whose boundary lies within widthM/2 + FRONTAGE_TOLERANCE_M of its path, or is needed for INV-07 (removing it would disconnect a component that has one).`
- **FR-30:** "INV-P1…P4" → "INV-P1…P5".
- **FR-32** → "The debug SVG draws boulevards, avenues, parks, squares and demolished walls (dashed, grey). Layout: the map is cropped to the built extent (all lots, streets and walls) plus 5% margin, never the whole frame; the legend sits outside the map area (a side or bottom panel) and never covers it. Colours: each street class (boulevard, avenue, highway, street, lane, path) has its own colour or stroke; each landmark type has its own colour, drawn as a dot (no text labels on the map); district outlines are drawn as outlines only, in a hue family distinct from lot fills. `npm run gallery -w @burgwright/layers -- --set m3a` renders the §7.3 presets × 6 seeds into `spikes/M3a/gallery/`."
- **§8.1 tags:** `role=ring|percee` → `role=ring|percee|gate-link|planned-link`.
- **§13 Performance, appended:** "- One 20-seed sweep of all §7.3 presets at concurrency 3 finishes ≤ 2 h (CP-M3a: 48 h of wall time on this card) [OVERRIDE IF NEEDED]."
- **§10:** add Steps 14–20 and CP-M3a2 (§6 below) after Step 13c.

## 3. Impact table

| Consumer | Change | Resolution |
|---|---|---|
| §6.2 step 2 (`PLANNED_NET_SHARE` 0.55) | A10 | UPDATE: 0.38 (code already 0.38) |
| §6.2 step 3 (growth score) | A7 | UPDATE: avenue pull + hole fill; Step 19 |
| §6.2 step 4 (lower street demolition) | A4 | UNAFFECTED: lower edges keep their rule; served-street rule covers planned edges |
| §6.3 walled town / gate junctions | A8, A9 | UPDATE (code already does it: 13c, Step 4) |
| §6.4 Graph | A8 | UPDATE (code: 603cac6) |
| §6.5 pruning | A4, A6 | UPDATE; Step 17 |
| §6.7 material, grid demand | A9 | UPDATE (code already does it) |
| §6.9 villas, park, church | A5, A6 | UPDATE; Step 18 |
| §6.10 church | A6 | UPDATE; Step 18 |
| §7.3 presets | A3 | UPDATE; Step 16 |
| §7.4 invariants | A4 | UPDATE: INV-P5; Step 17 |
| §8.2 villas "≤ 15% of lots" | A5 | UNAFFECTED: 5–10% is inside ≤ 15% |
| §8.2 residential lots (density 250–500) | A10 | UNAFFECTED: 296–450 inside the band |
| FR-30, FR-32 | A4, A2 | UPDATE; Steps 15, 17 |
| §13 performance | A1 | UPDATE (sweep target); Step 14 |
| §13 concrete "±10% of target" | A6 | UNAFFECTED: ≤ target + 2% is inside |
| §5 "M3a changes no M1 or M2 contract" | A11 | UNAFFECTED: the M2 change is M2's own amendment 11, applied under M2's doc |
| Steps 1–13c (done) | all | UNAFFECTED as cards; behaviour changes go to new cards 14–20 (DELTA by new card, not by reopening) |
| M2 presets (hash stability, §13) | A11 | UPDATE in M2: first pass unchanged ⇒ every M2 output that found a market is identical; Step 20 asserts it |

## 4. Contradiction check

- §6.1 ("year" = `era.to` for year-gated rules) vs §6.7 iron by `era.from`: resolved by stating §6.7 as an explicit exception (the bridge dates from the extension's start). No other rule uses `era.from`.
- §6.5 served streets vs INV-07: served-street removal yields to INV-07 (stated), INV-P5 exempts edges needed for INV-07. Consistent.
- §6.5 served streets vs §6.9 squares/parks: a park- or square-fronting street is served (landmark lot counts). Consistent.
- Villa quarter vs §6.9 wealth (villa needs wealth ≥ 0.7): the wealth condition is replaced by the quarter rule; the quarter is chosen by highest mean wealth. Consistent with §8.2 ≤ 15%.
- §7.3 new populations vs §13 performance: haussmann-city planned grows 180 000 → 200 000 (slower); Step 16 runs after Step 14, and Step 14's targets are measured on the new presets by the orchestrator at CP-M3a2.
- INV-P2 vs wall-kept rule: a kept wall is not demolished, so INV-P2 doesn't apply to it. Consistent.

## 5. Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| sector depth ratio ≥ 2 | `E` reads as wedges along avenues, not a belt | gallery at CP-M3a2 [VERIFY] |
| enclosed hole ≥ 2 ha | no buildable void inside the extension | haussmann-city s5 |
| prune to ≤ target + 2% | pruning ends near the target, not at the band edge | sweep lot counts |
| villa quarter 5–10% | villas are a minority quarter | gallery [VERIFY] |
| park ≥ 2 ha | 19th-c. city parks were 2–8 ha+ | sweep |
| sweep ≤ 2 h | a full regression run fits in an evening | orchestrator sweep |

## 6. Re-issue list

NEW cards, in dispatch order (written in full in §10 of the doc): **Step 14** (performance, first; opus), **Step 15** (map rendering; parallel-ok with 14), **Step 16** (presets), **Step 17** (served streets, INV-P5, pruning), **Step 18** (villa quarter, parks, churches), **Step 19** (shape of `E`: haussmann s2/s5, ring-city belt; opus), **Step 20** = M2 amendment 11's card (in the M2 doc), then **CP-M3a2**.
No CHANGED or DELTA card: Steps 1–13c stay as written; the code already matches A8–A10.

## 7. Downstream contracts

- M3b (planned, not drafted): consumes O3 (presets) and O4 (invariants). No Section 0 exists yet; M3b's draft restates §7.3/§7.4 as amended.
- M2 amendment 11 changes M2 §6.5.1 step 2; no M3a Section 0 text restates the market rule (C5 lists presets and invariants only). Nothing to update.

## 8. Open questions

None blocking. Values marked [VERIFY] are shown at CP-M3a2.
