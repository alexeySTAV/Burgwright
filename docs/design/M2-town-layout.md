# Burgwright M2 — Town layout

Part of the M2 design doc. File map: `M2-water-organic-village.md`. Section numbers are the doc's own.

### Town strategies (Step 6)
- FR-50 [REQUIRED] — `organic.streets` (kind `organic`) implements §6.5.1 (land-first since Amendment 20). It has its own seed-gallery review checkpoint (CP-M2a).
- FR-51 — removed by Amendment 19 (`organic.wards` and its presets are deleted; CP-M3a3 found its
  output unacceptable).

### 6.5 Strategies

#### 6.5.1 `organic.streets` — land-first [Amendment 20]
1. **Plan.** The size model gives the target lot count N and the growth radius R (from the built-area
   estimate).
2. **Market site.** [Amendment 19] With `castleSite` resolved to `central`, the citadel is reserved
   first and the market is sited at its gate per FR-34; the rule below applies otherwise. Choose the point that minimizes the sum of distances to the approach routes,
   subject to slope < 5%, dry land, at least 30 m from water, and (for ports) at most 150 m from a
   quayable bank. If no grid point qualifies, a second pass searches the same extent on a grid of
   step ≤ 50 m; the first pass is unchanged, so every output that found a market before is identical.
   [Amendment 11] Reserve the plaza polygon (a convex shape of clamp(0.9·P, 1 500, 12 000) m²,
   step 7 [Amendment 27]) and the citadel footprint.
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
   - **Quay strip** [Amendment 27; ratifies Step 30k2]. For ports, the footprint is widened by
     `QUAY_STRIP_M` (32 m [VERIFY]: one rank 1 plot depth aim) along every quay, minus water, before
     mains, split and blocks. Invariant: every quay edge fronts at least one block, so FR-36's
     wharf and through plots exist on every seed.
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
     at least `MARKET_ROW_M` (50 m [Amendment 27]) from it.
   - **Tracks** [Amendment 22]. A path exists because people walk it to somewhere. A field main
     continues outside the outline as a track (class `path`) of 100–200 m only if it ends at a
     destination: a village or farm lot (fields, when a fields layer exists, §11). An approach
     route or the frame is not a destination. Otherwise the track is cut back to the outline, so no
     path leads into nowhere and none runs to the frame.
   - **Spines.** Main-street spines (§6.5.7) are added after step 6.

5. **Walls, gates, citadel, quays, crossings** (FR-31…36). The wall ring follows FR-33, drawn from
   the footprint.

5b. **Attractor sites** [Amendment 24]. After walls, gates, quays and crossings, and before the
   split, every attractor that is a site (§6.5.8 registry, column "placed in") is fixed. All
   sites lie on mains, quays or the plaza boundary, because no other street exists yet.
   - **Secondary markets** (§6.5.4): each reserves an irregular convex polygon of 600–3 000 m²
     [Amendment 27] (scaled by P like the plaza), fronting a main at its site, 40–420 m from the
     main market (RF §7). The split treats it like the plaza.
   - **Civic sites** (§6.5.6): each civic rule that fires gets a site point on a frontage of its
     site kind. Points are ≥ 25 m apart. Nothing is reserved yet; the point is claimed after the
     partition (step 10).
   - **Noxious trades** (§6.8 `noxious`): each kind that fires gets a site point: on the
     downstream bank where the river leaves the town outline (within 80 m inside it, on the
     frontage of the nearest main or quay), or, without a river or for `site: gate`, on the
     street just inside a gate (unwalled: where an approach enters the footprint). Kinds of one
     town may share a site area; their points are ≥ 30 m apart.
   - **Quay head** (ports): the street node where the main street nearest the market meets a
     quay.
   - Every source entity gets the tag `attractor=<type>` (§8.1) when it is emitted, so
     `landValueFromModel` (§6.5.8) finds it. A site that finds no place is skipped and logged at
     INFO, as a civic rule is today.

   - **Strip floor** [Amendment 27] (RF §6.1, R4–R5: blocks along main streets are median 65 m
     thick, P25 43 m). Wherever plots will front a main (role `main`/spine) or the plaza, the land
     between that frontage and the next street, reserve edge, wall corridor or outline, measured
     along the frontage normal, is ≥ `STRIP_MIN_M` (45 m; aim 55–90 m). Every reserve placed from
     step 2 on (back lane, secondary markets, churchyards, parks, the castle ring lane) either
     fronts the main itself or keeps its edge ≥ `STRIP_MIN_M` from the main's frontage; a site that
     cannot is moved along its candidate list, and logged at INFO when none fits.
