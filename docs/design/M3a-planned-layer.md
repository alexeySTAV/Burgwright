# Burgwright M3a — Planned layer

Part of the M3a design doc. File map: `M3a-planned-extension.md`. Section numbers are the doc's own.

### 6.2 Extension area and demolition
1. **Old built area** `O`: union of non-demolished lower-layer core lots (zone core, plus the plaza
   and landmark lots), closed by +8/−4 m (FR-38 method, C4). Suburb and shanty lots are not part of
   `O`.
2. **Ring line** (§6.3) and **target area** `A_t` = planned residential lot target × mean planned lot
   area / `PLANNED_NET_SHARE` (0.38 settled at CP-M3a for the old blocks; re-measured after
   Amendment 3's larger blocks, whose street share is smaller [VERIFY]).
3. **Growth.** [Amendment 8] **Inside first:** every dry, gentle (≤ 10%) cell inside the old wall
   (or, with no wall, inside the ring line or the town outline) that is not `O`, a landmark lot (+5 m)
   or a kept non-`orchard` lower lot is taken first, whatever `A_t` (intra-mural `orchard=1` lots are
   demolished with reason `planned-infill` and their land joins `E`). Only then grow outward from the
   ring line (or `O`'s edge, or the old wall line when there is no ring): candidate cells (grid `cellM` = 20 m) scored by
   `dRing × (1 + AREA_AVENUE_WEIGHT × min(dAve, AREA_AVENUE_REACH_M) / AREA_AVENUE_REACH_M)` plus slope
   cost (weight 2, reach 600 m; `dAve` counts only avenue cells outside the ring and `O`; no avenue →
   factor 1) [Step 19a], slope (> 10% excluded),
   water (excluded, plus 3 m bank clearance), frame margin 100 m (excluded). Take cells in score
   order (ties by cell index) until the area reaches `A_t`; then smooth (one closing of 40 m) and
   drop components under 2 ha. [Amendment 8] **Compact.** `E` touches `O`: land between `O` and `E`
   (or the ring corridor) closer than `OUTLINE_CLOSE_M` to both is added to `E`. `E` has no thin rims:
   an opening of `E` by a disk of radius `BLOCK_SHORT_M` min / 2 (50 m) keeps ≥ `E_OPEN_KEEP`
   (0.9 [VERIFY]) of `E`'s area, except along water and the frame; cells are re-scored toward depth
   (distance from `O`'s edge counts less than staying within one sector) until it does, at most 3
   re-grows. A rim that can hold only one street with lots on one side is not an extension. Both banks of a river are allowed. The result is `E`, the extension
   area, a set of polygons. `E` must not be a uniform belt: growth is pulled along the approach
   avenues (the avenue-distance weight is a tuning constant) so that, on ring-style presets, the
   deepest of 8 sectors around the market reaches ≥ 2× the depth of the shallowest non-water sector
   [VERIFY at CP-M3a2]. `E` has no enclosed hole of any size that is dry, gentle (≤ 10%), not `O`, not a
   kept lower block or landmark; such a hole is added to `E` [Amendment 8: was ≥ 2 ha]. A hole is land enclosed by `E`, `O`, the
   ring line and water (+3 m), and land inside the ring counts as enclosed. [Amendment 1, Step 19a]
   Polygon differences in this layer keep pieces whose rings only touch (holes pulled in by 0.2 m);
   no piece of `E`, `O`, the lot region or a yard is dropped silently. [Step 19a] An `E` piece whose
overlap with another piece cannot be cut away is dropped only if the overlap left is ≤ 0.2 m², with
a WARN naming both pieces and the area (Step 19h). [Amendment 3] Outside infill pieces, `E` overlaps
`O` by at most the re-quantization error: 0.05 m (half the 0.1 m grid, C9) × the length of `O`'s
boundary lying within 0.2 m of `E`'s boundary (sweep test). [Amendment 5]
4. **Demolition.** Every non-demolished lower lot that is not a landmark lot and overlaps `E`, a
   ring or avenue corridor, or a percée corridor by > 1 m² is demolished (with reason
   `planned-extension`, `ring`, or `percee`). Lower street edges inside `E` that, after lot
   demolition, serve no kept lot or landmark are demolished unless removing them breaks INV-07 or
   they are approach routes (re-emitted per §6.3). Landmark lots plus 5 m are holes in `E`.
   **Infill.** A non-demolished lower block (any lower layer) whose *interior* (the block minus its
   lots grown by 8 m, minus landmark lots + 5 m) contains a dry, gentle (≤ 10%) piece ≥ 2 ha inside
   the ring line or touching `E` is demolished (reason `planned-infill`). Each of its non-demolished
   non-landmark lots is demolished and re-emitted in the planned layer with the same polygon, use and
   tags plus `from=<old id>` (re-emitted lots count toward neither the planned target nor the planned
   density). A landmark lot in it is never demolished: it stays live in its lower layer, still
   referencing the demolished block (INV-L2 measures it against that block's polygon), and it plus
   5 m stays a hole in `E`. The interior pieces ≥ 2 ha join `E`, and the block's area takes part in
   the planned blocks of §6.5 like any other part of `E`. [Amendment 2]

### 6.3 Ring boulevard and avenues
- **Burst share** [Amendments 8, 9]: inside the town outline (C4, M2 §8.1), the area of
  non-demolished lower lots that are not `yard` lots, plus street carriageways, the plaza and other
  squares (union, no double counting), ÷ the outline's area minus water and landmark lots. The town
  is **bursting** when the share ≥ `RING_BURST_SHARE` (0.85 [VERIFY]).
- **Walled town, not bursting** [Amendment 8]: no ring. The town wall and its gates are demolished
  (reason `planned-extension`) wherever `E` reaches them (within 20 m), and nowhere else; citadel
  walls stay. Each demolished gate's street continues straight into `E` as a planned street; the
  avenues start at the old gate points. INV-P2/P3 don't apply (no `ring` demolition).
- **Walled town, bursting** (a lower wall tagged `role=town`), ring style: demolish that wall and its gates
  (reason `ring`). Citadel walls (`role=citadel`) stay. The ring centreline is the wall path offset
  **outward** by `RING_WIDTH_M / 2` (`RING_WIDTH_M` = 40, class `boulevard`), simplified (RDP 2 m),
  smoothed (2 Chaikin passes), and stopped 3 m short of water where the wall is open at the bank.
  Edges carry tag `role=ring`. A town wall that the ring, measured on the final `role=ring` edges by
  INV-P2's own measure, covers < 80% stays standing with its gates (logged WARN). [Amendment 1]
- **Unwalled town:** a ring (a "Gürtel") is laid only if the planned population ≥
  `RING_OPEN_MIN_POPULATION` (20 000) and the town is bursting: the town outline of `O` (C4: closing
  by `OUTLINE_CLOSE_M`, not the convex hull) offset by 25 m, inward noise ≤ 4% of its mean radius,
  same width and tag. Otherwise there is no ring and the extension starts at `O`'s edge.
  [Amendment 8]
- **Gate junctions.** For each demolished gate, a ring node within 20 m of the gate point; the old
  street through the gate is cut at the ring: the inner part is re-emitted ending at that node, the
  outer part follows §6.2 step 4. Where the inner street is kept (lots front it), the gate is joined
  to the ring by a short `role=gate-link` street from the gate node to the nearest ring point.
  [Amendment 1]
- **Avenues.** Each approach route (lower `highway`/approach `street` edges reaching the frame) is
  demolished from the ring outward and re-emitted in the planned layer as class `avenue`
  (`AVENUE_WIDTH_M` = 26) along the same path to the edge of `E`, then as `highway` along the same
  path to the frame. Names are kept. Junctions are split where planned streets meet it.
- **Connection.** Every planned edge's graph is connected to the lower graph through gate junctions,
  avenue continuations or percée junctions. INV-07 must hold after the layer.
- Ring and avenue corridors (centreline ± width/2) never overlap a landmark lot (+ 5 m). Where the
  offset ring would, it bends outward locally (offset increased until clear, ≤ 60 m extra).

### 6.4 Tensor-field street network
- **Field.** A 2-D symmetric tensor field over `E` is a weighted sum of basis fields, each with
  weight `exp(−d²/σ²)` from its source, `σ` = `FIELD_DECAY_M` (350):
  - **grid** fields aligned to each water bank segment (sampled every 150 m) and to the coastline;
  - **grid** fields aligned to each avenue (segments every 150 m) and to the ring (tangent);
  - **radial** field centred on the main market, weight `radialWeight` (style `radial` 1.5,
    `mixed` 0.6, `grid` 0);
  - one global **grid** field at a random angle (stream `[seed, "planned", "field", "global"]`),
    weight 0.2, so every point has a defined field.
  Water, landmark lots and `O` are obstacles.
- **Patchwork** (`patchwork: true`, §7.5) [Amendment 3]: before the field, split `E` into
  **parcels** (former fields): first along avenues, the ring, kept lower streets and water; then
  cut any piece over `PARCEL_MAX_HA` (25) by straight cuts across its longest axis at positions
  from stream `[seed, "planned", "parcel", pieceIndex]` until every parcel is
  `PARCEL_MIN_HA`–`PARCEL_MAX_HA` (6–25 ha, aspect ≤ 4) [VERIFY]. Each parcel gets its own grid
  field: angle of its longest bounding road (else its longest edge) + U[−10°, 10°] (stream
  `[seed, "planned", "parcel", parcelId]`), weight 1, plus the water-bank grids within 150 m; no
  radial field; no blending across parcel borders. Streamlines are traced per parcel and stop at
  its border. Every parcel border not on an existing street becomes a planned street (class
  `street` 14 m, `role=seam`); streamline ends within 40 m of a seam or bounding road join it.
  **Reported, not asserted** [Amendment 8; Alexey judges it in the gallery] (sweep test, `E` ≥ 50 ha): planned street length binned by orientation folded mod 90°
  (so one grid's two families count as one direction; 10° bins, circular) has ≥ 2 peaks (local
  maxima) at least 15° apart, each peak bin holding ≥ 10% of the length [VERIFY]. A single grid
  fails, a patchwork passes; the sweep prints the peaks per seed. [Amendments 5, 8]
- **Streamlines** (ideas from MapGenerator, written fresh): integrate major and minor eigenvector
  directions by RK4, step 5 m. Seeds are taken first from the ring and avenue nodes, then from a
  Poisson-disc set over `E` (stream `[…, "field", "seeds"]`), sorted by distance to the main market.
  A streamline stops at an obstacle, at `E`'s boundary, at a degenerate point, after 4 km, or when it
  comes within `dtest` of another streamline of the same family, or runs within `CORRIDOR_SEP_M`
  of a ring, avenue, fan or kept lower street edge at < 30° to it (corridor separation: the two
  half-widths + 40 m, so the strip between holds two lot depths, 2 × `PLANNED_LOT_D_MIN` + 8 m
  [VERIFY]; for a streamline seeded on a ring, avenue or fan node, tested only after its first
  `CORRIDOR_SEP_M` of travel; every other streamline from its seed on [Amendment 7]); a
  streamline that crosses such an edge is not affected. [Amendment 5] Separation [Amendment 3]: major `dsep` = `BLOCK_LONG_M` U[150, 250] m (class `avenue` if it
  reaches the ring at both ends, else `street` 18 m wide), minor `dsep` = `BLOCK_SHORT_M`
  U[100, 140] m (class `street` 14 m wide), drawn once per layer (per parcel with `patchwork`);
  baroque: major U[90, 130], minor U[70, 95] [VERIFY: Cerdà 113 m, Hobrecht 150–400 m, Vienna
  80–150 m, Mannheim ~80–100 m]; `dtest` = 0.5 · `dsep`. **Block shape invariant** (sweep test):
  over a preset's planned perimeter blocks (parks, landmarks, pieces cut by `E`'s edge, and
  residual pieces — blocks with less than half their boundary length on planned streamline
  streets, i.e. not on the ring, avenues, fan, links or kept lower edges — excluded; the sweep
  reports the residual count and area) [Amendment 4, confirmed at CP-M3a3], pooled over the sweep's
  seeds per preset, the median short side ≥ 70 m (baroque 55 m), median aspect ≤ 2.5, and ≤ 10% of blocks
  are thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m [VERIFY]. A pool of fewer than 10 measured blocks is
  reported, not judged. [Amendment 5] Lookahead joining: a dangling end within 40 m
  of another streamline is extended to it.
- **Graph.** Simplify (RDP 1 m), planarize all planned streamlines with the ring and avenues, snap
  nodes within 6 m, drop edges < 20 m that leave a dangling end, and remove components not connected
  to the ring or an avenue. Junction angles under 25° are merged. After planarizing and bridges,
  every street component cut off from the main graph and not touching the frame gets one straight
  link (class `street`, `role=planned-link`, ≤ 400 m) to the nearest kept street node that crosses no
  street, wall or landmark lot; a link over water is a grid demand (§6.7). [Amendment 1]
- **Diagonals and star squares** (styles grid and mixed; not radial, whose percées are its diagonals, nor baroque) [Amendment 3, 5]: after the
  streamlines, add straight diagonal streets (class `street` 18 m, `role=diagonal`) between
  anchors (ring×avenue junctions, gate junctions, squares, park and church sites, parcel corners on
  avenues): a candidate lies ≥ 90% inside `E`, crosses no water, landmark or `O`, and meets both
  local grid families at ≥ 25°; take candidates by length (ties by anchor ids) up to one per
  `DIAG_HA` (60 ha [VERIFY]) of `E`. Their junctions with avenues and other diagonals become
  ≥ 5-arm junctions and get a `square` (§6.9 rule, unchanged).
- Style param `style: "grid" | "radial" | "mixed"`; `planCity` picks it (§7.1).

### 6.5 Perimeter blocks and lots
- Blocks are the faces of the planned street graph together with the kept lower edges, clipped to
  `E` (and percée margins). Faces outside `E` are not blocks.
- Lots: strips perpendicular to the frontage, width `PLANNED_LOT_W` U[12, 22] m (wealth-scaled,
  §6.9); each lot runs from the frontage to the block's centre line (the medial axis of the
  block), clamped to [`PLANNED_LOT_D_MIN` 16, `PLANNED_LOT_D_MAX`] m (year ≥ 1800: 45; baroque:
  40) [VERIFY]; corners get one corner lot whose frontage is the longer street. Only a centre band
  the lots cannot reach becomes a `yard` lot (the shared court, tag `garden=1` when baroque or
  villa); if it is over 4 000 m², a second ring of lots on an inserted lane (the FR-32 lane rule,
  C4). Such a lane treats kept lower streets and bridges like standing walls: an end whose snap to its
  street would cross one is left a dead end, and a lane still crossing one is cut back
  `LANE_WALL_CLEAR_M` short of it. [Amendment 6] Planned blocks keep the 0.3 m corridor clearance
  from every street at least `PERCEE_WIDTH_M` (24 m) wide, percées included. [Amendment 6] A planned block gets lots on every street side; a block that cannot hold one lot is merged
  with its neighbour across the shortest street, or, only when it lies on `E`'s outer edge, dropped
  with that street (served rule) [Amendments 3, 8]. Inside the settlement outline a planned block
  whose lots derive no building after the INV-P6 refit becomes one `open` lot tagged `park=1`
  (a square or public garden) — it is never dropped [Amendment 8; replaces the Step 25b3 drop rule].
- **Fill invariants:** INV-L3 (C5), INV-P6 and INV-P8 [Amendment 8]. Built cover (footprints ÷ block area, perimeter
  blocks): year ≥ 1850: 45–70%; before 1850 (not baroque): 25–45%; baroque: 40–60% [Amendment 5];
  villa blocks: 10–25% [VERIFY:
  Berlin/Vienna tenement blocks, Cerdà blocks, Mannheim/Erlangen Neustadt plans]; checked by the
  sweep test on the medians per preset.
- Lots carry tags `form=perimeter` (or `form=villa`, §6.9), `wealth`, and `storeys` (§8.2).
- Pruning: if the planned residential count exceeds the target by > 10%, drop whole blocks from
  `E`'s outer edge (by distance to the ring, ties by block id) until the count is ≤ target + 2%. If
  it falls short by > 10%, grow `E` and re-run §6.4 (at most 3 re-grows, §9b). [Amendment 1] If the
  count ends below 50% of the target, log WARN with the target, the count and the area of `E`.
  [Amendment 2]
- **Served streets** (always, after lots and landmarks): every planned street edge of class `street`
  or `lane` that no non-open lot with a building and no landmark lot fronts is removed, dead ends
  first, unless INV-07 needs it to keep a served edge, landmark, gate or avenue connected (then it
  stays and is logged); an unserved part that would only cut off unserved edges is removed whole.
  Ring, avenue and percée edges are exempt; gate-link and planned-link edges are exempt only while
  both of their ends reach a served edge or a landmark [Amendments 1, 8]; kept lower edges in `E`
  follow §6.2 step 4.

### 6.6 Building derivation (core `derive/`)
Two new cases, dispatched on the lot tag `form` before the C6 cases; lots without `form` follow C6
(M2's derivation, whose outputs M3a does not change). [Amendment 3]
- **`perimeter`**: a front range on the full lot width, depth U[12, 16] m, storeys from
  `lot.storeys`. Then, by year and wealth [Amendment 3]:
  - year ≥ 1850 and wealth < `WEALTH_GARDEN_COURT` (0.7): a side wing along one party wall
    (6–8 m wide) to the back of the lot; on lots deeper than 35 m a rear range (Quergebäude,
    depth 8–12 m, full width) at the back; courts between ranges ≥ `COURT_MIN_M` (5.3) in both
    directions [VERIFY: Berlin building order 1853];
  - year ≥ 1850 and wealth ≥ 0.7: one side wing to 70% of the remaining depth; the rest is a
    garden court;
  - before 1850 (baroque included): a rear outbuilding (6–10 m deep, 50–100% of the width) with
    probability 0.5; the rest is garden.
  A corner lot gets an L along both frontages, plus the same rear rules on its longer side.
- **`villa`**: a detached house of 120–300 m² set back 5–10 m, centred, 2–3 storeys, plus an
  optional coach house at the rear.
- C6 properties hold (inside the lot, no overlap, ≥ 12 m², quantized).
- Core `sideStreet()` prefilters street edges by bounding box (an edge whose box is farther than
  the side-street distance from the lot's box is skipped). Output identical for every caller.
  [Amendment 3]

### 6.7 Post-1800 crossings
Applies to layers whose era starts ≥ 1800. It uses C3's machinery with these changes; everything
else in C3 holds.
- **Budget** = planned population / 3 000 points, fresh; points spent by lower layers don't count.
- **Monopoly** factor is 1 for every class. C3 rules (a)'s 1 000 m through-spacing and (d) lapse.
- **popMin** after 1800 (total city population): small 0, medium 1 000, large 3 000, great 15 000;
  great needs no capital. [VERIFY]
- **Spacing** ≥ max(150, 2w) m from every bridge, lower-layer bridges included.
- **Material** tag: `iron` if `w` ≥ 40 m and the planned layer's `era.from` ≥ 1820 (the bridge is
  built when the extension starts; an exception to §6.1's `era.to`), else `stone`. [Amendment 1]
- **Grid demand** (`demand=grid`): a planned avenue, boulevard or major `street` that reaches a bank
  where the line continued across the water meets, within 60 m of it and 150 m of the far bank,
  planned lots or a planned street. Grid demands are served after C3's demand kinds, by descending
  served population / cost. An unserved grid demand gets no fallback; the street ends at the bank,
  except a `planned-link` edge, which falls back to a ford (w ≤ 30 m) or a ferry. [Amendment 1]
- **Upgrade.** A lower-layer ford, ferry or pontoon whose site lies in `E` or on an avenue is a
  demand again. If it gets a bridge, the planned layer demolishes the old crossing edge and its
  `landing` nodes' dangling stubs (reason `bridge-upgrade`), and emits a bridge on the same site
  with tag `replaces=<old edge id>` and the old `demand` tag.
- Navigation (C3) is unchanged.

### 6.8 Percées
- Param `percees: number` (0–3). `planCity` sets it: year < 1853 → 0; else capital 2, P ≥ 150 000
  → 1, otherwise 0; `req.percees` overrides.
- Candidates: straight lines from each ring gate junction to the main market (the plaza edge) or to
  the principal worship landmark. A candidate is rejected if its corridor (`PERCEE_WIDTH_M` = 24) plus
  5 m touches a landmark lot or a citadel wall, crosses water without a bridgeable site, or bends
  more than 15° (one bend allowed). If no candidate for a target is admissible, a wider search runs
  (more end junctions, more bend positions and offsets, still ≤ 15°), with the same rejection rules
  and score, and the stats mark it. [Amendment 6] Score: fewer demolished lots per 100 m, then shorter (ties by
  gate id). Take the best `percees` candidates whose corridors are ≥ 200 m apart.
- A percée is class `avenue`, tag `role=percee`. It demolishes the lower lots and street edges its
  corridor overlaps. Each cut lower street is re-emitted as two parts ending at new junctions on the
  percée; fragments < 20 m are dropped.
- **Margins.** The remainder of each demolished lot outside the corridor becomes a new planned lot
  fronting the percée if it is ≥ 120 m² and ≥ 10 m deep (tags `form=perimeter`, storeys 5–6, wealth
  ≥ 0.7), otherwise an `open` lot. Margin lots count toward the planned target.
- A percée with no admissible candidate is skipped and logged at INFO.

### 6.9 Planned landmarks, wealth, districts
- **Wealth** per lot frontage midpoint: ring 0.85, percée 0.8, avenue 0.65, square or park
  frontage +0.1, other streets `0.55 − 0.35 · d/D` (d distance to the ring, D the max over `E`),
  waterfront +0.05, noise ±0.05 (stream `[seed, "planned", "wealth", lotId]`), clamped, quantized to
  0.01. Lot width scales `lerp(12, 22, wealth)`.
- **Storeys:** year < 1850: 3–4; 1850–1890: 4–5; ≥ 1890: 5–6; ring and percée lots +1 (cap 7).
- **Villa quarter** (year ≥ 1860, not baroque): one contiguous group of whole blocks in the outer
  part of `E` (d/D > 0.5), the group with the highest mean wealth, preferring blocks next to a park or
  water. Every residential lot in it is `form=villa`; there are no villas elsewhere; its lots are
  5–10% of planned residential lots [VERIFY]. Its district `use` is `villas`. If the outer part
  cannot reach 5%, the d/D cut relaxes to 0.3, then 0 (logged). A villa lot under 150 m² (no
  building derives) becomes `yard`. [Amendment 1, Step 18] After the quarter is chosen, adjacent villa
  lots on the same frontage edge merge in pairs, in frontage order (ties by lot id); an odd last lot
  stays single. The 5–10% share is counted before merging. [Amendment 5]
- **Landmarks** (each on its own lot with a footprint, like C7's civic rules; names from
  `plannedProfile(culture)`, §7.5; a rule with no free site is skipped and logged at INFO):

  | type | lot use | count | site | year ≥ |
  |---|---|---|---|---|
  | `square` | open | every junction of ≥ 5 arms or ring×avenue, ≤ 1 per 400 m | the junction | — |
  | `park` | open (tag `park=1`) | 1 per 50 000 planned P, ≥ 1 if P_planned ≥ 15 000; 2–8 ha | whole block(s) near the ring, merged with adjacent blocks to reach ≥ 2 ha; none under 2 ha (logged); every merged lot carries `park=1` and `parkOf=<landmark lot id>` | — |
  | `church` | religious | 1 per 15 000 planned P, ≥ 1 per planned layer | block facing a square or avenue | — |
  | `school` | civic | 1 per 8 000 planned P | any planned block | 1870 |
  | `market-hall` | commercial | 1 per 60 000 planned P | avenue frontage | 1860 |
  | `theatre` | civic | 1 if total P ≥ 50 000 | ring frontage | — |
  | `opera` | civic | 1 if capital or total P ≥ 200 000 | ring frontage, facing a square | 1850 |
  | `barracks` | civic | 1 if capital or total P ≥ 100 000 | outer edge of `E` | — |
  | `palace` | civic | baroque capital only (§6.10) | fan centre | — |
- **Districts** per the FR-38 method (C4) over planned lots, `use` `extension` (perimeter),
  `villas`, `park`; `District.wealth` = mean lot wealth.

### 6.10 Baroque style (1650–1799)
- Walls and gates stay. The Neustadt sits outside the wall on the side with the most flat dry land
  within 1.5 × R_core of the market (ties by angle), attached to the nearest gate road.
- `E` grows from that gate road only (§6.2 step 3 with the ring replaced by the gate road), to the
  planned target.
- Field: one global grid aligned to the gate road, weight 1, no radial field, so streets are
  straight and regular. For a capital, a `palace` lot (1.5–3 ha) at the far end of the Neustadt with
  3 or 5 avenues radiating from its forecourt across the grid (a Karlsruhe-style fan, rays spread
  over 60–120°), class `avenue`.
- Storeys 2–3; no villas; no percées; crossings follow C3 unchanged (the era starts before 1800).
- Landmarks: `church` per the table (≥ 1 per Neustadt), `square` at the fan centre and the gate, `palace` for capitals.
- Guarantees [Amendment 3]: the Neustadt lies on one side: every planned lot without `from` has its
  centroid within ±100° [VERIFY], seen from the main market, of the direction of the chosen gate
  road. For a capital, exactly one `palace` landmark lot and 3 or 5 `avenue` edges tagged
  `role=fan` start at its forecourt square. INV-P7 checks both; if no fan site exists after
  scaling (Step 18b), the layer is retried (§9b) and finally refuses, naming the side and `E`'s
  depth there; it never ships without the palace.

---
