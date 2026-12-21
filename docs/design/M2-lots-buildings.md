# Burgwright M2 — Lots and buildings

Part of the M2 design doc. File map: `M2-water-organic-village.md`. Section numbers are the doc's own.

### Shared settlement machinery
- FR-30 [REQUIRED] — Approach routing: entry points on non-sea frame edges, spaced at least 60°
  apart, routed by A* over the terrain grid (§6.3).
- FR-31 [REQUIRED] — Crossings (Step 9): site selection and type choice per §6.4. Bridges are
  demand-driven and budgeted (§6.4) [Amendment 8]. Ford and ferry ends are `landing` nodes.
- FR-32 [REQUIRED] — Blocks come from the faces of the planarized street graph, clipped by water and the
  frame; a block is the part of its face within reach of its lots (COVER_REACH_M) plus the land they
  enclose, and a face holding no lot is no block. [Amendment 15] Lots come from block subdivision along frontage: strips perpendicular to the frontage edge. In
  organic towns there is no interior remainder: every piece of a block belongs to a street-fronting
  plot (§6.5.1 step 8) [Amendment 23]; elsewhere an interior remainder becomes `yard`/`open` lots, each
  with a valid `frontage`. A `yard`/`open` lot has no
  holes: a remainder that winds round strips is first cut into hole-free pieces, each then a yard or freed
  land under the rules below. [Amendment 18] Blocks stay
covered (INV-L3): any step that removes lots from a kept block (pruning, served-street passes,
amalgamation, dropped slivers) gives the freed land to an adjacent lot of the same block that shares
its frontage, or, failing that, makes it a `yard` lot tagged `garden=1` (tagged `informal=1` when informal lots hold more than half of the
boundary it shares, > 1 m each, with lots; its single neighbour decides only when it shares none
[Amendment 18]); a block left with no lot
is removed (and its streets per the served rule) only when it lies outside the town outline (§8.1);
inside the outline it becomes `yard` lots tagged `garden=1, orchard=1`, cut per its frontages like any
remainder. [Amendments 12, 19] Freed land no lot can take (mean width under COVER_THIN_M, 0.75 m, or a merge that would overlap
another lot or not be simple) is cut out of the block, splitting it if needed, and becomes street or
open margin. [Amendment 15] Blocks come from the recursive split of §6.5.1 step 6, so no block exceeds its maximum depth [Amendment 20]. In organic towns lots are cut as series plots (§6.5.1 step 8) and are not re-plotted; wealth picks
  the household type and amalgamation (§6.5.5) [Amendment 23]. The depth rule is unchanged. In organic towns every block is fully partitioned into lots (§6.5.1 step 8). The garden, orchard and freed-land rules above remain as safety rules for the later passes [Amendment 20].
- FR-33 [REQUIRED] — Walls: the `none | wall | auto` param. The default is `none`; `auto` (population
  ≥ `WALLS_AUTO_POPULATION`) applies only when requested. The wall line is a smooth ring
  tight around the **core**. It starts from the footprint polygon (§6.5.1 step 3) [Amendment 20].
  It is offset outward 15 m and simplified to 8–40 vertices, with no interior angle under 100°.
  Inward noise ≤ 5% of the radius keeps it from being a perfect polygon. It may be concave; it is not
  the convex hull. It never follows suburb arms. [Amendments 1, 19] Land inside the wall that no lot
  holds after lot selection (between the outermost lots and the wall, or a face with no lot) becomes
  `yard` lots tagged `garden=1, orchard=1` (orchards and kitchen gardens; `orchard=1` marks intra-mural
  land a later planned layer may build over; doc fix from M3a Amendment 8), so INV-T1 holds inside the wall. It is open at
  water, so `Wall.closed` is false when it ends at the bank. Every street that crosses the wall line
  crosses at a `Gate`; lanes that would cross it elsewhere are cut back. [Amendment 23] A walled town
  has at least 2 gates. Every field main (§6.5.1 step 4) runs out to the wall and has a gate there,
  even when its track beyond the outline is cut back under the tracks rule. The gate stands at the
  wall, and the street does not continue past it unless a track or route does.
