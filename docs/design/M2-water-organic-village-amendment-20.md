---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-04"
caller-mode: "human"
change-count: 3
cross-cutting-count: 2
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
reissue-count: 8
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 Amendment 20: land-first organic towns

**Source.** The Amendment 19 result for city s2 (Step 26c) was rejected by Alexey on 2026-12-04: "a
kludge, not a fix", because the town was still star-shaped and garden tags only filled the wedges.
Streets-first growth leaves empty land by construction. The spike `spikes/M2/land-first`
(REPORT.md, REPORT2.md; code `landfirst2.ts`) built towns land-first instead, in two iterations.
Alexey judged iteration 2 "perfect" and chose a rewrite. His decisions:

- Water is crossable at a cost. A town piece on another bank gets its own main street to the
  market, which becomes a bridge.
- Field roads continue outside the town as tracks for 100–200 m. Stray paths that lead outside the
  settlement into nowhere are a defect to fix.
- At most 5 main streets end on the market plaza.
- Gardens are back-garden belts of at most 25 m, in edge blocks only.
- The share of junctions with an angle under 60° is a soft goal, checked by a test at ≤ 10%.
- The remaining weaknesses are tuned later, not in this amendment.
- Add a local map-inspection tool for agents (crop render plus diagnostics).

Folding was authorised in advance.

## 1. Change Set

- [C1] CROSS-CUTTING / altered lifecycle — §6.5.1 steps 3–9 (main streets, envelope, growth,
  suburbs, lots, pruning) are replaced by the land-first pipeline. The steps become footprint →
  mains → block split → reserves → full plot partition → calibration → ribbons and tracks. Pruning
  is gone. Steps 1, 2 and 10 are kept, and so is the served-street pass of old step 9, now as a
  safety pass.
- [C2] CROSS-CUTTING / changed data contract — the **town outline** (§8.1) of an unwalled town is
  now the footprint polygon, no longer the closing of core lots. The FR-33 wall is drawn from the
  footprint, and "envelope" and `R_core` are redefined on the footprint.
- [C3] PURELY-ADDITIVE — a map-inspection tool (`scripts/inspect.ts`) for agents.

## 2. Patches

### [C1] Land-first pipeline

**§6.5.1, heading.** Replace:
> #### 6.5.1 `organic.streets` — streets-first growth

With:
> #### 6.5.1 `organic.streets` — land-first [Amendment 20]

**§6.5.1, steps 3–9.** Replace everything from "3. **Main streets.**" up to, but not including,
"10. **Wealth, markets, civic…**" with the text in §2a below. The old text is kept in the history of
Amendments 1, 2, 5–10, 12, 17 and 19. Its served-street rules move unchanged into the new step 9.

**FR-32**, the sentence "A block too deep for its lot depth gets a lane inserted before it is
subdivided." Replace with:
> Blocks come from the recursive split of §6.5.1 step 6, so no block exceeds its maximum depth
> [Amendment 20].

Then insert, after "…unchanged. [Amendments 4, 6]":
> In organic towns every block is fully partitioned into lots (§6.5.1 step 8). The garden, orchard
> and freed-land rules above remain as safety rules for the later passes [Amendment 20].

**FR-50.** Replace "implements §6.5.1." with:
> implements §6.5.1 (land-first since Amendment 20).

#### 2a. New §6.5.1 steps 3–9

