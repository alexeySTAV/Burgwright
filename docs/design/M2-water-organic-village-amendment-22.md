---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-12-08"
caller-mode: "human"
change-count: 7
cross-cutting-count: 6
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
reissue-count: 6
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M2 Amendment 22: gallery cp4c verdict: no vanishing blocks, sound building shapes, purposeful tracks, legend contrast

Source: Alexey's review of gallery `spikes/M2/gallery-cp4c` (M2 at 45b4f85), 2026-12-08, plus his
answers to the checkpoint questions the same day ("1. Agreed. 2. If and only if the paths lead to
something, like fields … Highway-path-street makes no sense, must be turned in highway-street.
3. Agreed.").

## 1. Change Set

| ID | Change | Kind |
|---|---|---|
| C1 | Block conservation: a block planned for building (step 6) must end with lots of its planned use; it may not be lost and back-filled as yard/orchard or left in district `none`. Seen on town s1 and city s0/s10 and fx9 (28n2 evidence). | cross-cutting: changed invariant |
| C2 | Building footprints get shape rules: no triangles, kites or triangular yard cut-outs. A lot that cannot hold a sound footprint is merged into a neighbour; if none can take it, it becomes a garden. | cross-cutting: changed data contract (§6.6 properties) + altered lifecycle (lot merge before derivation) |
| C3 | Tracks exist only if they lead to a destination people walk to (a village or farm lot; fields when a fields layer exists). An approach route or the frame is no longer a valid end. Revokes DECISION 2026-12-08 TRACK_FRAME_MAX_M. | cross-cutting: changed invariant |
| C4 | Street class along a route never dips: a `path`/`lane` piece between two higher-class pieces of one approach route is not allowed (highway → path → street becomes highway → street). | cross-cutting: changed invariant |
| C5 | The hamlet `cross` / village `well` landmark stands clear of building footprints. | cross-cutting: changed invariant (placement) |
| C6 | Gallery legend: lot-use fills, yard/garden and the bare block background must be clearly distinguishable; bare block land is drawn in a loud debug colour. | cross-cutting: changed data contract (FR-82) |
| C7 | Ratifies the orchestrator's provisional rulings from 28d/28e/28f5b/28g/28n: calibration passes, lot count meaning, LF_COUNT_BIAS, spines, along-bank mains, unwalled outline, courtyard plots, pooled street-net median, the 28n revert. | additive (ratification; one text patch, §6.5.1 step 9) |

## 2. Patches

### [C1-a] §6.5.1, end of step 9 (new bullet after "Served pass")
New text:
```
   - **Block conservation** [Amendment 22]. Every block cell that leaves step 6 (after reserves,
     step 7) ends in the model as lots of its planned use. No later stage (partition, quantize,
     green-hole capping, repair, assembly) may drop it, and none may back-fill its land as `yard`
     or `orchard` lots or leave it in district `none`. The garden rules (FR-32 interior remainders,
     FR-33 intra-mural land, Amendment 18 informal gardens) apply only to land that was never a
     planned block. Measured per layer: the area of step-6 blocks ≥ 200 m² that ends without
     non-yard lots is 0, and no lot inside the town outline has district `none`.
```

### [C1-b] §7.4, new row after INV-T2
```
| INV-T3 | Districted land [Amendment 22]: every non-demolished lot inside the town outline (§8.1) belongs to a district. Town layers only. |
```
(INV-T3 is the model-level part of C1; the step-6 conservation check needs generator internals and is a test assertion, landfirst.test.)

### [C2-a] §6.6, **Properties** bullet. Old:
```
- **Properties:** every footprint lies inside the lot (touching the boundary is allowed), footprints
  do not overlap, each has area ≥ 12 m², and the output is quantized.
```
New:
```
- **Properties:** every footprint lies inside the lot (touching the boundary is allowed), footprints
  do not overlap, each has area ≥ 12 m², and the output is quantized.
- **Shape** [Amendment 22]: every footprint is a sound building outline:
  - no interior angle under `BUILDING_MIN_ANGLE_DEG` (60 [VERIFY]) and none above 300°;
  - at least 4 vertices (no triangles);
  - rectangularity (area ÷ area of its minimum bounding rectangle) ≥ `BUILDING_MIN_RECT`
    (0.75 [VERIFY]); an L, U or courtyard range counts its own ranges, each of which meets it;
  - a court or yard left inside a building group is a quadrilateral meeting the same angle rule,
    never a triangular cut-out.
  A rectangle that clipping to the lot would turn into a sliver, triangle or kite is shrunk along
  the frontage frame until it fits whole, or dropped. Invariant the constants serve: no footprint
  reads as a triangle or kite at gallery scale; tune the constants, not the rule.
- **Unbuildable lots** [Amendment 22]: core exports `canHostBuilding(lot)`: true when a footprint
  meeting the Shape rule and ≥ 12 m² fits the lot. Before buildings are derived, each layer that
  plots lots (organic, village, planned) merges a residential/commercial lot that fails it into the
  neighbouring lot of the same block with which it shares the longest boundary, if the union is a
  simple polygon that passes; the union keeps that neighbour's id, use and frontage. If no neighbour
  can take it, the lot becomes a `yard` lot tagged `garden=1`. Merges count toward FR-21's lot count
  like any other lot; calibration (§6.5.1 step 9) sees the merged count.
```

### [C3-a] §6.5.1 step 4, **Tracks**. Old:
```
   - **Tracks.** A field main continues outside the outline as a track (class `path`) of 100–200 m.
     A track must end on an approach route, on the frame, or at a village or farm lot. Otherwise it
     is cut back to the outline, so no path leads into nowhere.
```
New:
```
   - **Tracks** [Amendment 22]. A path exists because people walk it to somewhere. A field main
     continues outside the outline as a track (class `path`) of 100–200 m only if it ends at a
     destination: a village or farm lot (fields, when a fields layer exists, §11). An approach
     route or the frame is not a destination. Otherwise the track is cut back to the outline, so no
     path leads into nowhere and none runs to the frame.
```
Also replace "tracks per step 4 (end on a route, the frame or a farm lot, else cut back)" in Step 28c's
Do list, and "Every track outside the outline ends on an approach route, the frame or a farm lot" in
Step 28g, with "tracks per step 4 (end at a village or farm lot, else cut back)" (history; not re-issued).

### [C3-b] §13, **Street net**. Old fragment:
```
no path or track outside the town outline ends on nothing (it ends on an approach route, the frame or a farm lot).
```
New:
```
no path or track outside the town outline ends on nothing (it ends at a village or farm lot) [Amendment 22].
```

### [C4-a] §6.3, last bullet. Old:
```
- Approach edges are class `highway` outside the built area and `street` inside it.
```
New:
```
- Approach edges are class `highway` outside the built area and `street` inside it.
- **No class dip** [Amendment 22]: walking an approach route from its frame entry to the plaza, the
  class sequence is `highway` then `street` (or the given road's classes, §6.3); no `path` or `lane`
  piece sits between two higher-class pieces of the same route. A crossing edge on a route takes the
  route's class at that point. A lower-class piece found there is promoted, not rerouted.
```

### [C5-a] §6.5.3, **hamlet** bullet. Old:
```
- **hamlet.** 2–5 farmstead lots at a crossroads or along a road. No church.
```
New:
```
- **hamlet.** 2–5 farmstead lots at a crossroads or along a road. No church. A wayside `cross`
  stands at the crossroads [Amendment 22].
- **Cross / well placement** [Amendment 22]: the hamlet `cross` and the village `well` (`lot: null`)
  stand on dry land on a street carriageway verge, the green, or an `open` lot, at least 2 m from any
  building footprint and outside every non-open lot. Search outward from the focus up to 30 m; if no
  point qualifies, the landmark is omitted (logged at DEBUG).
```

### [C6-a] FR-82, after "[Amendment 7] `yard` lots are drawn as gardens (a green fill distinct from `open`/park), so remaining unbuilt land reads as intentional."
Insert:
```
  [Amendment 22] Legend contrast: any two lot-use fills used on a map, and each fill versus the
  block background, differ by CIEDE2000 ΔE ≥ 15 (the gallery script asserts it on its palette).
  The bare block background (block land no lot covers) is drawn in a loud debug colour (magenta,
  hatched) so any uncovered block land is obvious. `garden`/`orchard` yards stay green and differ
  from `open` by the same ΔE.
```

### [C7-a] §6.5.1 step 9, **Calibration**. Old:
```
     3–8 once, then rescale A_core by target ÷ count. At most 2 passes; the result must be within
     ±5% of N, inside FR-21's ±10% band.
```
New:
```
     3–8 once, then rescale A_core by target ÷ count, bracketing and bisecting for up to
     `CALIB_PASSES` (6) passes; the result must be within ±5% of N, inside FR-21's ±10% band.
     The lot count is counted in FR-21 base-plot equivalents, and A_core starts scaled by
     `LF_COUNT_BIAS` (1.05). Suburb ribbons flex only within their normal range. [Amendment 22,
     ratifies 28d/28e]
```

### [C7-b] Ratification ledger (no further doc text; the DECISIONS entries stand as approved)
- Spines are added after the split and routed along existing streets, never cutting lots (28d/28e).
- Along-bank mains are fixed in mains.ts (28e).
- Unwalled town outline = 60 m closing of the core lots, not the footprint (28e).
- Courtyard side wings inset 0.2 m (rounding fix; constants unchanged) and courtyard plots: the top
  6 rich lots merged into rectangles ≥ 24 m wide (`COURTYARD_PLOTS`, 28f5b).
- streetnet.test pools the under-60° median over presets (28g).
- The 28n castle ring lane revert (45b4f85); the lane comes back only where needed (card 28p).
- Revoked, not ratified: TRACK_FRAME_MAX_M (C3).

## 3. Impact Table

| # | Consumer | Change | Resolution |
|---|---|---|---|
| 1 | §6.5.1 steps 6–8 (split, reserves, plots) | C1 | UNAFFECTED as text: they already intend every cell plotted; C1-a makes it checkable. |
| 2 | FR-32 interior remainder yards; FR-33 intra-mural orchards; Amendment 18 informal gardens | C1 | UNAFFECTED: C1-a limits them to land that never was a planned block. FR-33's "a face with no lot" now means a face that step 6 never planned as a block. |
| 3 | Repair ladder cut → merge → drop (28k, repair.ts) | C1 | UPDATE (card 28o): a "drop" may remove a lot only if its block's land stays covered by its neighbours' lots of the same use (it is the no-delete rule, Amendment 19). |
| 4 | INV-T1 (no holes) | C1 | UNAFFECTED: back-filled yards satisfied it, which is why C1 adds a check that sees them. |
| 5 | §7.4 table / registerLayers | C1 | UPDATE: INV-T3 added (C1-b), registered with INV-T1/T2. |
| 6 | §6.6 Properties | C2 | UPDATE (C2-a). |
| 7 | §6.6 courtyard house (court ≥ 25% of enclosed area), farmstead L/U/courtyard | C2 | UNAFFECTED as rules; each range must meet Shape; courts are quadrilaterals. |
| 8 | §6.6 built cover 45–60 / 25–40% (Amendment 21) | C2 | UNAFFECTED as range; dropping slivers lowers cover slightly. Card 28q re-measures; if core falls under 45%, tune constants (rect sizes), not the range. |
| 9 | FR-21 lot count ±10%, §6.5.1 calibration | C2 | UPDATE: merges are counted (C2-a last sentence); calibration runs after merges. |
| 10 | M3a planned layers (derive-planned.test, M3a lots) | C2 | UNAFFECTED as contract (`deriveBuildings` signature unchanged); planned lots are rectangular and should pass. Card 28q runs derive-planned.test and one M3a sweep file to confirm. No M3a Section 0 change. |
| 11 | §6.5.1 step 4 Tracks; Step 28b DECISION; 2026-12-08 TRACK_FRAME_MAX_M decision | C3 | UPDATE (C3-a); TRACK_FRAME_MAX_M revoked. |
| 12 | §13 Street net; streetnet.test "exercised tracks" | C3 | UPDATE (C3-b). The test may no longer find tracks in towns without farms; it asserts it exercised the cut-back path instead and asserts tracks on a preset that has farm lots near the outline, or reports "no track case" as a skipped kind with reason. |
| 13 | §6.5.3 scattered villages (`path` tracks between farmsteads) | C3 | UNAFFECTED: they end at farm lots. |
| 14 | §6.3 approach classes | C4 | UPDATE (C4-a). |
| 15 | §6.4 crossings on a route | C4 | UPDATE: crossing edge takes the route's class (C4-a). |
| 16 | served pruning (approach routes are exempt) | C4 | UNAFFECTED. |
| 17 | §6.5.3 hamlet / village well (village.ts) | C5 | UPDATE (C5-a). |
| 18 | village.test (landmark exercised) | C5 | UPDATE: assert cross/well ≥ 2 m from footprints. |
| 19 | FR-82 legend | C6 | UPDATE (C6-a). |
| 20 | culture.test hash pins | C1–C5 | UPDATE: re-pinned by each card that moves output. |

## 4. Contradiction Check

- **Found 1:** FR-82 (Amendment 7) says yard lots are green, but cp4c draws yard `#efe8d8`, near
  residential `#e8d9b5` and block `#ebe3cf`. Resolved by C6-a (ΔE rule, asserted by the gallery script).
- **Found 2:** §13 Street net and the 2026-12-08 decision let tracks end on the frame up to 2 km; Alexey's
  rule (paths need a destination) contradicts it. Resolved by C3 and revoking the decision.
- Paired contracts: C2 merges change lot count, which calibration consumes; resolved by counting
  after merges (row 9). C1 and the no-delete rule agree (row 3). INV-T3 and FR-33 orchard yards:
  orchards are in a district (the core's), so no conflict.

## 5. Invariant Ledger

| Value | Invariant | Verification |
|---|---|---|
| `BUILDING_MIN_ANGLE_DEG` 60 [VERIFY] | No footprint reads as a triangle or kite at gallery scale. | Card 28q: gallery crop of town s1 E of core and S of main street; report count of footprints rejected/shrunk. |
| `BUILDING_MIN_RECT` 0.75 [VERIFY] | Same. Per range for L/U/courtyard groups. | Card 28q. |
| Step-6 block loss 0 | No planned block vanishes. | Card 28o: landfirst.test over town, city, walled-town, river-town × s0–s2 plus city s0/s10, town s1, fx9. |
| Legend ΔE ≥ 15 | Fills distinguishable by eye. | Card 28s: script asserts ΔE on its palette. |
| Cross/well clearance 2 m, search 30 m | Never inside or touching a building. | Card 28r: village.test, hamlet + village × s0–s5. |

## 6. Re-issue List

All NEW, sequential after 28n2 (28n2 is superseded by 28o + 28p).

**Step 28o — Blocks never vanish (block conservation, INV-T3).**  model: sonnet · parallel-ok: no · depends: Step 28n2 · Amendment 22 (C1)
Goal: every step-6 block ends with lots of its planned use; no back-filled yard/orchard or district-`none` lots stand where a block was planned.
Read: §6.5.1 steps 6–9 (incl. Block conservation), FR-32, FR-33 (intra-mural gardens), §7.4 (INV-T1, INV-T3); 28n2's progress entry
Files: packages/layers/src/shared/landfirst/{plots,split,repair,calibrate}.ts, src/shared/town.ts (assembly), src/invariants (INV-T3), test/landfirst.test.ts, test/culture.test.ts (pins only)
Do:
- Evidence: city s0 pre-partition block c2.0.0.0.0.0.0.0.0 (9024 m² at -464,582) and a churchyard (-466,635) are missing from the final model; repair drops nothing there (28n2). Town s1 (gallery): a district `none` of 2369 m², 99.9% yard. Also city s10 INV-T1 26.8 m at (235,-946) and fx9 25.6 m at (72,247).
- Add a DBG trace (block id → lot ids) after reserves, partition, quantizeLots, capGreenHoles, repair and assembly; find the stage(s) that lose blocks or turn them into yards/none. Fix at that stage so the block keeps plotted lots of its use. Don't delete or back-fill built land (no-delete rule).
- Register INV-T3. landfirst.test asserts step-6 block loss = 0 and asserts it exercised at least one block that the old code lost (city s0 or town s1).
Done-check: typecheck rc 0; detlint rc 0; town s1, city s0, city s10, fx9 validate clean alone; landfirst.test at 3 seeds passes; culture: compute s1 hashes with a probe, re-pin and list.
Out of scope: building shapes; castle lane; M3a code.

**Step 28p — Castle ring lane only where needed.**  model: sonnet · parallel-ok: no · depends: Step 28o · Amendment 22 (C7)
Goal: walled-town s11/s14 and fx9 keep INV-T2 with a castle lane added only for a citadel that is central or has no street within 20 m; no INV-T1 holes anywhere.
Read: §6.5.1 steps 2–3 and 8, §6.5.7, §7.4 (INV-T1, INV-T2); 28n2's progress entry
Files: packages/layers/src/shared/landfirst/{reserves,split}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Re-apply 28n's castleLane (c318b1b, reverted in 45b4f85) gated as above, with the ringIsland link from spikes/M2/step28n2-wip.patch (a closed ring that crosses nothing starts at the vertex nearest a street within QUAY_LINK_FAR_M and links that end).
Done-check: typecheck rc 0; detlint rc 0; walled-town s11, s14 (central and auto), fx9, city s0, city s10, town s1 validate clean alone; castle at 3 seeds; culture re-pin and list.
Out of scope: repair.ts; building shapes.

**Step 28q — Sound building footprints; unbuildable lots merge.**  model: sonnet · parallel-ok: no · depends: Step 28p · Amendment 22 (C2)
Goal: no triangle, kite or triangular yard cut-out among derived buildings; lots that can't hold one merge into a neighbour or become gardens.
Read: §6.6 (all, incl. Shape and Unbuildable lots), FR-21, §6.5.1 step 9 (Calibration)
Files: packages/core/src/derive/{rules,buildings}.ts (Shape rule, canHostBuilding), packages/core/test/derive.test.ts, packages/layers/src/shared/landfirst/plots.ts (merge before derivation), src/strategies/village.ts if it plots residential lots, src/tuning.ts, test/built-cover.test.ts, test/culture.test.ts (pins only)
Do:
- Cause: rules.ts clips rectangles to the lot (clipPart), so on oblique lots it yields triangles and kites. Shrink along the frontage frame until the rectangle fits whole, or drop it; never emit a clipped sliver.
- derive.test: property test over random lot shapes (incl. acute and triangular) asserts every footprint meets Shape, and that it exercised rejected/shrunk cases.
- Merge pass per C2-a; test asserts merges happened on town/city seeds and that no residential/commercial lot without a building remains unless it is a garden.
- Report built cover (core/suburb medians, built-cover.test) before/after; if core drops under 45%, tune rect constants, not the range.
Done-check: typecheck rc 0; detlint rc 0; derive.test, derive-planned.test pass; built-cover.test passes; town s1 and city s0 validate clean; one inspect crop of town s1 east of the core; culture re-pin and list.
Out of scope: lot partition geometry (plots stay as they are except merges); M3a code.

**Step 28r — Tracks need a destination; no class dip; cross/well clear of buildings.**  model: sonnet · parallel-ok: no · depends: Step 28q · Amendment 22 (C3, C4, C5)
Goal: no track runs to the frame or onto a route; no highway → path → street sequence; hamlet cross and village well never touch a building.
Read: §6.3 (incl. No class dip), §6.5.1 step 4 (Tracks), §6.5.3 (hamlet, Cross / well placement), §13 (Street net)
Files: packages/layers/src/shared/landfirst/mains.ts, src/shared/approach.ts, src/strategies/village.ts, src/tuning.ts (remove TRACK_FRAME_MAX_M, TRACK_FAN), test/streetnet.test.ts, test/village.test.ts, test/culture.test.ts (pins only)
Do:
- Tracks: only village/farm-lot ends; drop the frame and route ends. streetnet.test: no track ends on the frame or only on a route; asserts it exercised a cut-back track.
- Class dip: find where a path/lane piece lands inside an approach route (track overlap, crossing, outline gap) and promote it; streetnet.test walks every approach route and asserts no dip, and that it exercised a route with a crossing.
- Cross/well per §6.5.3; village.test asserts ≥ 2 m from every footprint on hamlet and village × s0–s5 and that it exercised a hamlet cross (hamlet s0 had it inside a building).
Done-check: typecheck rc 0; detlint rc 0; streetnet.test and village.test at 3 seeds pass; hamlet s0 validates clean; culture re-pin and list.
Out of scope: fields layer; M3a code.

**Step 28s — High-contrast gallery legend.**  model: sonnet · parallel-ok: yes · depends: Step 28n2 · Amendment 22 (C6)
Goal: every lot-use fill, garden/yard and the bare block background are distinguishable at a glance.
Read: FR-82 (incl. Amendment 22 legend contrast)
Files: packages/layers/scripts/debug-svg.ts, packages/layers/scripts/gallery.ts
Do:
- New palette: lot uses (residential, commercial, civic, religious, open, yard/garden, orchard, agricultural, industrial) distinct hues, pairwise CIEDE2000 ΔE ≥ 15, and ≥ 15 from the block background; bare block background magenta, hatched. Keep streets/water/walls readable on top.
- gallery.ts asserts the palette ΔE at start (fails loudly naming the pair).
Done-check: typecheck rc 0; detlint rc 0 (scripts only, still run); render town s1 and hamlet s0 once with the gallery script and check the legend visually (one PNG each).
Out of scope: model/generator code; M4 renderer.

**Step 28t — 20-seed sweeps and gallery cp5.**  orchestrator (no agent): push, CI 20-seed sweep, compare red lists with CI 48006968760, regenerate gallery (`gallery.yml`, set m2) for Alexey's review.

## 7. Downstream Contracts

None. M3a Section 0 restates `deriveBuildings`'s signature (unchanged) and INV-T1 (unchanged). INV-T3
is town-layer only; M3a's planned layer does not need to restate it. M3a's burst-share definition
change is a separate M3a amendment (9).

## 8. Open Questions

None.