- FR-34 [REQUIRED] — Citadel (optional): a `castle` landmark with a footprint and its own closed
  `Wall` tagged `role=citadel`. [Amendment 19] Its site follows layer param `castleSite`
  (`auto | edge | central`, default `auto`; `auto` draws `central` with probability
  `CASTLE_CENTRAL_SHARE` (0.5 [VERIFY]) from stream `[seed, layer, "castle"]`, else `edge`):
  - `edge`: on high ground near the edge of the footprint. §6.5.1 step 3 forces the footprint to
    include it [Amendment 20]. With `citadelInside` it lies inside the walls, on the side the core grows toward. The town reaches it (INV-T2).
    [Amendment 27] (RF R14, §5) Its centroid lies 0.4–1.0 × R_core from the market and its outer
    edge reaches the outline (or the wall line, as a wall corner where the wall turns), never
    inside the core with town on all sides.
  - **Size** [Amendment 27]: castle with baileys 0.5–2 ha for P < 5 000, 1.5–6 ha above (RF: Lincoln
    bailey 2.4 ha, 5.6 ha with ditches). On the town side an open esplanade 15–30 m wide, drawn
    per castle from stream `[seed, layer, "esplanade", castleId]` (`ESPLANADE_MIN_M`–`ESPLANADE_MAX_M`;
    RF R14, inferred from Lincoln, medium confidence) [Amendment 28] (`yard`
    lot tagged `esplanade=1`, part of the castle reserve) separates it from the first plots;
    INV-T1 holds (a 30 m band leaves an empty disk ≤ 15 m < `HOLE_MAX_R_M`).
  - `central` (castle-town): the citadel is reserved first, at the best high ground within
    0.25 × R_core of the approach-route minimum (§6.5.1 step 2); the main market is then sited on
    the castle's approach axis, its plaza polygon 100–250 m from the castle gate [Amendment 27, RF
    R14; was within 30 m], on the side facing the most approach routes; the street between them is
    a main. The envelope is centred on the castle–market pair. `citadelInside` is implied.
    If no high-ground candidate admits a valid plaza at that distance, the site falls back to
    `edge` (logged at INFO).
  - In both, INV-T1 holds around the castle: it never stands in empty land.
- FR-35 [REQUIRED] — Markets and worship [Amendment 4]. The main market (plaza) is an `open` lot with
  a `market` landmark (§6.5.1 step 2). Secondary markets [Amendment 27]: `extraMarkets =
  clamp(floor((P − 3 000) / MARKET_EXTRA_POPULATION), 0, 5)` with `MARKET_EXTRA_POPULATION`
  2 000 [VERIFY] (RF R15: Nördlingen 4, Rothenburg 3, Salisbury 3 at P 6 000–10 000), each an
  `open` lot of 600–3 000 m² (median ~1 500) with a `market` landmark tagged
  `goods=<g>`, sited and reserved before the split per §6.5.4 [Amendment 24]. Worship comes from the culture profile (§6.8): a principal place of
  worship at the main market; a major one at P ≥ `CATHEDRAL_POPULATION`; minor ones at about one per
  `PARISH_POPULATION`. Landmark `type` and `name` come from the profile.
- FR-36 [REQUIRED] — Quays: for ports, `quay` street edges along the bank near the market, with
  length scaled by population and lots fronting them. If a harbour basin exists, quays line its
  landward sides. Quay frontage takes its street rank from the land-value field like any
  frontage (§6.5.1 step 8) [Amendment 24]; quay edges are `quay` attractors and the quay head
  (§6.5.1 step 5b) is the commercial peak of a port. Wharf plots and through plots follow §6.5.1 step 8 (Waterfront). [Amendment 23]
- FR-37 [REQUIRED] — Shantytown (optional): small irregular lots along approach roads, starting just
  outside the envelope [Amendment 2], as district `shanty`, lots with tag `informal=1`, at `SHANTY_SHARE` of population.
  [Amendment 23] An informal lot fronts a street or a `path` (a footway of ≥ 1.5 m, `StreetEdge`
  class `path`). Its frontage is 4–6 m, with no module rule, and its household is `cottage`.
  No informal lot is without a street or path.