3. **Footprint** [Amendment 20].
   - **Target area.** A_core is the built-area estimate (§8.2) of the core's share of lots: 1 minus
     the suburb share minus the shanty share.
   - **Growth.** Grow the footprint from the plaza on a `FOOTPRINT_CELL_M` (8 m) raster by cheapest
     path. Cell cost is 1 + value noise from stream `[seed, layer, "footprint"]`, lowered within
     40 m of an approach route, so growth leans along the roads.
     - Land steeper than 12% is excluded.
     - Water cells cost `WATER_COST` (2.5) and are never part of the footprint. Growth may continue
       past them onto another bank.
     - Stop when the footprint area reaches A_core (±1%).
   - **Castle.** A citadel footprint (FR-34) is forced in; its cells are seeds of the growth.
   - **Clean-up.** Fill holes in the result. Its largest connected piece per bank is kept, and
     pieces under `MIN_PIECE_SHARE` (5%) of A_core are dropped and their area regrown.
   - **Outline.** Trace the boundary and smooth it with Chaikin, 2 rounds. The **footprint
     polygon** is the town outline of §8.1.
   - **Renamed terms.** The footprint replaces the old envelope. Everywhere else in this doc,
     "envelope" means the footprint, and `R_core = √(A_core/π)`.

4. **Main streets** [Amendment 20].
   - **Approach mains.** Each approach route is routed from the point where it enters the
     footprint to the plaza, by A* on the raster with slope and water costs. A main that crosses
     water becomes a crossing demand (§6.4).
   - **Bridge mains.** Every footprint piece on another bank that no main reaches gets its own
     bridge main, so it is never streetless.
   - **Field mains.** Field roads are added from the outline to the plaza until there are
     `MAINS_TOWN` (4) mains for P < 20 000, or `MAINS_CITY` (7) above. Each leaves the outline in
     the largest angular gap between existing mains.
   - **Plaza cap.** At most `MARKET_MAINS_MAX` (5) mains end on the plaza. The others end on a main
     at least one market-row depth (30 m) from it.
   - **Tracks.** A field main continues outside the outline as a track (class `path`) of 100–200 m.
     A track must end on an approach route, on the frame, or at a village or farm lot. Otherwise it
     is cut back to the outline, so no path leads into nowhere.
   - **Spines.** Main-street spines (§6.5.7) are added after step 6.

5. **Walls, gates, citadel, quays, crossings** (FR-31…36). The wall ring follows FR-33, drawn from
   the footprint.

6. **Blocks: recursive split** [Amendment 20].
   - **What gets split.** The footprint minus streets, water, plaza and reserves (step 7) forms
     cells. Each cell larger than its maximum block area, or longer than its maximum block length,
     is split by a new street.
   - **Density gradient.** Let g = smoothstep of d / R_core over the range 0.3 → 0.95, with d the
     distance to the plaza. Max block area runs `BLOCK_AREA_CORE` (5 500 m²) → `BLOCK_AREA_EDGE`
     (26 000 m²). Max block length runs 120 → 250 m, and half-width 30 → 54 m. Each cell gets a size
     factor of 0.7–1.4 from stream `[seed, layer, "split", cellId]`.
   - **Direction.** A cut follows an orientation field, then its perpendicular. The field is smooth
     noise blended with the direction to the plaza and the tangent of the nearest main.
   - **Choosing a cut.** Candidates are scored on:
     - ending on a street at both ends, in T-junctions;
     - staying at least `JUNCTION_SPACING_M` (20 m) from other junctions;
     - angles near 90°: a junction under 60° is heavily penalised;
     - leaving every piece with street frontage. A cut that leaves a piece with none is rejected,
       and the next of the best four is tried.
   - **Through cuts.** `THROUGH_CUT_SHARE` (0.08) of cuts continue across the street they land on,
     giving 4-way crosses. No junction has degree ≥ 5.
   - **Bends.** Lanes bend by up to ±16% of their length plus a wiggle; streets by up to ±6%. The
     bend profile keeps the ends straight.
   - **Classes.** A cut of ≥ 90 m at split depth ≤ 4 is a `street`; otherwise it is a `lane`. There
     are no paths inside the outline.
   - **Edge lanes.** A lane that would reach the outline stops one plot depth (22 m) inside it. The
     rest of its line becomes a plot boundary.