6. **Blocks: recursive split** [Amendment 20].
   - **What gets split.** The footprint minus streets, water, plaza, secondary-market reserves (step 5b) and reserves
     (step 7) forms cells. Each cell larger than its maximum block area, or longer than its maximum block length,
     is split by a new street.
   - **Density gradient.** Let g = smoothstep of d / R_core over the range 0.3 → 0.95, with d the
     distance to the plaza. Max block area runs `BLOCK_AREA_CORE` (8 000 m² [VERIFY], Amendment 23; was 5 500) →
     `BLOCK_AREA_EDGE` (26 000 m²). Max block length runs 150 → 250 m, and half-width 30 → 45 m
     [VERIFY; Amendment 25; was 40 → 54]. Invariant these serve: the median core plot depth (§6.5.1
     step 8) is 20–30 m (BR §4.2: D 20–30 in dense cores, blocks 40–60 m). Tune the constants, not
     the band. Coupling: block width ≈ 2 × median D, so `BLOCK_AREA_CORE` ÷ the core block length
     must stay ≥ 40 m. Each cell gets a size
     factor of 0.7–1.4 from stream `[seed, layer, "split", cellId]`.
   - **Direction.** A cut follows an orientation field, then its perpendicular. The field is smooth
     noise blended with the direction to the plaza and the tangent of the nearest main.
   - **Choosing a cut.** Candidates are scored on:
     - ending on a street at both ends, in T-junctions;
     - staying at least `JUNCTION_SPACING_M` (20 m) from other junctions;
     - square ends [Amendment 28]: at each end the cut meets the street it lands on at
       `CUT_ANGLE_MIN_DEG`–(180 − `CUT_ANGLE_MIN_DEG`) (75–105°), measured on the cut's straight end
       segment (the bend profile keeps ends straight). A candidate outside the band is rejected, not
       penalised; within the band, closeness to 90° still scores. If none of the best four passes, the
       next candidates are tried; a cell with no passing candidate stays unsplit, except the
       oversize last resort (a cell over 1.4 × its max area), which takes the candidate closest to 90°
       and counts it in the progress report. Streets followed the plots: the lane leaves the frontage
       square, so block corners on cuts are near-square. Mains, approach routes, the plaza edge and
       quays keep their own angles (§6.6 Corner house handles their oblique corners);
     - leaving every piece with street frontage. A cut that leaves a piece with none is rejected,
       and the next of the best four is tried.
     - **Strip floor** [Amendment 27]: a cut that would leave a piece fronting a main or the plaza
       thinner than `STRIP_MIN_M` is rejected (not penalised), like a cut that leaves a piece with no
       frontage; this replaces Step 31b3's `MAIN_THIN_PENALTY` term.
     - **Thickness** [Amendment 23]: in the core (g < 0.6), a cut that leaves a piece thinner than
       2 × `PLOT_DEPTH_MIN_M` (20 m [Amendment 25; was 25]) between opposite frontages is heavily penalised. A piece is
       measured by the depth of its largest inscribed strip perpendicular to its longest frontage.
       Such a piece is allowed only when no candidate among the best four avoids it. A cell that is
       already thinner is not split across its thin direction.
   - **Through cuts.** `THROUGH_CUT_SHARE` (0.08) of cuts continue across the street they land on
     (the continuation meets the square-ends band too [Amendment 28]),
     giving 4-way crosses. No junction has degree ≥ 5.
   - **Bends.** Lanes bend by up to ±16% of their length plus a wiggle; streets by up to ±6%. The
     bend profile keeps the ends straight.
   - **Classes.** A cut of ≥ 90 m at split depth ≤ 4 is a `street`; otherwise it is a `lane`. There
     are no paths inside the outline.
   - **Edge lanes.** A lane that would reach the outline stops one plot depth (30 m [VERIFY], Amendment 23) inside it. The
     rest of its line becomes a plot boundary.