- FR-38 [REQUIRED] — Districts for every settlement: polygons that hug the built-up area (the union of
  their lots, closed by +8 m / −4 m offsets), never road corridors or empty land, with `use`
  from `core`, `market`, `castle`, `suburb`, `waterfront`, `shanty`, `green`, `farmstead`,
  `religious`. Each connected component of a union is its own district.
- FR-39 [REQUIRED] — Everything M2 generates carries an `era` on its layer: default
  `{from: 1100, to: 1800}`, overridable through `GenerateInput.era` (M1 amendment 4), which the planner fills from
  `SettlementRequest.era`.
- FR-41 [REQUIRED] — Wealth [Amendment 4] (§6.5.5): every town lot carries tag `wealth=<0.00–1.00>`;
  every town district gets `District.wealth` = mean of its lots. Wealth comes from the land-value
  field at the plot's slot, before the plot is cut (FR-45) [Amendment 24], and drives the
  household type, the planned wide plots (§6.5.5) and `lot.storeys`. Villages: no wealth tags
  (unchanged).
- FR-42 [REQUIRED] — Civic buildings [Amendment 4] (§6.5.6): the culture profile's civic set is
  placed by population, year, site and preconditions, each as a `civic` (or `religious`) lot with a landmark
  and footprint. Site points are fixed before the split and claimed after the partition, and
  they act as land-value attractors (§6.5.8) [Amendment 24].
- FR-43 [REQUIRED] — Culture profiles [Amendment 4] (§6.8): param `culture` (town and village
  layers; default `western-european`). An unknown culture is refused (`invalid-params`, message lists
  the known profiles).
- FR-44 [REQUIRED] — Main-street spines [Amendment 5] (§6.5.7): in both town strategies, every
  bridge, the citadel and an off-market major place of worship are joined to the main market by
  main streets, named from the culture profile.

- FR-45 [REQUIRED] — Land-value field [Amendment 24] (§6.5.8): town layers build a commercial
  field C and an amenity field A from registered attractor sites, before plots. Street rank,
  wealth, household and plot width follow from it (§6.5.1 step 8, §6.5.5). Every attractor
  source entity carries tag `attractor=<type>`. `landValueFromModel` rebuilds the field from the
  model. Villages have no field.
### Building derivation
- FR-40 [REQUIRED] — Building derivation (§6.6). Town lots tagged `household=<type>` [Amendment 23]
  get the household's buildings:
  - a street range on the full frontage, with a pend or passage where the type has one;
  - an attached rear wing, then outbuildings, and an open tail;
  - an L corner house on a corner plot;
  - merchant houses and inns on amalgamated plots, courtyard houses on the largest.

  Lots without a `household` tag keep the earlier cases:
  - narrow lots get row houses with optional rear wings, wide lots get detached houses;
  - `agricultural` lots get farmsteads (house, barn and sheds in L, U, parallel or courtyard
    layouts);
  - rich lots get merchant and courtyard houses [Amendment 4].

  There are no buildings on `open` and `yard` lots, or on lots covered by a landmark footprint.

