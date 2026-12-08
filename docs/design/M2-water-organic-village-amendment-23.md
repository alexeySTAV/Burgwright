---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-09"
caller-mode: "human"
change-count: 11
cross-cutting-count: 9
contradictions-found: 4
contradictions-resolved: 4
open-questions-count: 2
reissue-count: 10
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 Amendment 23 — Household plots and buildings

Source: the buildings spike, `spikes/M2/buildings/` (SPIKE.md iterations 1–3, REPORT.md,
RESEARCH.md, spike.ts). Alexey's verdict 2026-12-09: "significantly better", go straight to an
amendment. Interview answers 2026-12-09 (Alexey):
- built cover for the M2 layer: core 35–50%, suburb 20–35%;
- wealth picks household types, and re-plotting is retired;
- bigger core blocks plus a minimum-thickness cut rule;
- wharf plots and a port case;
- scope: towns and ribbons; villages keep farmsteads;
- a walled town has ≥ 2 gates always;
- informal plots may front a path.

The spike code is reference material for the cards. It is promoted, code and markdown only
(`spikes/M2/buildings/*.ts|*.md|*.sh`, not `out/`), so step agents can read it. Its algorithms
are restated here; cards cite it only as "reuse what fits".

## 1. Change Set

- [C1] CROSS-CUTTING / changed lifecycle + data contract: the plot partition (§6.5.1 step 8)
  becomes series strip plots. Each street side of a block is a plot series with one 6–10 m
  module, plots are module × Conzen fraction, strips run perpendicular to the street to the
  block mid-line, and corners and remainders follow fixed rules. There are no yard or interior
  parcels and no garden-belt lots.
- [C2] CROSS-CUTTING / changed data contract: households. Each town residential plot carries a
  household type (`household=` tag), a street rank (`rank=`), an optional second frontage
  (`corner=`) and a ground-floor shop tag (`shop=1`). Commercial use stops being a separate lot
  use in towns.
- [C3] CROSS-CUTTING / altered lifecycle: wealth re-plotting (§6.5.5) is retired. Wealth and rank
  choose the household type. Merchant houses and inns amalgamate 2–3 plots, which is the only way
  a plot exceeds 10 m.
- [C4] CROSS-CUTTING / changed data contract: building derivation (§6.6) for household-tagged lots:
  - each part is a rectangle, or an L or T built from rectangles;
  - a street range fills the frontage, and a corner plot gets an L corner house;
  - pends and passages, attached rear wings, outbuildings, and an open tail.
  Lots without a `household` tag keep today's cases (M3a and villages).
- [C5] CROSS-CUTTING / changed invariant: the built-cover band for the M2 layer (medieval–17th c.)
  is core 35–50% and suburb 20–35%. Amendment 21's 45–60% / 25–40% was measured on today's
  cores, so it becomes the reference for later era layers.
- [C6] CROSS-CUTTING / changed constants: bigger core blocks (BLOCK_AREA_CORE, half-width), a
  minimum-thickness rule in cut scoring, and plot depth targets 25–40 m in the core.
- [C7] CROSS-CUTTING / data contract: waterfront and ports:
  - quay frontage is rank 1–2;
  - wharf plots carry merchant houses and warehouses facing the quay;
  - a block between a street and a quay is cut into through plots.
- [C8] CROSS-CUTTING / changed invariant (shanty): informal plots may front a `path` (≥ 1.5 m
  footway), with 4–6 m frontages and no module rule.
- [C9] CROSS-CUTTING / changed rule: FR-33 gates. A walled town has ≥ 2 gates. A field main that
  meets the wall keeps its gate even when its track is cut back. This resolves the question
  parked at b7d4972.
- [C10] PURELY-ADDITIVE: the gallery legend for building types (wings drawn as a darker shade of
  their house) and gallery zooms for core, water and port.
- [C11] Clarification (Alexey asked): the served-street pass runs once, after the final
  calibration pass and the partition. Nothing loops between street removal and plot cutting.

## 2. Patches

#### [C1, C2, C3] §2 Behavioral Specification

**§2 item 9.** Replace:
> 9. Every lot faces a street or quay. Buildings derived from a lot fit inside it, and terraced rows
>    form along town streets while farmsteads cluster on village lots.

With:
> 9. Every lot faces a street or quay (an informal lot may face a path). In towns a lot is a
>    household's plot: a strip from its street back to the middle of the block, holding a house on
>    the street, rear wing and outbuildings, and an open garden tail. Party-walled street ranges form
>    continuous fronts; corner plots build their corner; farmsteads cluster on village lots.
>    [Amendment 23]

**§2 item 13.** Replace:
> Rich lots are wider and taller and carry merchant or courtyard
>    houses; poor lots are narrow terraces; the shantytown is poorest. [Amendment 4]

With:
> Rich households are taller and take merchant houses (amalgamating 2–3 plots, sometimes round a
>    court) or inns; poor ones take cottages and small row houses; the shantytown is poorest.
>    [Amendments 4, 23]

#### [C1, C3] FR-21

Replace:
> divided by that zone's mean `LOT_DIMS` width. Re-plotting conserves frontage. [Amendment 6]

With:
> divided by that zone's mean `LOT_DIMS` width, where the core mean width is the mean series plot
> width of §6.5.1 step 8 (module × fraction), so an amalgamated plot counts as 2–3 base plots.
> [Amendments 6, 23]

#### [C1, C3] FR-32 (two sentences)

Replace:
> Lots come from block subdivision along frontage: strips perpendicular to the frontage edge,
>   then an interior remainder as `yard`/`open` lots, each with a valid `frontage`.

With:
> Lots come from block subdivision along frontage: strips perpendicular to the frontage edge. In
>   organic towns there is no interior remainder: every piece of a block belongs to a street-fronting
>   plot (§6.5.1 step 8) [Amendment 23]; elsewhere an interior remainder becomes `yard`/`open` lots, each
>   with a valid `frontage`.

Replace:
> Lots are cut at the base width; their
>   final frontage width comes from wealth re-plotting after selection (§6.5.5). The depth rule is
>   unchanged. [Amendments 4, 6]

With:
> In organic towns lots are cut as series plots (§6.5.1 step 8) and are not re-plotted; wealth picks
>   the household type and amalgamation (§6.5.5) [Amendment 23]. The depth rule is unchanged.

(In the FR-32 list "pruning, served-street passes, re-plotting, dropped slivers", "re-plotting" →
"amalgamation".)

#### [C9] FR-33

After "Every street that crosses the wall line crosses at a `Gate`; lanes that would cross it
elsewhere are cut back." insert:
> [Amendment 23] A walled town has at least 2 gates. Every field main (§6.5.1 step 4) runs out to the
> wall and has a gate there, even when its track beyond the outline is cut back under the tracks rule.
> The gate stands at the wall, and the street does not continue past it unless a track or route
> does.

#### [C7] FR-36

Replace:
> - FR-36 [REQUIRED] — Quays: for ports, `quay` street edges along the bank near the market, with
>   length scaled by population and lots fronting them. If a harbour basin exists, quays line its
>   landward sides.