7. **Reserves** [Amendment 20]. Reserves are placed before plots and count toward A_core.
   - **Market plaza.** An irregular polygon of clamp(1 300 + 0.14·P, 1 500, 6 000) m². A back lane
     runs one market-row depth (30 m) out, and the plots between plaza and lane front the plaza.
   - **Churchyards.** Each churchyard is one piece: either a whole small block, or an octagon cut
     from a block on its street side. It never lies across the outline.
   - **Parks.** 1–6 parks, each a whole small block of 1 200–5 500 m², at least 250 m apart.
   - **Garden belts.** In edge blocks only (g ≥ 0.6): the back of each deep plot, at most
     `GARDEN_BELT_M` (25 m), becomes one contiguous `yard` lot tagged `garden=1` per block side.
     Gardens and parks together take `GREEN_SHARE` (3–8%) of the footprint.
   - **Holes rule.** Every green is labelled, and its empty-disk radius is at most `HOLE_MAX_R_M`.

8. **Plots: full partition** [Amendment 20].
   - **Strips.** Every block is cut completely into frontage strips. Cuts run perpendicular to the
     frontage, and frontage sides are split at a bend over 13°.
   - **Dimensions.** Plot depth is capped at 34 → 62 m along g. Base width comes from `LOT_DIMS` of
     the zone, with relative area 0.7 → 1.45 along g.
   - **Leftovers.** A sliver or corner wedge (rectangularity < 0.62, or area < 0.35 of a lot) merges
     into the neighbour that gives the most rectangular union. Back land joins the plot it touches.
     No land of a block is left without a lot.
   - **Re-plot.** Wealth re-plotting (§6.5.5) runs on the partition.

9. **Calibration, ribbons, served pass** [Amendment 20].
   - **Calibration.** The lot count is set by the footprint area, never by removing lots. Run steps
     3–8 once, then rescale A_core by target ÷ count. At most 2 passes; the result must be within
     ±5% of N, inside FR-21's ±10% band.
   - **Suburb ribbons.** Suburbs are short ribbons of plots along approach routes just outside the
     outline. They take `RIBBON_SHARE` (0.05, ≤ `SUBURB_SHARE`) of the lot budget, and each arm is
     at most 0.5 × R_core long.
   - **Served pass.** The served-street rules of Amendments 7–10 and 17 then run unchanged, as a
     safety pass: served test, connectivity guard, citadel-spine guard, stub removal and infill.
     They are expected to find almost nothing; the folded doc carries the old rule text verbatim. A lot is never removed to fix an invariant (the
     no-delete rule of Amendment 19).
   - **Bridges.** Town bridges are then checked per §6.4.

### [C2] Town outline and wall from the footprint

**§8.1 Town outline.** Replace:
> for an unwalled town, the morphological closing of the union of core lots (offset +`OUTLINE_CLOSE_M`, then −`OUTLINE_CLOSE_M`, `OUTLINE_CLOSE_M` = 60 m [VERIFY]).

With:
> for an unwalled town, the footprint polygon of §6.5.1 step 3 [Amendment 20].

**FR-33.** Replace:
> tight around the **core**: the town outline of the core lots (§8.1: closing of their union by `OUTLINE_CLOSE_M`), offset outward 15 m,

With:
> tight around the **core**: the footprint polygon (§6.5.1 step 3) [Amendment 20], offset outward 15 m,

**FR-34 `edge`.** Replace "on high ground near the edge of the core envelope" with:
> on high ground near the edge of the footprint, which is forced to include it (§6.5.1 step 3)

### [C3] Map-inspection tool

Insert in §10 as Step 28a (§6.2 below). Insert in §11:
> `scripts/inspect.ts` is the agents' standard map inspection: a crop render plus
> diagnostics [Amendment 20].

## 3. Impact Table

### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 steps 3–9 | UPDATE | replaced (§2a) |
| §6.5.1 step 2 (market, plaza, citadel reserve) | UNAFFECTED | the footprint grows from it |
| §6.5.1 step 10 (wealth … shanty) | UNAFFECTED | runs on the partitioned lots |
| FR-21 lot band ±10% | UNAFFECTED | calibration targets ±5%; base-plot equivalents unchanged |
| FR-32 lane insertion for deep blocks | UPDATE | the split bounds block depth |
| FR-32 garden, orchard, freed-land rules | UNAFFECTED | kept as safety rules |
| FR-33 wall ring | UPDATE (C2) | drawn from the footprint |
| FR-34 castle sites | UPDATE (C2) | the footprint is forced to include the castle; the central rule is unchanged |
| FR-36 quays | UNAFFECTED | placed by step 5 as before; quay roads are later tuning |
| FR-37 shantytown "just outside the envelope" | UNAFFECTED | envelope means the footprint (step 3) |
| FR-44 / §6.5.7 spines, "core envelope" | UNAFFECTED | same definition |
| §6.5.4 market sites "envelope" | UNAFFECTED | same definition |
| §6.5.5 wealth (R_core, re-plot "after pruning") | UPDATE | R_core is redefined in step 3; re-plot runs on the partition (step 8) |
| §6.5.6 civic `edge`/`gate` "envelope" | UNAFFECTED | same definition |
| §6.4 crossings (demand from mains) | UNAFFECTED | approach and bridge mains are demands like approach routes |
| §7.4 INV-L1/L2/L3 | UNAFFECTED | a full partition satisfies them by construction |
| §7.4 INV-T1 (HOLE_MAX_R_M 25) | UNAFFECTED | the 26b question "keep 25 m?" is resolved: greens are capped at 25 m; kept |
| §7.4 INV-T2 | UNAFFECTED | castle forced into the footprint |
| §13 Shape (compactness, suburb ≤ 12%, arm length) | UNAFFECTED | ribbons 5% ≤ 12%; arm cap kept |
| §13 Holes | UNAFFECTED | |
| §13 new street-net criterion | UPDATE | add: junction degree ≤ 4; share under 60° ≤ 10% per sweep median (soft, tested); ≤ 5 mains on the plaza; no path outside the outline ending in nowhere |
| §13 Performance (city < 25 s) | UNAFFECTED | spike: 3 s |
| §13 Wealth (city ≥ 1 courtyard house) | UNAFFECTED | re-checked by the 20-seed sweep |
| Tuning `LOT_SELECT_BIAS`, envelope fbm, growth constants, pruning constants | UPDATE | obsolete; deleted with their code (Step 28e) |
| §10 Step 26d (fill before reach, prune) | UPDATE | superseded by 28b–28e |
| §10 Step 26e (castle sites) | UPDATE | CHANGED → 28f |
| §10 Step 26f (unserved stubs) | UPDATE | CHANGED → 28g (adds tracks into nowhere) |
| §10 Step 26g (register, sweep, gallery) | UPDATE | CHANGED → 28h |
| §10 Steps 26a–26c (implemented) | UNAFFECTED | 26c's wall code is re-pointed to the footprint by 28e; its garden pass stays as a safety rule |
| Villages (§6.5.3) | UNAFFECTED | separate strategy |
| M3a (consumes the town layer, FR-33, town outline) | UPDATE | Downstream contracts, §7 |

### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §8.1 town outline | UPDATE | the footprint polygon |
| `OUTLINE_CLOSE_M` | UPDATE | no longer used for organic towns; kept only if another layer uses it (M3a: no) and otherwise deleted in 28e |
| FR-33 | UPDATE | see patch |
| INV-T1 scope "inside the town outline" | UNAFFECTED | the outline is now exact |
| `shared/outline.ts` (26b) | UPDATE | 28e: the outline comes from the footprint; the raster closing remains only for measuring |

### [C3] impact

Additive.

## 4. Contradiction Check

- **Paired: FR-21 lot band ↔ no pruning.**
  - Side A: the count must lie within ±10%.
  - Side B: lots are never removed.
  - Verdict: CONFLICT unless the count is controlled another way.
  - Resolution: calibration by footprint area (step 9). The spike was within ±1% on 4 cases.
- **Paired: §13 suburb ≤ 12% ↔ ribbons.**
  - Ribbons take 5% ≤ 12%. OK.