### 6.6 Building derivation (core `derive/`)
The stream is `[seed, "buildings", lotId]`, as in M1 §8.5. Each case below picks its shapes from
that stream.
- **Households** [Amendment 23] (lots tagged `household=<type>`; idea source: RESEARCH §1–§4 of
  `spikes/M2/buildings`; Wrocław burgage zones, York and Cheapside building depths). Parts are placed
  in the plot's own frame: u along the frontage, v inward, using the plot's side lines.
  - **Street range.** It covers the whole frontage from side line to side line, so neighbours share
    party walls, at the type's depth `sd`.
    - Exception, a gap passage at one side: foot 1.5 m or cart 2.6–3.8 m. Only on rank 3–4 plots
      (50% of types with a passage) or on 6% of wide rank 1–2 plots.
    - Rank 1–2 types with a passage get a pend instead: a passage through the ground floor, no gap
      in the footprint, recorded as tag `pend=1` on the building.
  - **Rear wing.** Width from the type table (3–5 m; never widened beyond it [Amendment 25]),
    attached to the back of the street range along one side line, away from a corner end. Its
    length is solved from the rank's built depth below, capped at a total depth (range + wing) of
    `BUILT_DEPTH_CAP_M` (15 m, BR §6; merchant and inn use their table dimensions) and 0.66 of
    plot depth. Both sides are tried.
  - **Outbuildings.** A shed or workshop against a side or rear boundary, abutting the wing's end
    where there is one, never floating.
  - **Tail.** On rank 1–3 plots the back 30% of plot depth stays open (RESEARCH §1 rule 5), except
    on a back-court plot (below).
  - **Back court** [Amendment 25] (BR §3 `alley_court_house`, `tenement_row_rear`; §4.8: 17th-c.
    repletion of burgage tails; Lübeck Gänge). A plot tagged `backcourt=1` gets a back range: a
    row 4–5 m deep across 60–100% of the plot width (short side ≥ 3 m; if the plot is narrower
    than 6 m, a range of 3.5–4.5 m along the side line instead), set against the rear boundary
    (or up to 4 m in front of it). Between it and the end of the wing or range stays an open court
    ≥ 4 m deep. Access: a pend through the street range (`pend=1`) on ranks 1–2, a foot gap
    passage (1.2–1.5 m) on rank 3. The back range has `use: house` and tag `backcourt=1`. If no
    back range fits the Shape rule, the plot keeps its open tail (counted in the progress entry).
  - **Corner house** [Amendment 28]. The main range is a rectangle square to the corner plot's
    owner frontage (its `frontage`, the higher-rank edge), starting at the corner end of that
    frontage; at an acute corner it starts where the shortest square fit clears the side street
    (the acute-tip setback). The setback is the nearer of that point and the first offset from
    the corner end where a square rectangle 3 m wide and of the house's range depth fits inside
    the lot, so a spiky corner end does not push it tens of metres back (Alexey 2026-12-11, from
    Step 33f). Where the two frontages meet within `CORNER_SQUARE_TOL_DEG` (10°) of
    90°, a return range of the same depth on the `corner` frontage completes an L of rectangles. At
    a more oblique corner there is no L: the side-street frontage beyond the main range's side gets
    its own house square to the side street (`row-house`, if that part is longer than 12 m) and
    the wedge between the two stays yard inside the plot. On a square corner, a second-frontage
    part longer than 12 m beyond the return range also gets a side-street house. Corner plot
    outlines may stay oblique (the step 8 bisector); buildings do not follow them. An empty
    building corner on a rank 1–3 corner plot is a defect (§13 Households).
  - **Shallow plots.** A plot shallower than its type needs (`sd` > 0.62 × depth) takes `row-house`
    (depth ≥ 6.5 m) or `cottage`. The street range is at least 4 m deep. Below that the plot is
    unbuildable (Unbuildable lots).
  - **Waterfront.** A through plot (tag `back`) gets a warehouse range (`warehouse`, 6–8 m deep, full
    width less a 2.6 m cart passage) on its quay end, gable or long side to the quay. A wharf plot's
    merchant house faces the quay with a warehouse wing behind it.
  - **Shapes.** Every part is a rectangle, or an L or T composite of rectangles. Where the frontage
    curves (chord turn > 5° across the plot), a street range may be a quadrilateral whose sides
    taper by ≤ 10°. This applies to curved frontages only: corner buildings never taper or skew to
    fit a corner (Corner house) [Amendment 28]. No other non-rectangular footprints. Short side ≥ 3 m, except sheds under 20 m².
    Aspect ≤ 4 (BR §6) [Amendment 25; was 5], except named long types (inn wing, almshouse row,
    warehouse range). The Shape rule
    below holds.
  - **Types** (medieval–17th c., RESEARCH §3; m = metres, "—" = none):

    | type | street range depth | wing w × len | passage | shop | notes |
    |---|---|---|---|---|---|
    | cottage | 4–6 | — | — | no | shed 3×3 optional |
    | row-house | 6–8 | 3 × 3–5 (outshut, optional) | foot (rank 3–4) | no | |
    | shop-house | 6–9 | 4–5 × 5–10 | 2.2 if F ≥ 8 | yes | |
    | hall-house | 4.5–5.5 shop + hall | 6–7.5 × 10–12 (hall end-on) | 2.2 if F ≥ 8 | yes | rank 1 |
    | workshop | 5–7 | 4–5 × 7–9 | 2.0 if F ≥ 7 | no | |
    | smithy | 6–8 | 3.5–4.5 × 4–6 | 2.0 if F ≥ 7 | yes | |
    | merchant | 8–10 | 6–7 × 10–13, or warehouse | cart 3.0 (pend) | yes | F 10–16, amalgamated |
    | inn | 9 | galleried wing 5–6 × 12–20 + barn | carriage arch 3–3.5 (pend) | yes | F 12–22, amalgamated, yard 8–12 wide |
    | warehouse | 6–8 | — | cart 2.6 | no | quay end of through plots; wharf mix |

    Wharf mix (quay frontage): merchant 40, warehouse 30, shop-house 30 [VERIFY].
  - **Courtyard house.** A merchant house on a plot ≥ 600 m² builds front, two side and rear ranges
    round a court of ≥ 25% of the enclosed area (as the Amendment 4 rule).
  - **Built depth per rank** [Amendment 25; replaces the per-rank cover targets, which were spike
    tuning at D 16–18]. The street range plus the wing reach a built depth (measured along v from
    the frontage) drawn from the building stream: ranks 1–2 12–15 m, rank 3 9–11 m, rank 4 5–7 m
    (BR §6: range 5–9, total 15 with a rear wing; York 7.5 m). A type whose range alone exceeds the
    rank's depth keeps its range and gets no wing. Outbuildings and back courts come on top.
    Invariant: median built depth per rank within the band; the Built cover band below follows
    from it at research depths (cover × D ≈ 12 m). Tune plot depth (§6.5.1 steps 6, 8), never
    the built depths or the cover band.
  - **Building `use`**: `house` (street range, L corner house, side-street house), `wing`,
    `outbuilding`, `warehouse`, `inn-wing`, `barn`. The renderer reads the household from the lot's
    tag.
  - Lots without a `household` tag (villages, M3a planned layers, untagged lots) use the cases
    below, unchanged.