7. **Reserves** [Amendment 20]. Reserves are placed before plots and count toward A_core.
   - **Market plaza** [Amendment 27]. An irregular convex polygon of clamp(0.9·P, 1 500, 12 000) m²
     (RF R7: organic towns 0.5–1.6 m² per inhabitant, median 0.9; Alnwick 2 068 m² at ~3 000,
     Salisbury 7 978 at ~7 000, Freiburg 14 678 at ~9 000). Larger towns get more and bigger
     secondary markets (§6.5.4), not one giant square; the 36 000–40 000 m² Rynek squares belong to
     planned founding-charter towns (roadmap OQ-8 / M3a), not to organic growth.
   - **Market rows** [Amendment 27] (RF R1–R3). Plots fronting the plaza are 30–45 m deep, never
     under 25 m. A back lane runs behind them only where it can lie 45–60 m from the plaza edge
     (`MARKET_ROW_M` 50 m, the band's target; was 30 m in this doc and 60 m in code); otherwise
     there is no back lane, and the next street lies about two plot depths away (New Salisbury
     "lacked the back lanes"; plots reached through passages). The strip floor (step 5b) applies.
     - **Market-ring corners** [doc fix 2026-12-10, Alexey]. In the cells between the plaza and the
       back lane (or the next street), a plaza/main corner is owned by one corner plot that takes both
       frontages and the corner itself; the plots beside it on the main and on the plaza run full
       depth to the back lane or the block's back. There are no corner-bisector wedges in these
       cells: the step 8 bisector rule does not apply here. The corner plot's depth is measured from
       its owner frontage and counts toward the market-front minimum (≥ 25 m).
   - **Churchyards.** Each churchyard is one piece: either a whole small block, or an octagon cut
     from a block on its street side. It never lies across the outline.
   - **Parks.** 1–6 parks, each a whole small block of 1 200–5 500 m², at least 250 m apart.
   - **Gardens** [Amendment 23]. There are no garden-belt lots. A plot's back is its own garden
     tail (step 8). Parks take at most `GREEN_SHARE`'s upper bound (8%) of the footprint, and there is
     no lower bound. `GARDEN_BELT_M` and `GARDEN_BELT_FRAC` are removed.
   - **Holes rule.** Every green is labelled, and its empty-disk radius is at most `HOLE_MAX_R_M`.

   - **Thin strips** [Amendment 27]. After reserves, any piece fronting a main or the plaza that is
     still thinner than `STRIP_MERGE_M` (35 m) is merged with the block behind it across the lesser
     street: that street edge is removed, or kept as a `path` passage (no plots front it) when the
     served pass's connectivity guard needs it. Never across a main, spine, approach route, bridge,
     quay or an edge tagged `attractor`. A piece of 35–45 m takes one row: its plots run from the
     main to the street behind (no opposite series), keeping their rank. Invariant: no plot
     fronting a main or the plaza lies in a piece thinner than 35 m **whose back is a lesser
     street**; counted per seed [doc fix 2026-12-10, Alexey]. Pieces whose back is another main,
     the citadel or a wall are reported, not asserted: wedges between mains are prevented by the
     **mains spacing** rule (two mains that are not meeting at a junction run no closer than
     `STRIP_MIN_M` along more than `STRIP_MIN_M` of their length; a later main that would, is
     rerouted or joins the earlier one, in `mains.ts`), and the plaza–citadel distance belongs to
     the castle placement (Step 32c).
7b. **Land-value field** [Amendment 24]. Build the §6.5.8 field from the sources placed so far
   (steps 2, 5, 5b, 7) and the footprint outline. It runs once per calibration pass, and the last
   pass's field is kept for steps 9–10.

8. **Plots: series strips** [Amendment 23; replaces the Amendment 20 partition]. Idea source: Conzen,
   *Alnwick* (1960), plot series and burgage plots; spike `spikes/M2/buildings` (it3).
   - **Street rank** [Amendment 24; Amendment 25: relative thresholds]. Each slot gets a rank from
     its frontage value V (§6.5.8) and its edge class, against two thresholds computed per town and
     per calibration pass:
     - **Frontage samples.** After step 7b, sample V every 1 m along every block frontage inside the
       town outline (street, lane, quay and plaza edges; both sides of an edge are separate frontage).
       Each sample weighs 1 m.
     - `V1` = the V above which the samples of plaza, `street`-class-or-wider and quay frontage,
       plaza first, then highest V first, make up `RANK1_SHARE` (0.14) of all frontage inside the
       outline. `V4` = the V below which the lowest samples make up `RANK4_SHARE` (0.17) of it.
       Ties are broken by sample order (edge id, then arc length), so both are deterministic.
     - 1: plaza frontage, or a `street`-class-or-wider or quay edge with V ≥ `V1`;
     - 2: any other `street`-class-or-wider or quay edge with V ≥ `V4`;
     - 3: a `lane` with V ≥ `V4`;
     - 4: V < `V4`, suburb ribbons, and edges outside the outline.

     `RANK1_V` and `RANK4_V` are removed. Shanty plots are rank 4 and `informal=1`. A series takes
     the rank of its first slot for its module draw. Each plot's `rank` tag is its own slot's rank.
     Invariants: rank 1 is 14% ± 3 points and rank 4 is 17% ± 3 points of the frontage length inside
     the outline (Alexey 2026-12-09: midpoints of the old 8–20% and 10–25% bands); all rank 1
     frontage lies within 0.6 R_core of the `market-main` or `quay-head` source; ≥ 80% of rank 4
     frontage inside the outline lies beyond 0.6 R_core. The two shares are constants by decision,
     not tuning knobs; if a location invariant fails, tune the field (§6.5.8), not the shares.
   - **Series.** A plot series is one street side of one block, ended at bends over 13° and at block
     corners. Each series draws a module m from stream `[seed, layer, "series", blockId, sideIdx]`:
     ranks 1–2 in [4.5, 6.5] m, ranks 3–4 in [3.6, 5] m [VERIFY; Amendment 25; was [6, 10] for all].
   - **Plot widths** [Amendment 25; supersedes the 2026-12-08 6–10 m rule]. Each plot is m × a
     fraction drawn from {0.5: 6, 0.75: 8, 1: 33, 1.25: 16, 1.5: 18, 1.75: 15, 2: 4} (Conzen,
     *Alnwick* Table I, raw frequencies 0.5a–1.75a renormalised to 96, plus BR's 2a at 4),
     restricted to the fractions whose width fits the slot's household frontage range (below), and
     clamped to [3.5, 14] m. The last plot absorbs the remainder within that range, or the series
     re-spreads its widths evenly.
     - A series shorter than 3.5 m is no series: its frontage joins the corner plot next to it.
     - Ordinary household plots are drawn ≥ `PLOT_W_FORMAL_MIN_M` (4 m) wide where the type's
       range allows; 3.5 m remains the clamp for remainders (ratifies Step 31b: at 3.5 m, 6–8% fell
       under 4 m and broke the 4–12 m invariant).
     - Informal plots: 4–6 m, no module.
     - Invariant (BR §2 rank table; tune the modules, not the bands): median plot width rank 1
       6–7.5 m, rank 2 5.5–7.5, ranks 3–4 4.5–6 m; ≥ 95% of non-amalgamated, non-corner formal
       plots 4–12 m wide.
   - **Type fits frontage** [Amendment 25] (BR §3). The household is drawn first (§6.5.5), then the
     plot width is drawn within its type's frontage range: cottage 3.3–5.5, row-house 3.3–6.5,
     shop-house 5–9, workshop 4.5–8, smithy 4.5–7, hall-house 7–10 m (merchant and inn: their
     planned ranges). If the series' remaining length cannot take the type's minimum, the slot
     redraws once among types that fit, then takes `row-house` or `cottage`.
   - **Strips.** A plot is a convex strip from its frontage piece back into the block.
     - Each side line runs along the street normal at its boundary point. The local normal is used on
       curves, relaxed until neighbouring side lines differ by ≤ 8°.
     - A plot's two sides stay within 15° of parallel. Past that the series ends, and the rest is a
       corner or residual plot.
     - Plots are exact polygons: strips are clipped to the block (minus reserves) with the geom2
       boolean gateway, and there is no raster.
     - Neighbouring plots share identical vertices on their common side. Snap shared edges after
       quantisation, so orphan and overlap area are 0 to 0.1 m² per block. INV-L1/L2/L3 hold by
       construction.
   - **Depth.**
     - A strip runs back until it meets the strips of the opposite series. A point belongs to the
       plot with the smallest d ÷ `DEPTH_AIM_M[rank]`, with d the distance to its street line
       [Amendment 25; was plain d]: the mid-line between opposite series shifts toward the
       lower-rank side, so a main-street plot backing onto a lane is the deeper one. The weighted
       bisector decides at block corners.
     - `DEPTH_AIM_M` by rank 1–4: 37, 32, 22, 22 m [VERIFY]. Depth is capped at
       `PLOT_DEPTH_MAX_M` by rank: 45, 40, 30, 30 m [Amendment 25; was 40 → 60 along g]. Land beyond
       the cap is remainder (below).
     - Invariant (BR §2, §4.2; tune `DEPTH_AIM_M` and the block constants, not the bands): median
       core plot depth 20–30 m; median by rank 1: 30–45, 2: 25–40, 3–4: 15–30 m.
     - Where the block is narrower than two plot depths, both sides shrink to the mid-line.
     - A strip is shortened where its converging sides narrow it below 60% of its frontage.
   - **Corners** (RESEARCH §4.1). Where two series meet at a block corner, the corner plot takes both
     frontages, cut by the corner bisector, not by a wedge.
     - It is tagged `corner=<second frontage edge id>`. Its `frontage` is the higher-rank edge (ties:
       the longer frontage).
     - The tag follows the final geometry (Alexey 2026-12-11): after every merge, remainder share
       and yard conversion, the plot whose frontage reaches a block corner (its end within 5 m of
       the other street) carries `corner=`, so the Corner house (§6.6) anchors there.
     - Two touching plots of different series that are both shallow (mean depth < 6.5 m), or a
       shallow plot and its touching neighbour, merge into one corner plot. The owner is the higher
       rank, then the longer front.
   - **V and triangular blocks** (RESEARCH §4 rule 7). Where a block's sides converge past 15°, the
     apex is one residual plot fronting both streets: a corner plot, or the garden of the corner
     plot when it is under 6 m deep. Apexes are never a scatter of small plots.
   - **Remainders.** Land no strip reaches is split among the plots whose backs touch it, never given
     whole to one. This covers corner triangles behind strips, an irregular middle, and land beyond
     the depth cap. Each point goes to the plot whose back line is nearest. A remainder never takes
     street frontage from a strip.
     Remainder land beyond the depth cap that touches a lane, street, wall-side street or the town
     wall corridor becomes a croft plot (rank 4, `household=cottage`) fronting it, when it is at least
     6 m wide there. Otherwise it is split as above.
   - **Waterfront** [C7].
     - Wharf plots: plots fronting a quay are rank 1–2 per FR-36. Their household is drawn from the
       wharf mix (§6.6: merchant house, warehouse, shop house).
     - Through plots: a block lying between a street and a quay, with depth ≤ `THROUGH_DEPTH_FACTOR`
       (1) × the street side's depth cap [Amendment 25; at 2 every quay block became through plots
       and no wharf plots were left (29e)],
       is cut as one series of through plots. Each runs from the street to the quay, with `frontage`
       on the street and tag `back=<quay edge id>`, and gets a warehouse at its quay end (§6.6).
     - Plots never front a bank without a quay. Land between plots and an unquayed bank stays the
       plots' tail.
   - **No parcels without a street.** Every plot touches a street, lane, quay or, if informal, a path.
     There are no `yard` or `open` interior lots in organic towns. `yard` lots remain only for the
     safety rules (FR-32, FR-33 orchards inside the wall, and unbuildable gardens of §6.6).
   - **Households** [Amendment 24]. The series walk draws each slot's wealth and household before
     it cuts the plot (§6.5.5). The plot's width then follows the household: a module plot
     (above) for ordinary types, a planned wide plot for merchant houses and inns.

9. **Calibration, ribbons, served pass** [Amendment 20].
   - **Calibration.** The lot count is set by the footprint area, never by removing lots. Run steps
     3–8 once, then rescale A_core by target ÷ count, bracketing and bisecting for up to
     `CALIB_PASSES` (6) passes; the result must be within ±5% of N, inside FR-21's ±10% band.
     The lot count is counted in FR-21 base-plot equivalents, and A_core starts scaled by
     `LF_COUNT_BIAS` (1.05). Suburb ribbons flex only within their normal range. [Amendment 22,
     ratifies 28d/28e]
   - **Suburb ribbons.** Suburbs are short ribbons of plots along approach routes just outside the
     outline. They take `RIBBON_SHARE` (0.05, ≤ `SUBURB_SHARE`) of the lot budget, and each arm is
     at most 0.5 × R_core long.
   - **Block conservation** [Amendment 22]. Every block cell that leaves step 6 (after reserves,
     step 7) ends in the model as lots of its planned use. No later stage (partition, quantize,
     green-hole capping, repair, assembly) may drop it, and none may back-fill its land as `yard`
     or `orchard` lots or leave it in district `none`. The garden rules (FR-32 interior remainders,
     FR-33 intra-mural land, Amendment 18 informal gardens) apply only to land that was never a
     planned block. Measured per layer: the area of step-6 blocks ≥ 200 m² that ends without
     non-yard lots is 0, and no lot inside the town outline has district `none`.
   - **Served pass.** The served-street rules below run unchanged, as a safety pass, once: after the
     last calibration pass and the plot partition (step 8), never inside the calibration loop. Nothing
     loops between street removal and plot cutting [Amendment 23]. They are expected to find almost
     nothing. They never remove an edge or node tagged `attractor` [Amendment 24]. They never remove a quay of ≥ `QUAY_KEEP_M` (60 m) for lack of frontage [Amendment 27; ratifies Step 30k2]. A lot is never removed to fix an invariant (the no-delete
     rule of Amendment 19). The rules, kept verbatim from the streets-first text:

     [Amendment 12] Then remove streets that serve no lots [Amendment 7]. A non-approach street edge is
   served if at least one kept lot that carries derived buildings touches its carriageway, or a
   landmark / special site stands on it (open, yard and market lots don't count unless a landmark
   stands on them). The castle stands on the citadel spine's edges at the spine's anchor node
   (§6.5.7). [Amendment 17] [Amendments 8, 9] Edges that fail are removed, dead ends first and repeatedly.
   An edge is kept anyway only if removing it would disconnect, from the market, a node that touches a
   served edge, a landmark, a gate or an approach route (INV-07) [Amendment 19]; an unserved part
   that would only cut off unserved edges and bare nodes is removed whole, so no lane or street
   chunk leads into empty land, or if it lies on the citadel's spine (§6.5.7) and removing it
   would leave the citadel's anchor with no path of `street`-class-or-wider edges to the main
   market [Amendment 17]; either is logged at DEBUG. [Amendment 9] Such an unserved link (never a
   guarded citadel-spine edge [Amendment 17]) may instead be removed together with a dead-end stub of at most `STUB_EDGES` (2) edges that only it
   connects, dropping the stub's lots, within a per-town budget of `STUB_LOT_SHARE` (3%) of lots
   and never taking the lot count below the ±10% band of N. [Amendment 10] **Infill.** Every
   non-approach street edge still unserved after that (kept by the connectivity guard) gets infill
   lots along it: both sides, cut as step 8 series plots of the edge's rank (strips, rank module, households per §6.5.5)
   [Amendment 23], skipping strips that overlap water (incl. the 3 m bank clearance), the plaza, walls, a
   special site or an existing lot. Infill lots get households and derived buildings like any plot (Step 19b3, Amendment 23). An edge where no lot fits (too short, water- or wall-lined), or where infill
   would take the lot count above the ±10% band of N, stays a logged connectivity exception. Main streets
   and spines get no exemption beyond this (the citadel-spine guard is part of the guard, so its
   edges still get infill); approach routes are kept. Town bridges are then
   checked per §6.4. [Amendments 5, 7]
   - **Bridges.** Town bridges are then checked per §6.4.
10. **Claims, landmarks, districts, shantytown** (FR-35, FR-37, FR-38, FR-42), in that order
    [Amendment 24]. Wealth and households are already set per slot (step 8, §6.5.5), and
    secondary markets are already reserves (step 5b). Claims:
    - each civic site point takes the 1–3 plots whose frontage lies within 15 m of it, merged
      (§6.5.6);
    - each noxious site point takes the 2–6 plots whose frontage midpoint lies within 40 m of
      it. They become `household=workshop`, tag `trade=<kind>`, with the kind's landmark
      (`lot` = the nearest plot) at the site point.
    - A claim never takes a plot already claimed, a merchant or inn plot, or a corner plot of
      another claim. Claimed plots keep their field wealth.

#### 6.5.2 `organic.wards` — Watabou-style cells (ideas from TownGeneratorOS)
Removed by Amendment 19. The code, its presets (`ward-town`, `ward-city`) and its tests are deleted;
PROVENANCE keeps a line that says the code does not use the idea source (TownGeneratorOS wards).