- **Paired: INV-T1 ↔ parks and gardens.**
  - Greens are lots, so they count as covered for INV-T1.
  - Resolution: each green is capped at HOLE_MAX_R_M anyway, so a green can never hide a hole.
    Consistent.
- **Paired: FR-44 citadel spine ↔ the served pass.**
  - The guard is kept unchanged. OK.

## 5. Invariant Ledger

| Value | Invariant | Number | Verify |
|---|---|---|---|
| WATER_COST | the town grows onto another bank only when that bank is notably cheaper than more land on the market's bank; river-town spreads across | 2.5 | [VERIFY] gallery |
| MAINS_TOWN / MAINS_CITY | no sector between mains splits into parallel strips | 4 / 7 | spike |
| MARKET_MAINS_MAX | the market is not a star of radials | 5 | Alexey |
| THROUGH_CUT_SHARE | crosses exist, but the net is not a grid | 0.08 (4-way 6–15%) | spike |
| acute share (< 60°) | soft goal, tested | ≤ 10% sweep median | [VERIFY] sweep |
| BLOCK_AREA_CORE / EDGE, plot depth 34→62 | the core is visibly tighter than the edge | 5 500 / 26 000 m² | spike |
| JUNCTION_SPACING_M | no junction clusters | 20 m | spike |
| GARDEN_BELT_M, GREEN_SHARE | greens are labelled, edge-weighted and never holes | ≤ 25 m, 3–8% | Alexey / spike |
| plaza area | scales with P, real open space | clamp(1300 + 0.14P, 1500, 6000) m² | spike |
| RIBBON_SHARE | soft edge, ≤ SUBURB_SHARE | 0.05 | spike |
| track length | ends on a route, the frame or a farm, else cut back | 100–200 m | Alexey |
| calibration | within ±5% of N, ≤ 2 passes | — | spike ±1% |
| FOOTPRINT_CELL_M | fine enough for 25 m holes, fast | 8 m | spike |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| 28a — Map-inspection tool | NEW | — | C3 |
| 28b — Footprint and main streets | NEW | — | C1 steps 3–4, C2 |
| 28c — Recursive block split | NEW | — | C1 step 6 |
| 28d — Reserves, plot partition, calibration | NEW | — | C1 steps 7–9 |
| 28e — Switch organic.streets to land-first | NEW | replaces growth/envelope/prune (implemented) | C1, C2 |
| 28f — Castle sites (was 26e) | CHANGED | no | FR-34 |
| 28g — Tracks and stubs into nowhere; street-net test (was 26f) | CHANGED | no | step 4 tracks, §13 |
| 28h — Register INV-T1/T2; sweeps; gallery (was 26g) | CHANGED | no | §7.4, §13 |

26d is superseded and is not dispatched. The cards in full are in §10 of the folded doc.

## 7. Downstream Contracts

**M3a-planned-extension.md, Section 0 C4.**
- **FR-33 restatement.** Replace "the town outline of the core lots (closing of their union by
  `OUTLINE_CLOSE_M`), offset outward 15 m," with "the footprint polygon of the organic town (M2
  §6.5.1 step 3, Amendment 20), offset outward 15 m,".
- **Town outline restatement.** Replace the unwalled clause with "for an unwalled town, the
  footprint polygon of the organic town (M2 §6.5.1 step 3) [M2 Amendment 20]".

Affects M3a cards 27a–27e. They are not yet implemented and wait for 28h. Their rules (ring only if
bursting, inside first, no-delete) still hold. Expect far less intra-mural void, which 27a measures.

## 8. Open Questions

None. The 26b and 26c questions (zone tag, hole limit, noise cap, back land, unwalled orchards) are
moot or resolved by this change:
- Zone: the footprint is the core.
- Hole limit: 25 m kept.
- Noise cap: kept, as logged in DECISIONS.
- Back land: joins the plot it touches (step 8).
- Unwalled orchards: replaced by garden belts.