- **Narrow town lot** (`residential`/`commercial`, width < 14 m):
  - A front building takes the full lot width, with depth `min(0.6 × lotDepth, U[10, 16])` m, so
    neighbours share party walls and form terraces.
  - It has a rear wing, 40–60% of the width, with probability `REAR_WING_P` (core 0.7, else 0.4).
  - A lot deeper than `BACKHOUSE_MIN_DEPTH_M` (30) in a core district gets, with probability
    `BACKHOUSE_P` (0.6), a rear building (Hinterhaus) on 60–100% of the width, depth U[6, 10] m,
    at the back of the lot, leaving a court ≥ 4 m deep behind the front building. [Amendment 12]
- **Wide lot, no `wealth` tag or wealth < `WEALTH_MERCHANT`:** in a core district, a front range on
  the full width, depth U[9, 14] m, with an optional rear outbuilding (closed street frontage);
  elsewhere a detached house set back 2–6 m from the frontage, with an optional outbuilding.
  [Amendment 12]
- **Built cover** [Amendments 12, 21, 23]: for the M2 layer (era to 1800: burgage-cycle phases 1–2
  and 17th-c. repletion), building footprints cover 35–50% of block area over core districts and
  20–35% over suburb districts (median over 5 seeds of `town`, `walled-town`, `city`). These ranges
  are the invariant the constants above serve; tune the constants, not the ranges. Coupling
  [Amendment 25, research audit]: block cover ≈ built depth ÷ plot depth (≈ 12 m ÷ D for the
  research type mix, × ~0.9 for passages, unbuilt corners and gardens), so 35–50% needs median core
  D ≈ 20–30 m. Tune D and back courts, never the built depths. Amendment 21's
  45–60% / 25–40% was measured on today's footprints; it is the reference for later era layers
  (repletion and climax, M3), not for M2. Source [Amendment 21]: OSM footprints measured per block (streets, squares, parks, water
  excluded) on well-preserved cores, York 0.46, Chester 0.46, Lübeck 0.49, Nuremberg 0.48, Bruges 0.54,
  Tallinn 0.56; dense single blocks reach 0.64–0.71; suburb ribbons beyond the gates 0.30–0.38
  (spikes/M2/cover-research/REPORT.md). Today's footprints, so approximate [VERIFY: Nolli 1748,
  Merian town views, 19th-c. cadastral plans].