With:
> - FR-36 [REQUIRED] — Quays: for ports, `quay` street edges along the bank near the market, with
>   length scaled by population and lots fronting them. If a harbour basin exists, quays line its
>   landward sides. Quay frontage is street rank 1 within 150 m of the main market and rank 2
>   beyond. Wharf plots and through plots follow §6.5.1 step 8 (Waterfront). [Amendment 23]

#### [C8] FR-37

Replace:
> - FR-37 [REQUIRED] — Shantytown (optional): small irregular lots along approach roads, starting just
>   outside the envelope [Amendment 2], as district `shanty`, lots with tag `informal=1`, at `SHANTY_SHARE` of population.

With:
> - FR-37 [REQUIRED] — Shantytown (optional): small irregular lots along approach roads, starting just
>   outside the envelope [Amendment 2], as district `shanty`, lots with tag `informal=1`, at `SHANTY_SHARE` of population.
>   [Amendment 23] An informal lot fronts a street or a `path` (a footway of ≥ 1.5 m, `StreetEdge`
>   class `path`). Its frontage is 4–6 m, with no module rule, and its household is `cottage`.
>   No informal lot is without a street or path.

#### [C2, C4] FR-40

Replace the whole FR-40 text with:
> - FR-40 [REQUIRED] — Building derivation (§6.6). Town lots tagged `household=<type>` [Amendment 23]
>   get the household's buildings:
>   - a street range on the full frontage, with a pend or passage where the type has one;
>   - an attached rear wing, then outbuildings, and an open tail;
>   - an L corner house on a corner plot;
>   - merchant houses and inns on amalgamated plots, courtyard houses on the largest.
>
>   Lots without a `household` tag keep the earlier cases:
>   - narrow lots get row houses with optional rear wings, wide lots get detached houses;
>   - `agricultural` lots get farmsteads (house, barn and sheds in L, U, parallel or courtyard
>     layouts);
>   - rich lots get merchant and courtyard houses [Amendment 4].
>
>   There are no buildings on `open` and `yard` lots, or on lots covered by a landmark footprint.

#### [C3] FR-41

Replace:
> Wealth drives lot frontage width
>   (FR-32) and `lot.storeys`.

With:
> Wealth drives the household type and amalgamation (§6.5.5) and `lot.storeys`. [Amendment 23]

#### [C6] §6.5.1 step 6 — Density gradient

Replace:
> Max block area runs `BLOCK_AREA_CORE` (5 500 m²) → `BLOCK_AREA_EDGE`
>      (26 000 m²). Max block length runs 120 → 250 m, and half-width 30 → 54 m.

With:
> Max block area runs `BLOCK_AREA_CORE` (8 000 m² [VERIFY], Amendment 23; was 5 500) →
>      `BLOCK_AREA_EDGE` (26 000 m²). Max block length runs 150 → 250 m, and half-width 40 → 54 m
>      [Amendment 23; was 120 and 30]. Invariant these serve: the median core plot depth (§6.5.1 step 8)
>      is 25–40 m. Tune the constants, not the band.

**§6.5.1 step 6 — Choosing a cut.** After "leaving every piece with street frontage. …" insert a bullet:
> - **Thickness** [Amendment 23]: in the core (g < 0.6), a cut that leaves a piece thinner than
>   2 × `PLOT_DEPTH_MIN_M` (25 m) between opposite frontages is heavily penalised. A piece is
>   measured by the depth of its largest inscribed strip perpendicular to its longest frontage.
>   Such a piece is allowed only when no candidate among the best four avoids it. A cell that is
>   already thinner is not split across its thin direction.

**§6.5.1 step 6 — Edge lanes.** Replace "stops one plot depth (22 m) inside it" with "stops one plot
depth (30 m [VERIFY], Amendment 23) inside it".

#### [C1] §6.5.1 step 7 — Garden belts

Replace:
>    - **Garden belts.** In edge blocks only (g ≥ 0.6): the back of each deep plot, at most
>      `GARDEN_BELT_M` (25 m), becomes one contiguous `yard` lot tagged `garden=1` per block side.
>      Gardens and parks together take `GREEN_SHARE` (3–8%) of the footprint.

With:
>    - **Gardens** [Amendment 23]. There are no garden-belt lots. A plot's back is its own garden
>      tail (step 8). Parks take at most `GREEN_SHARE`'s upper bound (8%) of the footprint, and there is
>      no lower bound. `GARDEN_BELT_M` and `GARDEN_BELT_FRAC` are removed.

#### [C1, C2, C3, C7, C8] §6.5.1 step 8 — replace the whole step