- **Merchant house** [Amendment 4] (town lot, wealth ≥ `WEALTH_MERCHANT`, width ≥ 12 m): a front
  range on the full width, depth U[12, 18] m, plus a rear warehouse or wing.
- **Courtyard house** [Amendment 4] (as above and lot area ≥ 600 m²): front range, two side ranges
  and a rear range around an open court of ≥ 25% of the enclosed area.
- **Farmstead** (`agricultural`):
  - The house sits at the frontage.
  - A barn is perpendicular or parallel to it, plus 0–2 sheds.
  - Layout `L | U | parallel | courtyard` comes from the stream; `courtyard` only on lots ≥ 1 500 m².
- **No buildings** on `open` or `yard` lots, or under landmark footprints.
- **Storeys** come from `lot.storeys`, else 1 in villages and 2–3 in town cores.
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
  can take it, the lot becomes a `yard` lot tagged `garden=1, unbuildable=1`; these stay rare: over core blocks
  (g < 0.6) their area is ≤ 1% of lot area (doc fix 2026-12-08, from CI 48072181650). Neighbours are
  tried in order of shared boundary length, not only the longest. Merges count toward FR-21's lot count
  like any other lot; calibration (§6.5.1 step 9) sees the merged count.

### 6.8 Culture profiles (`layers/src/culture/`) [Amendment 4]
```ts
interface CultureProfile {
  id: string;
  worship: Record<"principal" | "major" | "minor" | "village", { type: string; names: string[] }>;
  names: { market: string; castle: string; marketCross: string };
  streets: { bridge: string[]; castle: string[]; worship: string[] };   // spine names, §6.5.7 [Amendment 5]
  marketGoods: { goods: string; name: string }[];          // order = siting priority after `fish`
  civic: { type: string; use: "civic" | "religious"; minPopulation: number;
           minYear?: number;                                   // [Amendment 24] vs era.to
           site: "market" | "cathedral" | "gate" | "quay" | "main-street" | "edge" | "core";
           requires?: ("port" | "major-worship" | "mint")[];
           areaM2: [number, number]; name: string }[];
  noxious: { kind: string; minPopulation: number;              // [Amendment 24] §6.5.1 step 5b
             site: "downstream" | "gate";                     // downstream falls back to gate without a river
             name: string }[];
}
function cultureProfile(id: string): CultureProfile | undefined;   // registry, sorted ids
```
`western-european` (the default): worship principal/major/minor/village = `church`/`cathedral`/
`church`/`church`, names as today ("Cathedral Church of St Mary", "St X's Church" from the current
list); market names as today ("Market Place", "Market Cross"), castle "The Castle"; spine streets
bridge "Bridge Street", "Bridgegate", "Bridge End", castle "Castle Street", worship "Minster
Street" [Amendment 5]; goods
fish/cattle/hay/corn. Civic set [all VERIFY]:

| type | use | min P | site | requires | name |
|---|---|---|---|---|---|
| `townhall` | civic | 1 000 | market | | Town Hall |
| `guildhall` | civic | 10 000 | market | | Guildhall |
| `bishops-palace` | religious | — | cathedral | major-worship | Bishop's Palace |
| `hospital` | civic | 3 000 | gate | | St X's Hospital |
| `customhouse` | civic | — | quay | port | Custom House |
| `exchange` | civic | 25 000 | main-street | | The Exchange (minYear 1550) [Amendment 24] |
| `almshouse` | civic | 5 000 | edge | | Almshouses |
| `mint` | civic | — | core | mint | The Mint |

Noxious trades [Amendment 24; all VERIFY; each kind at most once per town]: `tannery` (P ≥ 1 500,
downstream, "Tan Yard"), `dyehouse` (P ≥ 6 000, downstream, "Dye House"), `slaughterhouse`
(P ≥ 4 000, gate, "Slaughterhouse"). Invariant: a town of P ≥ 4 000 has at least one noxious site,
and every downstream site lies within 80 m inside the outline on the river's downstream side.

Profile ids and landmark types are open strings; adding a profile is adding a module. Mixed
profiles (e.g. by district) are roadmap OQ-2, not M2. No school building in M2: pre-modern grammar
teaching happened in churches.