Replace step 8 (from "8. **Plots: full partition** [Amendment 20]." through "- **Re-plot.** Wealth
re-plotting (§6.5.5) runs on the partition.") with:

> 8. **Plots: series strips** [Amendment 23; replaces the Amendment 20 partition]. Idea source: Conzen,
>    *Alnwick* (1960), plot series and burgage plots; spike `spikes/M2/buildings` (it3).
>    - **Street rank.** Each frontage gets a rank:
>      - 1: the main plaza, a main street (role `main` or spine) within 0.4 × R_core [VERIFY] of the
>        market, or quay frontage within 150 m of the main market;
>      - 2: any other `street`-class-or-wider edge, or quay frontage beyond 150 m;
>      - 3: a `lane`;
>      - 4: frontage with g ≥ 0.8, suburb ribbons, and edges outside the outline.
>
>      Shanty plots are rank 4 and `informal=1`.
>    - **Series.** A plot series is one street side of one block, ended at bends over 13° and at block
>      corners. Each series draws a module m in [6, 10] m from stream
>      `[seed, layer, "series", blockId, sideIdx]`. Ranks 1–2 lean toward 7.5–10 m, and ranks 3–4
>      toward 6–7.5 m.
>    - **Plot widths.** Each plot is m × a fraction drawn from {0.75: 10, 1: 38, 1.25: 15, 1.5: 13}
>      (Conzen's Alnwick Table I, renormalised), clamped to [6, 10] m. The last plot absorbs the
>      remainder within [6, 10] m, or the series re-spreads its widths evenly.
>      - A series of length L in (10, 12) m becomes one plot (≤ 12 m), counted as relaxed.
>      - A series shorter than 6 m is no series: its frontage joins the corner plot next to it.
>      - Only amalgamated plots (merchant house, inn, §6.5.5) and corner plots exceed 10 m. Invariant:
>        ≥ 99% of other plots are 6–10 m wide (5.5–12 m hard). No halving below 6 m (a later-era lever).
>      - Informal plots: 4–6 m, no module.
>    - **Strips.** A plot is a convex strip from its frontage piece back into the block.
>      - Each side line runs along the street normal at its boundary point. The local normal is used on
>        curves, relaxed until neighbouring side lines differ by ≤ 8°.
>      - A plot's two sides stay within 15° of parallel. Past that the series ends, and the rest is a
>        corner or residual plot.
>      - Plots are exact polygons: strips are clipped to the block (minus reserves) with the geom2
>        boolean gateway, and there is no raster.
>      - Neighbouring plots share identical vertices on their common side. Snap shared edges after
>        quantisation, so orphan and overlap area are 0 to 0.1 m² per block. INV-L1/L2/L3 hold by
>        construction.
>    - **Depth.**
>      - A strip runs back until it meets the strips of the opposite series. A point belongs to the
>        plot whose street line is nearer, so the mid-line is where opposite series meet and the
>        bisector decides at block corners.
>      - Depth is capped at `PLOT_DEPTH_MAX_M` 40 → 60 m along g.
>      - Where the block is narrower than two plot depths, both sides shrink to the mid-line.
>      - A strip is shortened where its converging sides narrow it below 60% of its frontage.
>    - **Corners** (RESEARCH §4.1). Where two series meet at a block corner, the corner plot takes both
>      frontages, cut by the corner bisector, not by a wedge.
>      - It is tagged `corner=<second frontage edge id>`. Its `frontage` is the higher-rank edge (ties:
>        the longer frontage).
>      - Two touching plots of different series that are both shallow (mean depth < 6.5 m), or a
>        shallow plot and its touching neighbour, merge into one corner plot. The owner is the higher
>        rank, then the longer front.
>    - **V and triangular blocks** (RESEARCH §4 rule 7). Where a block's sides converge past 15°, the
>      apex is one residual plot fronting both streets: a corner plot, or the garden of the corner
>      plot when it is under 6 m deep. Apexes are never a scatter of small plots.
>    - **Remainders.** Land no strip reaches is split among the plots whose backs touch it, never given
>      whole to one. This covers corner triangles behind strips, an irregular middle, and land beyond
>      the depth cap. Each point goes to the plot whose back line is nearest. A remainder never takes
>      street frontage from a strip.
>      Remainder land beyond the depth cap that touches a lane, street, wall-side street or the town
>      wall corridor becomes a croft plot (rank 4, `household=cottage`) fronting it, when it is at least
>      6 m wide there. Otherwise it is split as above.
>    - **Waterfront** [C7].
>      - Wharf plots: plots fronting a quay are rank 1–2 per FR-36. Their household is drawn from the
>        wharf mix (§6.6: merchant house, warehouse, shop house).
>      - Through plots: a block lying between a street and a quay, with depth ≤ 2 × `PLOT_DEPTH_MAX_M`,
>        is cut as one series of through plots. Each runs from the street to the quay, with `frontage`
>        on the street and tag `back=<quay edge id>`, and gets a warehouse at its quay end (§6.6).
>      - Plots never front a bank without a quay. Land between plots and an unquayed bank stays the
>        plots' tail.
>    - **No parcels without a street.** Every plot touches a street, lane, quay or, if informal, a path.
>      There are no `yard` or `open` interior lots in organic towns. `yard` lots remain only for the
>      safety rules (FR-32, FR-33 orchards inside the wall, and unbuildable gardens of §6.6).
>    - **Households.** After the partition, §6.5.5 assigns each plot its household, wealth, storeys
>      and amalgamation.

#### [C11] §6.5.1 step 9 — Served pass and infill

Replace:
> - **Served pass.** The served-street rules below run unchanged, as a safety pass; they are
>      expected to find almost nothing.

With:
> - **Served pass.** The served-street rules below run unchanged, as a safety pass, once: after the
>      last calibration pass and the plot partition (step 8), never inside the calibration loop. Nothing
>      loops between street removal and plot cutting [Amendment 23]. They are expected to find almost
>      nothing.

In the infill sentence, replace:
> cut like step 8 lots of the zone the edge lies in (core or suburb
>    dims),

With:
> cut as step 8 series plots of the edge's rank (strips, 6–10 m module, households per §6.5.5)
>    [Amendment 23],

and replace:
> Infill lots get derived buildings like any lot; infill runs
>    after wealth re-plotting, so they keep zone lot width and are not re-plotted (Step 19b3).

With:
> Infill lots get households and derived buildings like any plot (Step 19b3, Amendment 23).

#### [C2, C3] §6.5.5 Wealth — replace the Re-plotting bullet and the invariant

Replace the bullet starting "- **Re-plotting** [Amendment 6]." (through "poor ≈ 5.5–8 m.") with:

> - **Households** [Amendment 23; replaces re-plotting, Amendments 6 and 20]. Wealth tags are
>   evaluated at each plot's frontage midpoint. Each plot then gets a household type. The draw comes
>   from stream `[seed, layer, "household", lotId]` and is weighted by rank (table below), with these
>   adjustments:
>   - `merchant` only with wealth ≥ `WEALTH_MERCHANT`;
>   - inns and shop houses are weighted ×2 on corner plots;
>   - `smithy` is weighted ×2 within 60 m of a gate or where an approach enters the footprint.
>
>   | rank | shop-house | row-house | workshop | cottage | merchant | inn | smithy | hall-house |
>   |---|---|---|---|---|---|---|---|---|
>   | 1 | 50 | 12 | 8 | 2 | 12 | 4 | 0 | 5 |
>   | 2 | 30 | 28 | 20 | 8 | 4 | 4 | 4 | 0 |
>   | 3 | 12 | 40 | 15 | 25 | 0 | 0 | 2 | 0 |
>   | 4 | 0 | 15 | 10 | 70 | 0 | 0 | 0 | 0 |
>
>   (Spike weights [VERIFY]; the invariant is the frequencies of RESEARCH §3: cottages and row houses
>   are the majority; merchant houses ≈ 5% and inns ≈ 3% of town households.)
> - **Amalgamation.** A type with a minimum frontage (merchant house 10–16 m, inn 12–22 m) takes the
>   next plots of its series until its frontage reaches the minimum, without passing the maximum.
>   The union keeps the first plot's id, and the absorbed plots' ids are not reused. If the minimum
>   cannot be reached, the type falls back to `shop-house`. A courtyard house is a merchant house on a
>   plot of ≥ 600 m² (§6.6).
> - **Uses.**
>   - A household plot has `use: residential`. Shop houses, merchant houses, inns, smithies and hall
>     houses also carry `shop=1`: commercial use is a ground-floor tag, never its own lot in a town.
>   - Civic, religious, market and open lots are assigned after households, as before. Markets and
>     civic sites take 1–3 adjacent plots and merge them.
>   - The non-residential quota counts civic, religious and open lots only.
> - Storeys (core): w < 0.3 → 2; 0.3–0.7 → 2–3; ≥ 0.7 → 3–4. Suburbs: 1–2. Shanty: 1. (unchanged)
> - Invariant: the mean wealth of lots within 0.3 R_core exceeds that beyond 0.7 R_core by ≥ 0.3, and
>   the mean frontage of the top wealth decile is ≥ 1.5 × that of the bottom decile. Amalgamation
>   carries the second part.

(The existing "- Storeys (core): …" and "- Invariant: …" bullets are replaced by the two above;
their text is unchanged except "(amalgamation carries the second part)".)

#### [C4, C5, C7] §6.6 Building derivation

Insert at the top of §6.6, after "Each case below picks its shapes from that stream.":

> - **Households** [Amendment 23] (lots tagged `household=<type>`; idea source: RESEARCH §1–§4 of
>   `spikes/M2/buildings`; Wrocław burgage zones, York and Cheapside building depths). Parts are placed
>   in the plot's own frame: u along the frontage, v inward, using the plot's side lines.
>   - **Street range.** It covers the whole frontage from side line to side line, so neighbours share
>     party walls, at the type's depth `sd`.
>     - Exception, a gap passage at one side: foot 1.5 m or cart 2.6–3.8 m. Only on rank 3–4 plots
>       (50% of types with a passage) or on 6% of wide rank 1–2 plots.
>     - Rank 1–2 types with a passage get a pend instead: a passage through the ground floor, no gap
>       in the footprint, recorded as tag `pend=1` on the building.
>   - **Rear wing.** Width 3–5 m (type table), attached to the back of the street range along one side
>     line, away from a corner end. Its length is solved from the rank cover target below, capped at a
>     total depth of 20 m and 0.66 of plot depth. Both sides are tried.
>   - **Outbuildings.** A shed or workshop against a side or rear boundary, abutting the wing's end
>     where there is one, never floating.
>   - **Tail.** On rank 1–3 plots the back 30% of plot depth stays open (RESEARCH §1 rule 5).
>   - **Corner house.** A corner plot places an L first: the main range on its frontage and a return
>     range of the same depth on its `corner` frontage, meeting at the corner. On the second frontage
>     beyond the return range, a part longer than 12 m gets a side-street house (`row-house`). An
>     empty building corner on a rank 1–3 corner plot is a defect (§13 Households).
>   - **Shallow plots.** A plot shallower than its type needs (`sd` > 0.62 × depth) takes `row-house`
>     (depth ≥ 6.5 m) or `cottage`. The street range is at least 4 m deep. Below that the plot is
>     unbuildable (Unbuildable lots).
>   - **Waterfront.** A through plot (tag `back`) gets a warehouse range (`warehouse`, 6–8 m deep, full
>     width less a 2.6 m cart passage) on its quay end, gable or long side to the quay. A wharf plot's
>     merchant house faces the quay with a warehouse wing behind it.
>   - **Shapes.** Every part is a rectangle, or an L or T composite of rectangles. Where the frontage
>     curves (chord turn > 5° across the plot), a street range may be a quadrilateral whose sides
>     taper by ≤ 10°. No other non-rectangular footprints. Short side ≥ 3 m, except sheds under 20 m².
>     Aspect ≤ 5, except named long types (inn wing, almshouse row, warehouse range). The Shape rule
>     below holds.
>   - **Types** (medieval–17th c., RESEARCH §3; m = metres, "—" = none):
>
>     | type | street range depth | wing w × len | passage | shop | notes |
>     |---|---|---|---|---|---|
>     | cottage | 4–6 | — | — | no | shed 3×3 optional |
>     | row-house | 6–8 | 3 × 3–5 (outshut, optional) | foot (rank 3–4) | no | |
>     | shop-house | 6–9 | 4–5 × 5–10 | 2.2 if F ≥ 8 | yes | |
>     | hall-house | 4.5–5.5 shop + hall | 6–7.5 × 10–12 (hall end-on) | 2.2 if F ≥ 8 | yes | rank 1 |
>     | workshop | 5–7 | 4–5 × 7–9 | 2.0 if F ≥ 7 | no | |
>     | smithy | 6–8 | 3.5–4.5 × 4–6 | 2.0 if F ≥ 7 | yes | |
>     | merchant | 8–10 | 6–7 × 10–13, or warehouse | cart 3.0 (pend) | yes | F 10–16, amalgamated |
>     | inn | 9 | galleried wing 5–6 × 12–20 + barn | carriage arch 3–3.5 (pend) | yes | F 12–22, amalgamated, yard 8–12 wide |
>     | warehouse | 6–8 | — | cart 2.6 | no | quay end of through plots; wharf mix |
>
>     Wharf mix (quay frontage): merchant 40, warehouse 30, shop-house 30 [VERIFY].
>   - **Courtyard house.** A merchant house on a plot ≥ 600 m² builds front, two side and rear ranges
>     round a court of ≥ 25% of the enclosed area (as the Amendment 4 rule).
>   - **Cover targets per rank** (solved per plot, tuning [VERIFY]): rank 1–2 40–52%, rank 3 33–42%,
>     rank 4 17–28%. These serve the Built cover band below. Tune them, not the band.
>   - **Building `use`**: `house` (street range, L corner house, side-street house), `wing`,
>     `outbuilding`, `warehouse`, `inn-wing`, `barn`. The renderer reads the household from the lot's
>     tag.
>   - Lots without a `household` tag (villages, M3a planned layers, untagged lots) use the cases
>     below, unchanged.

Replace the **Built cover** bullet:
> - **Built cover** [Amendments 12, 21]: over core districts, building footprints cover 45–60% of block
>   area (median over 5 seeds of `town`, `walled-town`, `city`); over suburb districts
>   25–40%. These ranges are the invariant the constants above serve; tune the constants, not the
>   ranges.

With:
> - **Built cover** [Amendments 12, 21, 23]: for the M2 layer (era to 1800: burgage-cycle phases 1–2
>   and 17th-c. repletion), building footprints cover 35–50% of block area over core districts and
>   20–35% over suburb districts (median over 5 seeds of `town`, `walled-town`, `city`). These ranges
>   are the invariant the constants above serve; tune the constants, not the ranges. Amendment 21's
>   45–60% / 25–40% was measured on today's footprints; it is the reference for later era layers
>   (repletion and climax, M3), not for M2.

(The "Source [Amendment 21]" sentences stay.)

In **Unbuildable lots**, replace "these are exempt from the edge-blocks-only rule for garden belts
(they are not belts) but stay rare" with "these stay rare". Garden belts no longer exist.

#### [C2] §8.1 Conventions

Replace:
>   - lots: `informal=1`, `wealth=<0.00–1.00>` [Amendment 4];

With:
>   - lots: `informal=1`, `wealth=<0.00–1.00>` [Amendment 4]; [Amendment 23] `household=cottage|row-house|shop-house|hall-house|workshop|smithy|merchant|inn|warehouse`,
>     `rank=1|2|3|4` (street rank of its frontage), `corner=<edge id>` (second frontage),
>     `back=<quay edge id>` (through plot), `shop=1` (ground-floor commercial);
>   - buildings: `use` per §6.6 (`house`, `wing`, `outbuilding`, `warehouse`, `inn-wing`, `barn`),
>     tag `pend=1` [Amendment 23];

and append to the Lot `use` sentence: "In organic towns `commercial` is not used. Commercial use is
the `shop=1` tag on a residential plot [Amendment 23]."

#### [C1, C2] §8.2 Size model

Replace row "non-residential share | 12% of lots | civic, religious and commercial lots exist but are a
minority" with:
> | non-residential share | 12% of lots in villages; in towns 4% [VERIFY] (civic, religious, open; shops are `shop=1` on residential plots) [Amendment 23] | civic and religious lots exist but are a minority |

Replace in "built-area estimate": "mean lot area at the base width (`LOT_DIMS`), since re-plotting
conserves area [Amendment 6]" with "mean lot area from `LOT_DIMS` (core: mean series plot width ≈ 8 m
× core depth 25–40 m) [Amendments 6, 23]".

#### [C5, C1, C2, C7, C9] §13 Success Criteria

Replace:
> - Built cover [Amendments 12, 21]: §6.6's ranges hold (5 seeds of `town`, `walled-town`, `city`);

With:
> - Built cover [Amendments 12, 21, 23]: §6.6's ranges (core 35–50%, suburb 20–35%) hold (5 seeds of `town`, `walled-town`, `city`);

Append after the Wealth bullet:
> - Households [Amendment 23] (`town`, `walled-town`, `port-town`, `city`; 5 seeds in the test, 20 in
>   the sweep):
>   - plot widths: ≥ 99% of non-amalgamated, non-corner, formal plots are 6–10 m;
>   - no `yard`/`open` lot without a landmark inside core blocks, beyond unbuildable gardens ≤ 1% of
>     core lot area;
>   - median core plot depth 25–40 m;
>   - largest fan angle between a plot's sides ≤ 15°;
>   - built frontage ≥ 90% on every rank 1–3 street: the share of frontage within 0.8 m of a building
>     of the fronting plot;
>   - rear wings on ≥ 85% of wing-eligible plots (type has a wing, F ≥ 5.5 m, depth for ≥ 3.4 m of wing
>     under the 0.66 D cap);
>   - ≥ 90% of rank 1–3 corner plots have a building within 1 m of their corner point;
>   - every footprint is a rectangle or an L/T of rectangles, or a ≤ 10° taper on a curved frontage;
>   - every informal plot touches a street or path;
>   - port-town: ≥ 1 through plot with a warehouse and ≥ 1 wharf merchant house.
>
>   The test reports each number per seed and asserts it exercised corner, amalgamated, through and
>   shallow-retyped plots.

In "**Concrete**", Step 10's kind check (walled → wall + ≥ 2 gates) is unchanged and binding [C9].

#### [C10] FR-82 (gallery)

Append to FR-82:
> [Amendment 23] The gallery legend lists building types by household. Each household has its own
> hue; wings, outbuildings and warehouses of a household are drawn as a darker shade of its house,
> never in a fallback grey. Gallery zooms (~150 m across) are taken for a town core, a city core, a
> city waterfront and a port-town quay, at the same scale in every pane.

## 3. Impact Table

#### [C1] plot partition

| Consumer | Disposition | New text or reason |
|---|---|---|
| §2 item 9 | UPDATE | patched |
| FR-21 base-plot equivalents | UPDATE | patched; LOT_DIMS core width = mean series width |
| FR-32 interior remainder / re-plot sentences | UPDATE | patched |
| FR-32 safety rules (freed land, gardens, orchards) | UNAFFECTED | still the safety net for later passes (served, markets, civic merges) |
| FR-33 orchards inside wall | UNAFFECTED | land between outermost plots and the wall is not a block; rule still applies |
| §6.5.1 step 7 garden belts | UPDATE | retired (patched) |
| §6.5.1 step 8 | UPDATE | replaced |
| §6.5.1 step 9 calibration | UNAFFECTED | it counts base-plot equivalents (FR-21 patched); bigger plots → it bisects A_core as before |
| §6.5.1 step 9 block conservation | UNAFFECTED | the partition still covers every block |
| §6.5.1 step 9 infill | UPDATE | series plots (patched) |
| §6.5.4 secondary markets (take one frontage run of lots) | UNAFFECTED | they merge plots, the plot shape doesn't matter |
| §6.5.6 civic (1–3 adjacent lots) | UNAFFECTED | as above |
| INV-L1/L2/L3 | UNAFFECTED | held by construction with snapped shared edges (step 8) |
| INV-T1 holes | UNAFFECTED | tails are lots, so they are covered |
| INV-T3 districted land | UNAFFECTED | districts hug lot unions |
| §6.6 Unbuildable lots (garden-belt wording) | UPDATE | patched |
| §13 Shape compactness | UNAFFECTED | measured on the lot union, which equals the block union |
| §13 Households | UPDATE | new criterion |
| tuning GARDEN_BELT_M/FRAC, PLOT_W_*, LOT_REL_AREA | UPDATE | removed or replaced by series constants (card 29b) |
| landfirst-plots.test belt rule | UPDATE | card 29b |

#### [C2] households / tags

| Consumer | Disposition | New text or reason |
|---|---|---|
| §8.1 tags, lot uses | UPDATE | patched |
| §8.2 non-residential share | UPDATE | patched |
| C.8.4 Lot `use` list (M1, restated) | UNAFFECTED | `use` is an open string; `commercial` is still valid elsewhere |
| M1 `deriveBuildings` signature, BuildingShape | UNAFFECTED | `use` field already exists; tags read from the lot |
| culture profiles §6.8 | UNAFFECTED | household weights live in tuning, not in the profile (OQ-2 later) |
| FR-82 legend (use palette incl. commercial) | UPDATE | the legend by household (C10); `commercial` lot fill stays for non-town |
| civic quota assignment | UPDATE | §6.5.5 Uses (patched) |

#### [C3] re-plot retired

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.5 Re-plotting | UPDATE | replaced by Households and Amalgamation |
| §6.5.5 invariants | UPDATE | kept, carried by amalgamation |
| FR-41 | UPDATE | patched |
| §2 item 13 | UPDATE | patched |
| §13 Wealth (≥ 1 courtyard house in the city) | UNAFFECTED | a merchant house on ≥ 600 m²; bigger blocks give 12–16 m × 40–60 m amalgamated plots |
| FR-32 "re-plotting" in the removal list | UPDATE | "amalgamation" |
| replot.ts (code) and Steps 17c3, 17f3, 28e5a, 28f3, 28f5b (done) | UPDATE | the code is removed by card 29c; the done cards stay as history |
| customhouse via re-plot (28f5b) | UPDATE | civic quay site takes wharf plots (merging 1–3); card 29e |

#### [C4] buildings

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-40 | UPDATE | patched |
| §6.6 cases for untagged lots | UNAFFECTED | kept for villages, M3a and untagged lots |
| §6.6 Shape rule, canHostBuilding | UNAFFECTED | still binding; household parts are rectangles, so they pass |
| §6.6 Properties (inside lot, no overlap, ≥ 12 m², quantized) | UNAFFECTED | binding; sheds < 12 m² are not emitted |
| village cross/well clearance (28r) | UNAFFECTED | villages are untagged |
| M3a C6 | UPDATE | Downstream (§7) |

#### [C5] cover band

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.6 Built cover | UPDATE | patched |
| §13 Built cover | UPDATE | patched |
| built-cover.test | UPDATE | card 29i |
| REAR_WING_P / BACKHOUSE_P (tuned up in 28q to reach 45%) | UNAFFECTED | they serve untagged lots only now |
| M3a C6 cover text; M3a's own §6.5 bands | UPDATE / UNAFFECTED | C6 restatement updated; M3a's planned bands are its own |

#### [C6] blocks

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 6 constants, edge lanes | UPDATE | patched |
| §13 Street net (degree, angles, plaza mains) | UNAFFECTED | split rules unchanged; fewer cuts |
| INV-T1 (25 m) | UNAFFECTED | every block is lots; a 80 m block's interior is plot tails |
| §13 Performance (city < 25 s) | UNAFFECTED (verify) | exact clipping per strip cost 16 s per city in the spike; card 29b must measure; see the invariant ledger |
| the land-first gallery look (Alexey: "perfect") | UPDATE | accepted by Alexey 2026-12-09 ("bigger core blocks"); re-judged at cp6 |

#### [C7] waterfront

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-36 | UPDATE | patched |
| §6.5.5 wealth +0.10 waterfront of a port | UNAFFECTED | still applies |
| civic `quay` site (customhouse) | UPDATE | takes wharf plots; card 29e |
| §13 Households port numbers | UPDATE | new |
| town.test "quay edges" | UNAFFECTED | quays still have fronting lots |

#### [C8] shanty

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-37 | UPDATE | patched |
| §6.3 / §6.5.1 step 4 tracks rule (no path into nowhere) | UNAFFECTED | a shanty path ends at shanty plots, which are its destination |
| served-street pass | UNAFFECTED | paths with fronting informal lots are served |

#### [C9] gates

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-33 | UPDATE | patched |
| §6.5.1 step 4 Tracks | UNAFFECTED | track cut back to the outline; the main inside still reaches the wall |
| INV-C1 | UNAFFECTED | a gate at a street crossing |
| town.test / city.test gates ≥ 2 (restored at b7d4972) | UNAFFECTED | now backed by the rule |

#### [C10] legend — additive; card 29h. [C11] clarification — §6.5.1 step 9 patched; no code changes expected (card 29c checks it).

## 4. Contradiction Check

1. **Re-plot widths (lerp 5.5–20 m) ↔ module rule (6–10 m).** CONFLICT. Resolved [C3]: re-plotting
   is retired, and amalgamation is the only path above 10 m. The wealth frontage-decile invariant
   then depends on amalgamation. With merchant houses ≈ 5% and inns ≈ 3% at 12–22 m, the top decile
   averages ~13 m against a bottom decile of ~6 m, so it holds [VERIFY in 29c].
2. **§6.6 cover 45–60% ↔ open burgage tail (back 30% open) and medieval types.** CONFLICT. Resolved
   [C5]: the band is 35–50% for the M2 era.
3. **Garden belts (`yard` lots in edge blocks) ↔ "no interior parcels".** CONFLICT. Resolved [C1]:
   belts are retired, and unbuildable gardens stay as the only core yard lots (≤ 1%).
4. **Tracks rule (no track into nowhere) ↔ ≥ 2 gates.** CONFLICT (walled-town s16). Resolved [C9]:
   the field main inside the wall reaches the wall and its gate. The track outside is still cut, so
   no path leads into nowhere. The gate opens onto the fields.

Paired, verified OK:
- household tags (producer: layers §6.5.5) ↔ derivation (consumer: core §6.6). Both use
  `household`, `rank`, `corner`, `back` and `shop`, and an untagged lot falls back to the old cases.
- FR-21 count ↔ amalgamation: an amalgamated plot counts as its frontage ÷ mean width, so the
  count is conserved.
- Served pass ↔ partition: one pass, after the partition.

## 5. Invariant Ledger

| Value | Invariant | Number | Verify? |
|---|---|---|---|
| series module m | plots are 6–10 m (Alexey 2026-12-08), rank 1–2 wider | U[6,10], skewed | — |
| Conzen fractions | Alnwick Table I restricted to {0.75–1.5} | 10/38/15/13 | — |
| BLOCK_AREA_CORE, half-width, max length | median core plot depth 25–40 m | 8 000 m², 40 m, 150 m | [VERIFY] 29a |
| PLOT_DEPTH_MIN_M (thickness) | a core piece holds two plot depths | 25 m | [VERIFY] 29a |
| PLOT_DEPTH_MAX_M | research 30–60 m; > 60 only as croft | 40 → 60 along g | [VERIFY] 29b |
| edge-lane stop | one plot depth | 30 m | [VERIFY] 29a |
| neighbour normal relax, fan | strips near-parallel, fan ≤ 15° (RESEARCH §4 rule 6) | 8°, 15° | — |
| household weights | RESEARCH §3 frequencies (merchant ≈ 5%, inn ≈ 3%, cottage + row > 50%) | table | [VERIFY] 29c |
| rank cover targets | core 35–50%, suburb 20–35% | 40–52 / 33–42 / 17–28 | [VERIFY] 29d |
| tail open | back 30% of rank 1–3 plots (RESEARCH §1) | 30% | — |
| taper | rectangular buildings; curved streets only | ≤ 10° | — |
| non-residential share (towns) | civic + religious + open a small minority | 4% | [VERIFY] 29c |
| wharf mix | quays read as merchants' and warehouses | 40/30/30 | [VERIFY] 29e |
| city runtime | §13 city < 25 s | — | 29b measures; over budget → report, not trade features |

## 6. Re-issue List

Implementation state: M2 is `amending`; cards up to 28q3 are done (HEAD b7d4972). None of the new
cards' code exists. Spike code: `spikes/M2/buildings/spike.ts` (promoted with this amendment).

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| 29a — Bigger core blocks, thickness rule | NEW | — | C6 |
| 29b — Series strip plots | NEW | — | C1, C8 (geometry), C11 |
| 29c — Households, amalgamation, re-plot retired | NEW | — | C2, C3, C8 (types) |
| 29d — Household buildings in core derive | NEW | — | C4, C5 |
| 29e — Waterfront: wharf and through plots | NEW | — | C7 |
| 29f — Infill, ribbons and shanty paths | NEW | — | C1 (infill), C8 |
| 29g — Walled towns keep ≥ 2 gates | NEW | — | C9 |
| 29h — Gallery legend by household; zooms | NEW | — | C10 |
| 29i — Households test, cover test, culture pins | NEW | — | C5, §13 |
| 29j — 20-seed sweeps and gallery cp6 | NEW (orchestrator) | — | all |

**Step 29a — Bigger core blocks, thickness rule.**  model: sonnet · parallel-ok: no · depends: Step 28q3 · Amendment 23 (C6)
Goal: core blocks are big enough for 25–40 m plots on both sides; the street net criteria still hold.
Read: §6.5.1 step 6 (all), step 9 (Calibration), §13 (Street net, Shape)
Files: packages/layers/src/shared/landfirst/split.ts, src/tuning.ts, test/landfirst.test.ts, test/culture.test.ts (pins only)
Do:
- BLOCK_AREA_CORE 8 000, half-width 40 → 54, length 150 → 250, edge-lane stop 30 m; thickness penalty per step 6 (PLOT_DEPTH_MIN_M 25 in tuning.ts with its invariant).
- Probe (script under packages/layers/scripts/, untracked): per seed, core block count, median block thickness (inscribed strip depth), share of core pieces thinner than 50 m; town s0–s2, city s0. Report before/after.
- The plots are still today's partition (29b replaces it). Don't tune plots here.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test and streetnet.test at 3 seeds pass; town s1 and city s0 validate clean; FR-21 lot count within ±10% on town/city s0–s2; probe numbers in the progress entry; culture re-pin and list.
Out of scope: plot partition; buildings; M3a code.

**Step 29b — Series strip plots.**  model: opus · parallel-ok: no · depends: Step 29a · Amendment 23 (C1, C8, C11)
Goal: every organic-town block is cut into series strip plots per §6.5.1 step 8, exactly (orphan and overlap 0 to the 0.1 m grid), with no interior yard lots.
Read: §6.5.1 steps 7–9, FR-21, FR-32, §7.4 (INV-L1/L2/L3, INV-T1), §13 (Households, Performance); spike `spikes/M2/buildings/spike.ts` (strips, mid-line ownership, corners; reuse what fits, rewrite fresh with a provenance header)
Files: packages/layers/src/shared/landfirst/{plots,reserves,calibrate,wire}.ts, src/shared/assemble.ts (only for yard/belt emission), src/tuning.ts, test/landfirst-plots.test.ts, test/culture.test.ts (pins only), PROVENANCE.md
Do:
- Street rank; series; module × fraction widths (stream per step 8); strips with relaxed normals; ownership by nearest street line; depth cap; corners (bisector, `corner=` tag); V apex; remainders split by nearest back line; crofts; snapped shared edges.
- Garden belts removed (GARDEN_BELT_M/FRAC gone); parks cap only. Emit `rank` on every plot. Households are 29c: emit plots with `use: residential` and no household tag yet.
- Informal plots: 4–6 m, may front a path (29f builds the paths; here, accept a path frontage where one exists).
- Served pass: confirm it runs once after the partition (§6.5.1 step 9); if it does not, make it so.
- Measure city s0 runtime before/after (median of 3). Over 25 s: report the phase split; don't trade features.
- landfirst-plots.test: orphan/overlap per block ≤ 0.1 m² × vertices; no core yard beyond unbuildable ≤ 1%; fan ≤ 15°; ≥ 99% plot widths 6–10 m (non-corner, non-informal); asserts it exercised corner plots, V apices, crofts and remainder splits.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test and landfirst.test at 3 seeds (split by preset under timeout 115, or hand back the command); town s1, city s0, walled-town s0, port-town s0 validate clean alone; city s0 runtime reported; culture re-pin and list.
Out of scope: household types and buildings (29c, 29d); quays (29e); infill and shanty paths (29f); M3a code.

**Step 29c — Households, amalgamation; re-plot retired.**  model: sonnet · parallel-ok: no · depends: Step 29b · Amendment 23 (C2, C3, C8)
Goal: every town residential plot carries `household`, `rank`, `wealth`, storeys and `shop=1` where due; merchant houses and inns amalgamate; replot.ts is gone; §6.5.5's invariants hold.
Read: §6.5.5 (all), §6.5.4, §6.5.6, FR-21, FR-35, FR-41, §8.1, §8.2, §13 (Wealth, Households)
Files: packages/layers/src/shared/{replot (delete),town,civic,markets,lots,assemble}.ts, src/shared/landfirst/{plots,wire}.ts, src/size/model.ts, src/tuning.ts, test/wealth.test.ts, test/size.test.ts, test/culture.test.ts (pins only)
Do:
- Household draw per §6.5.5 table and stream; amalgamation (merchant 10–16 m, inn 12–22 m; fallback shop-house); courtyard eligibility; `shop=1`; no `commercial` lots in towns; non-residential quota civic/religious/open 4%.
- Remove replot.ts and its call sites; markets and civic merge 1–3 plots as before; customhouse quay site (29e refines).
- FR-21 counting with LOT_DIMS core width = mean series width; size model built-area estimate per §8.2.
- wealth.test: frontage deciles and core/edge wealth gap; city ≥ 1 courtyard house; type frequencies reported (merchant, inn shares) and asserted non-zero.
Done-check: typecheck rc 0; detlint rc 0; wealth.test, size.test, landfirst.test at 3 seeds pass; town s1 and city s0 validate clean; household counts per type in the progress entry; culture re-pin and list.
Out of scope: building shapes (29d); quays (29e).

**Step 29d — Household buildings in core derive.**  model: sonnet · parallel-ok: no · depends: Step 29c · Amendment 23 (C4, C5)
Goal: household-tagged lots derive §6.6 household buildings; untagged lots are byte-identical to before.
Read: §6.6 (Households, Built cover, Shape, Properties, Unbuildable lots), FR-40, §8.1
Files: packages/core/src/derive/{buildings,rules}.ts (new households.ts allowed), packages/core/test/derive.test.ts, packages/layers/test/built-cover.test.ts, packages/layers/test/unbuildable.test.ts, test/culture.test.ts (pins only), PROVENANCE.md
Do:
- Plot frame from the lot and its frontage edge; street range across the frontage (rect, or ≤ 10° taper on curved frontage); pend/gap passages; wing (both sides tried); outbuildings abutting; tail open; L corner house with return range and side-street house; shallow retyping; inn and merchant/courtyard; Building `use` values and `pend=1`.
- canHostBuilding understands household lots (a cottage of ≥ 4 m depth fits).
- derive.test: property test over strip, corner and curved lots asserting rect/L/T or ≤ 10° taper, short side ≥ 3 m (sheds < 20 m² excepted), aspect ≤ 5 (named types excepted), inside lot, no overlaps; untagged-lot hash unchanged (derive-planned.test passes untouched).
- built-cover.test: band core 35–50%, suburb 20–35%; report medians before/after.
Done-check: typecheck rc 0; detlint rc 0; derive.test, derive-planned.test, built-cover.test (5 seeds), unbuildable.test pass; town s1, city s0 validate clean; wing share and built frontage on rank 1–3 for town s1 and city s0 in the progress entry; one rendered zoom of town s1 core; culture re-pin and list.
Out of scope: plot geometry; warehouses on through plots (29e); renderer (29h); M3a cases.

**Step 29e — Waterfront: wharf and through plots.**  model: sonnet · parallel-ok: no · depends: Step 29d · Amendment 23 (C7)
Goal: port quays are lined with merchant houses and warehouses; blocks between a street and a quay are through plots with warehouses at the quay end.
Read: FR-36, §6.5.1 step 8 (Waterfront, Street rank), §6.5.5 (Households), §6.5.6 (`quay` site), §6.6 (Households: Waterfront, Types), §13 (Households)
Files: packages/layers/src/shared/landfirst/plots.ts, src/shared/{quays,civic}.ts, packages/core/src/derive/ (warehouse part only), src/tuning.ts, test/town.test.ts (port checks), test/civic.test.ts, test/culture.test.ts (pins only)
Do:
- Quay rank 1/2 by distance; wharf mix; through-plot series with `back=` tag; warehouse range at the quay end; customhouse takes 1–3 wharf plots.
- town.test port-town: ≥ 1 through plot with a warehouse and ≥ 1 wharf merchant house over 3 seeds; quay edges still fronted.
Done-check: typecheck rc 0; detlint rc 0; town.test (port parts) and civic.test at 3 seeds pass; port-town s0, s15 and city s0 validate clean; culture re-pin and list.
Out of scope: harbour basin geometry; quay siting.

**Step 29f — Infill, ribbons and shanty paths.**  model: sonnet · parallel-ok: no · depends: Step 29c · Amendment 23 (C1 infill, C8)
Goal: infill and suburb ribbons are series plots with households; every informal plot fronts a street or a path.
Read: §6.5.1 step 9 (Suburb ribbons, Served pass incl. Infill), FR-37, §6.5.1 step 8 (Series, Strips), §6.5.5 (Households)
Files: packages/layers/src/shared/{infill,town}.ts, src/shared/landfirst/{plots,calibrate}.ts, src/tuning.ts, test/landfirst.test.ts, test/city.test.ts (shanty checks), test/culture.test.ts (pins only)
Do:
- Infill cuts series strips of the edge's rank; ribbons are rank 4 series.
- Shanty: lay `path` edges (≥ 1.5 m) through informal land so each informal plot (4–6 m, `cottage`) touches a street or path; paths end at plots (tracks rule holds).
- Test: no informal plot without a street/path; asserts it exercised a shanty path on city seeds.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test and city.test at 3 seeds; city s0 and town s0 validate clean; FR-21 within band; culture re-pin and list.
Out of scope: core plots; buildings.

**Step 29g — Walled towns keep ≥ 2 gates.**  model: sonnet · parallel-ok: yes · depends: Step 29a · Amendment 23 (C9)
Goal: every walled town has ≥ 2 gates; each field main reaches the wall at a gate even when its track is cut back.
Read: FR-33 (incl. Amendment 23), §6.5.1 step 4 (Field mains, Tracks), INV-C1
Files: packages/layers/src/shared/{walls,town}.ts, src/shared/landfirst/mains.ts, test/town.test.ts, test/city.test.ts, test/culture.test.ts (pins only)
Do:
- Extend a cut-back field main from the outline to the wall and put a gate there; the track rule still cuts what lies outside.
- town.test/city.test "gates ≥ 2" stay; add a check that every field main of a walled town ends at a gate, asserting it exercised a cut-back main (walled-town s16).
Done-check: typecheck rc 0; detlint rc 0; walled-town s16 and s0, city s0 validate clean and pass the gate checks; town.test at 3 seeds; culture re-pin and list.
Out of scope: wall line; plots.

**Step 29h — Gallery legend by household; zooms.**  model: sonnet · parallel-ok: yes · depends: Step 29d · Amendment 23 (C10)
Goal: gallery images show building types by household with wings in a darker shade, a legend, and core/water/port zooms.
Read: FR-82 (incl. Amendments 22, 23), §6.6 (Building `use`), §8.1 (lot tags)
Files: packages/layers/scripts/{debug-svg,gallery}.ts, .github/workflows/gallery.yml (only if zoom args are needed)
Do:
- Household hues (pairwise ΔE ≥ 15, also vs lot fills and block background, asserted at start as in 28s); wing/outbuilding/warehouse = the same hue darker; legend entries per household present in the image.
- Zooms ~150 m: town core, city core, city waterfront, port-town quay; same scale in each pane.
Done-check: typecheck rc 0; detlint rc 0; render town s1 and port-town s0 with zooms once each and check visually (one PNG each).
Out of scope: generator code; M4 renderer.

**Step 29i — Households test; cover test; culture pins.**  model: sonnet · parallel-ok: no · depends: Steps 29e, 29f, 29g, 29h · Amendment 23 (§13)
Goal: the §13 Households criterion and the new cover band are tested on every town preset, and the sweep is green at 3 seeds.
Read: §13 (Built cover, Households, Wealth), §6.6 (Households), §6.5.1 step 8
Files: packages/layers/test/households.test.ts (new), test/sweep.ts (wire the new kind checks), test/built-cover.test.ts, test/culture.test.ts (pins only)
Do:
- households.test per §13 (town, walled-town, port-town, city; 5 seeds), each number reported per seed, asserting exercised corner, amalgamated, through and shallow-retyped plots.
- Run every town/city sweep at 3 seeds (BURGWRIGHT_SWEEP_SEEDS=3) and the M3a 3-seed sweeps (shared code changed); fix only test wiring here, and report real regressions with seeds.
Done-check: typecheck rc 0; detlint rc 0; households.test, built-cover.test pass; 3-seed sweeps listed with results; culture pins current.
Out of scope: generator changes (report them).

**Step 29j — 20-seed sweeps and gallery cp6.**  orchestrator (no agent): push, CI 20-seed sweep (`sweep.yml`, seeds 20), compare red lists with CI 48094236660 (parked reds: confluence ≥ 2 crossings, port s19 dead end, town s0 frontage deciles, M3a baroque s1); gallery (`gallery.yml`, set m2, seeds s0,s1,s2) for Alexey's review (checkpoint cp6).

## 7. Downstream Contracts

**M3a-planned-extension.md — C4 (from M2 FR-32)**
In C4, replace "Lots come from block subdivision along frontage: strips perpendicular to the frontage edge,
  then an interior remainder as `yard`/`open` lots, each with a valid `frontage`." with the patched FR-32
sentence ([C1] above), and replace "Lots are cut at the base width; their final frontage width comes from
wealth re-plotting after selection (§6.5.5). The depth rule is unchanged. [Amendments 4, 6]" with "In
organic towns lots are cut as series plots (M2 §6.5.1 step 8) and are not re-plotted; wealth picks the
household type and amalgamation (M2 §6.5.5) [M2 Amendment 23]. The depth rule is unchanged." In the
removal list, "re-plotting" → "amalgamation".

**M3a-planned-extension.md — C6 (from M2 §6.6)**
Insert before "- **Narrow town lot**": "- **Households** [M2 Amendment 23]: M2 town lots tagged
`household=<type>` derive household buildings (street range on the full frontage, attached wing,
outbuildings, open tail, L corner houses); lots without the tag, including every M3a planned lot, use the
cases below, unchanged." Replace the Built cover bullet's first sentence with: "**Built cover** [M2
Amendments 12, 21, 23]: for the M2 layer, core districts 35–50% and suburb districts 20–35% (median over
5 seeds of `town`, `walled-town`, `city`); Amendment 21's measured 45–60% / 25–40% (today's footprints)
is the reference for later era layers."

**M3a-planned-extension.md — C8 (from M2 §8)**
Replace the lots tag line and the Lot `use` sentence and the non-residential and built-area rows with
the patched §8.1/§8.2 text ([C2], [C1] above).

Affects M3a cards: none. Planned lots are untagged, so their derivation is unchanged. M3a reads the
old town as built land, and the `orchard=1` rule is unchanged. M3a's 3-seed sweeps are run in 29i
because the change touches shared code.

## 8. Open Questions

1. (non-blocking) Household weights and the town non-residential share (4%) are spike values
   [VERIFY]. 29c reports type frequencies; Alexey judges them at cp6.
2. (non-blocking) City runtime: if exact strip clipping takes the city over 25 s, 29b stops and
   reports the phase split. Alexey decides then between optimisation (a fix card) and relaxing
   §13.
