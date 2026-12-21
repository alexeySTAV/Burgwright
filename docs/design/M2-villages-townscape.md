# Burgwright M2 — Villages and townscape

Part of the M2 design doc. File map: `M2-water-organic-village.md`. Section numbers are the doc's own.

### Village strategy (Step 7)
- FR-60 [REQUIRED] — `village.forms` (kind `village`) implements the forms `hamlet`, `street`,
  `cluster`, `green`, `scattered` and `auto` (§6.5.3). The green form creates a `green` district and a
  `pond` water body in the village layer.
- FR-61 [REQUIRED] — Fields and farmland are **not** generated (deferred by Alexey). A request with
  `farms: true` is accepted and recorded as tag `farms=requested` on the village/organic layer's
  params echo, with one INFO log line. Nothing is drawn.

#### 6.5.3 `village.forms`
All village lots are `agricultural`, except the church lot (`religious`), the green (`open`) and
cottages (`residential`).
- **hamlet.** 2–5 farmstead lots at a crossroads or along a road. No church. A wayside `cross`
  stands at the crossroads [Amendment 22].
- **Cross / well placement** [Amendment 22]: the hamlet `cross` and the village `well` (`lot: null`)
  stand on dry land on a street carriageway verge, the green, or an `open` lot, at least 2 m from any
  building footprint and outside every non-open lot. Search outward from the focus up to 30 m; if no
  point qualifies, the landmark is omitted (logged at DEBUG).
- **street.**
  - One through road, routed along the river valley at +2 m above the river profile and 60–150 m
    from the bank if a river exists, otherwise along a contour.
  - Contiguous farm lots on both sides, with frontage 20–40 m and depth 60–120 m.
  - A church midway if P ≥ `VILLAGE_CHURCH_POPULATION` (150 [VERIFY]).
- **cluster.** [Amendment 1]
  - 2–4 roads (given or generated per §6.3, with unequal angles) meet at a junction.
  - The farms form a **compact knot** around the junction: within radius
    r_k = √(N · meanLotArea / (π · 0.6)), served by irregular lanes (depth 2) that loop where they can.
  - Road arms carry at most 25% of the farms and extend at most 1.0 × r_k beyond the knot.
  - The church sits at or next to the junction.
- **green.**
  - The road splits around a green, 200–600 m by 50–150 m, scaled by P [VERIFY]. Shape: spindle
    (60%), triangular (20%) or irregular four-sided (20%) [Amendment 1]. Its outline is irregular:
    boundary noise of 10–20% of the half-width, ends of unequal sharpness, never two clean arcs.
  - Lots face the ring road around it.
  - A pond (probability 0.6) of 20–60 m (a `pond` water body) sits off-centre on the green, with an
    irregular outline (radial noise ±25%), never a circle. [Amendment 1]
  - The church stands on the green or at one end of it.
- **scattered.**
  - Farmsteads spaced 150–400 m apart along `path` tracks, branching from 1–2 roads.
  - An optional hamlet core.
- **auto.**
  - Population < 40 → hamlet.
  - Otherwise, a river or a valley (mean slope across the frame > 6%) → street.
  - Otherwise choose by the `form` stream:
    - P < 120: scattered 30%, cluster 40%, green 30%;
    - P ≥ 120: cluster 50%, green 30%, street 20%.

The village church's `type` and name come from the culture profile's `village` worship rank.
[Amendment 4]

#### 6.5.4 Secondary markets [Amendment 4]
- Count per FR-35. Candidate sites, in order: the waterfront (river or quay bank, ≤ 150 m from water)
  for `fish` if the town has water; just inside a gate (walled) or where an approach road enters the
  envelope (unwalled) for `cattle`, `hay`, `corn`, cycling through the profile's goods list; never
  within `MARKET_SPACING_M` of another market (40 m apart at least, RF §7; 250 m until
  Amendment 27 [VERIFY]: aim ≥ 120 m where the footprint allows).
- Each is sited in §6.5.1 step 5b, before the split [Amendment 24]. It reserves a polygon of
  600–3 000 m² [Amendment 27] fronting a main, which becomes one `open` lot with a `market` landmark (tags
  `goods`, `attractor=market-secondary`) and a name from the profile (e.g. "Fish Market",
  "Haymarket"). Candidate sites are as above, on mains: the waterfront main or quay nearest the
  bank for `fish`, the main just inside a gate (or where an approach enters the footprint) for
  the others.

#### 6.5.5 Wealth [Amendment 4]
- [Amendment 24; replaces the distance formula] For a slot with frontage point p on edge e:
  `w = W(p)` from the land-value field (§6.5.8, `frontage(p, e).W`), plus noise ±0.05 from stream
  `[seed, layer, "wealth", blockId, sideIdx, slotIdx]` (infill and ribbon slots: the edge id in
  place of blockId), clamped to [0, 1]. Suburb lots: `min(w × 0.6, 0.5)`. Shanty lots:
  `min(w, 0.1)`. Quantized to 0.01. The plot's `wealth` tag is its slot's w; an amalgamated plot
  takes its first slot's w.
- **Households** [Amendment 23; Amendment 24: per slot]. The series walk takes the slots of a
  series in order. For each slot it evaluates w and the rank (§6.5.1 step 8) at the slot's
  frontage point, one module along from the previous plot's end. It then draws the household from
  stream `[seed, layer, "household", blockId, sideIdx, slotIdx]` (infill and ribbons: the edge id
  in place of blockId), weighted by rank (table below), with these adjustments:
  - **Rich slots** [Amendment 26; replaces Amendment 25's gate]. `W_merchant` is the
    (1 − `RICH_SLOT_PCT`) quantile (`RICH_SLOT_PCT` 0.20 [VERIFY; Alexey 2026-12-09, from 31a3]) of W over the rank 1–2 frontage
    samples (§6.5.1 step 8; W per sample from the field, no noise). A rank 1–2 slot with
    w ≥ `W_merchant` is rich and draws its household from the **rich mix**: merchant 60, inn 35,
    shop-house 5 [VERIFY]. Every other slot draws from the rank table below with merchant and inn
    weights set to 0. Wharf plots keep the wharf mix (§6.6), ungated. `WEALTH_MERCHANT` stays for
    lots without a `household` tag (§6.6). Invariant (§13 Wealth): merchants 3–8%, inns 1.5–5% of
    town households, pooled over the seeds of a run (a town has ~25 rich draws, ±0.4 points of
    noise per seed); tune `RICH_SLOT_PCT` (0.15–0.25) and the rich mix, never the rank table;
    expected shares ≈ (rank 1–2 share of household slots) × `RICH_SLOT_PCT` × mix weight.
  - inns and shop houses are weighted ×2 on corner plots;
  - `smithy` is weighted ×2 within 60 m of a gate or where an approach enters the footprint.

  | rank | shop-house | row-house | workshop | cottage | merchant | inn | smithy | hall-house |
  |---|---|---|---|---|---|---|---|---|
  | 1 | 50 | 12 | 8 | 2 | 12 | 4 | 0 | 5 |
  | 2 | 30 | 28 | 20 | 8 | 4 | 4 | 4 | 0 |
  | 3 | 12 | 40 | 15 | 25 | 0 | 0 | 2 | 0 |
  | 4 | 0 | 15 | 10 | 70 | 0 | 0 | 0 | 0 |

  (Spike weights [VERIFY]; the invariant is the frequencies of RESEARCH §3: cottages and row houses
  are the majority; merchant houses ≈ 5% and inns ≈ 3% of town households. Amendment 25: the code
  uses this table as written; 29c2's rank 1 merchant 140 / inn 10 / shop 25 and rank 2 merchant
  14 / inn 8 are retired. Merchant and inn columns apply only through the rich mix (above,
  Amendment 26); in the table they read as 0.)
- **Planned wide plots** [Amendment 24; replaces post-partition amalgamation]. A slot drawn as a
  type with a frontage range (merchant house 10–16 m, inn 12–22 m) is cut as one strip of that
  width, drawn in the range from the household stream as a whole number of module fractions. The
  next slot starts after it.
  - A merchant slot with w ≥ `W_courtyard`, the 98th percentile of the same samples
    [Amendment 25; was `WEALTH_COURTYARD` 0.85], aims for a plot of ≥ 600 m²:
    width ≥ 600 m² ÷ the strip's depth, up to 22 m.
  - If the series' remaining length cannot take the minimum, the slot falls back to
    `shop-house` (counted in the progress entry; invariant: ≤ 20% of merchant and inn draws).
  - A courtyard house is a merchant house on a plot of ≥ 600 m² (§6.6). Invariant: the city has
    ≥ 1 courtyard house in every seed.
  - Plot ids follow cutting order, as for every plot.
- **Back courts** [Amendment 25]. A rank 1–3 household plot (not merchant, inn or warehouse
  through plot) whose depth is ≥ `BACKCOURT_MIN_DEPTH_M` (28) gets tag `backcourt=1` with
  probability p(era.to): 0 for era.to ≤ 1450, linear to 0.10 at 1600, linear to 0.30 at 1750,
  0.30 to 1800 (1800 if `era.to` is absent; Alexey 2026-12-09). The draw uses stream
  `[seed, layer, "backcourt", plotId]`. Core derive reads only the tag, so it stays era-free.
  Invariant: share of eligible plots with the tag within ±5 points of p(era.to) for a preset with
  ≥ 40 eligible plots.
- **Uses.**
  - A household plot has `use: residential`. Shop houses, merchant houses, inns, smithies and hall
    houses also carry `shop=1`: commercial use is a ground-floor tag, never its own lot in a town.
  - Civic, religious, market and open lots are assigned after households, as before. Markets and
    civic sites take 1–3 adjacent plots and merge them.
  - The non-residential quota counts civic, religious and open lots only.
- Storeys (core): w < 0.3 → 2; 0.3–0.7 → 2–3; ≥ 0.7 → 3–4. Suburbs: 1–2. Shanty: 1. (unchanged)
- Invariants (§13 Wealth) [Amendment 24]:
  - the mean wealth of lots within 0.3 R_core of the `market-main` source exceeds that beyond
    0.7 R_core by ≥ 0.3;
  - the mean frontage of the top wealth decile is ≥ 1.5 × that of the bottom decile (planned wide
    plots carry it);
  - rank 1–2 plots are richer than rank 3 plots of the same blocks;
  - plots near a noxious trade are poorer;
  - after 1750, the richest decile does not sit at the busiest frontage.

#### 6.5.6 Civic buildings [Amendment 4]
- The profile's civic set is a list of rules `{ type, use, minPopulation, minYear?, site,
  requires? }`, applied in list order. A rule with `minYear` fires only when the layer's
  `era.to` (1800 if absent) ≥ `minYear` [Amendment 24]. Site kinds, each resolved to a site
  point in §6.5.1 step 5b and claimed in step 10 [Amendment 24]: `market` (the plaza frontage),
  `cathedral` (the frontage next to the major place of worship's reserve, step 7; its point is
  fixed when the reserve is placed), `gate` (the main just inside a gate, or where an approach
  enters the footprint), `quay` (quay frontage nearest the quay head), `main-street` (a main
  60–200 m from the plaza edge, not facing it), `edge` (a main within 60 m of the outline),
  `core` (a main within 0.4 R_core of the market).
- Preconditions: `port` (the layer is a port), `major-worship` (a major place of worship exists),
  `mint` (layer param `mint` is true).
- Each claims the 1–3 adjacent plots at its site point (§6.5.1 step 10; merged; the area per type
  is in the profile), with lot `use` from the rule, a landmark of the rule's `type` (tag
  `attractor=<type>` when the type is in the §6.5.8 registry) with a footprint (no derived
  buildings under it) and a name from the profile. The landmark's `at` is the site point. A rule
  with no site point or no free plot there is skipped and logged at INFO.

#### 6.5.7 Main-street spines [Amendment 5]
The town strategy, not villages. [Amendment 19] A spine joins a landmark that draws traffic to the main market
as a main street.
- **Targets**, in this order: each bridge, nearest the market first (ties by edge id); then the citadel, if
  any; then the major place of worship, **only if its site does not face the main market** (today
  it always does, so this target is empty).
- **Anchor.** For a bridge, its far bridgehead: the end that cannot reach the market without
  crossing the bridge (not the Euclid-farther end, which at river bends can lie on the market's bank).
  For the citadel, the street node nearest its footprint (the model has no citadel gate).
  For worship, the street node nearest its site.
- **Path.** The shortest path by length on the current street graph from the anchor to the main
  market (any node on a `plaza`-role edge, or the market node), over existing edges only. It stops early at the first node already on an approach
  route or main street. For a bridge, it also continues past the far bridgehead to the nearest
  approach route or main street on that bank within the town (core envelope or city patches), if
  there is one; otherwise it ends at the bridgehead.
- **Upgrade.** Every edge on the path without a `crossing` becomes role `main` and class `street`,
  at the main-street width (unless its class is already `street` or wider, which is kept). Edges with
  a `crossing` (the bridge itself) keep their class and width. No edge is added, and no wall crossing
  is created, so FR-33's gates are unaffected.
- **Names.** Edges that already have a `name` keep it, and crossing edges are never renamed. The rest take the profile's
  `streets.<kind>[k]`, where k is the 0-based index of the spine among targets of that kind. Past
  the end of the list they stay unnamed.
- A target with no path (unreachable) is skipped and logged at DEBUG.

#### 6.5.8 Land-value field [Amendment 24]
Idea sources: `docs/research/land-value.md`: Lesger 2013 (Amsterdam 1832, two fields and a quiet
ring), Hull 1347 rental (peak at the main-street × quay junction, decay d^-0.43), London 1693/4
(street : lane : court ≈ 1 : 0.7 : 0.6; wards 4–7 : 1), Deneweth (Bruges). The field does not
move streets. It is built in step 7b, after the reserves and before the plots, and evaluated at
each slot of each series (step 8), at infill and ribbon plots (step 9) and at shanty lots.

- **Two fields.** For a point p:
  - commercial value `C(p) = 1 − Π_i (1 − c_i(p))` over the commercial terms (saturating: the
    strongest attractor dominates, a second adds with diminishing returns);
  - residential amenity `A(p) = clamp(Σ_j a_j(p), −1, 1)` over the amenity terms.

  A term is `w × falloff(d)`, with d the distance to its source (point, polyline or polygon
  edge; 0 inside a polygon) and w × the source's `weight` (default 1).
- **Falloffs.** `power`: (1 + d/d0)^−k. `half`: 2^(−d/halfM). `band`: 1 within fullM, linear to
  0 at zeroM.
- **Registry** (`registerAttractor`; the type is the `attractor=` tag value). All weights and
  radii are [VERIFY] against the invariants of §13 (Wealth, Land value):

  | type | C term | A term | min year | placed in | source entity |
  |---|---|---|---|---|---|
  | `market-main` | 1.0, power d0 40 k 0.43 | −0.3, band 60/150 | — | step 2 | market landmark |
  | `quay-head` | 0.8, power d0 40 k 0.43 | — | — | 5b | street node |
  | `market-secondary` | 0.45, half 80 | −0.2, band 40/100 (goods `fish`, `cattle` only) | — | 5b | market landmark |
  | `gate` | 0.45, half 80 | — | — | 5 | gate, or street node where an approach enters the footprint |
  | `bridgehead` | 0.5, half 80 | — | — | 5 | bridgeHead node |
  | `quay` | 0.5, half 80 | −0.4, band 30/100 | — | 5 | quay edge (polyline) |
  | `customhouse` | 0.7, half 100 | +0.4, band 0/100 (cancels the working-quay penalty) | — | 5b | landmark |
  | `exchange` | 0.9, half 150 | −0.5, band 80/150 | 1550 | 5b | landmark |
  | `townhall`, `guildhall` | — | +0.4, half 250 | — | 5b | landmark |
  | `cathedral` | — | +0.5, half 300 | — | 7 | landmark (major worship) |
  | `castle` | — | +0.4, half 250 | — | 2 | landmark |
  | `park` | — | +0.2, half 100 | — | 7 | park lot (area) |
  | `tannery`, `dyehouse`, `slaughterhouse` | — | −0.8, band 100/250 | — | 5b | landmark |
  | `planned-frontage` | — | +0.6, band 0/40 | 1600 | (M3a) | street edge (polyline); M2 never places it |

  Implicit terms (no source entity): **periphery** A −0.3 × (1 − min(1, d_in/150 m)), with d_in
  the distance inside the town outline (−0.3 outside it); **floodplain** A −0.4 on land less than
  2 m above the nearest river's surface within 150 m of it; **wind** a stub (`STUBS.md`; resolved
  by M3b, coal smoke): M2 never supplies a wind source, and a call with one fails loudly naming
  the stub.
- **Street factor** s (London 1693/4): plaza frontage and role `main`/spine 1.0 (edge tag `role=main|spine|plaza` or `plaza=1`; generation writes `role`); other
  `street`-or-wider 0.85; `quay` 0.85; `lane` 0.7; `path` 0.5. The **frontage value** of a slot
  is V = C(p) × s(edge) at the slot's frontage point p.
- **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 −0.1, LV_WA
  0.3, LV_WC 1.3 [VERIFY; Step 29c2, ratified by Amendment 25]. Invariant they serve: the §13
  Wealth core/edge gap (≥ 0.3) and decile ratio (≥ 1.5); tune them, not those numbers. The hump h:
  - h(V) = V for V ≤ `LV_RING_V` (0.6, Alexey 2026-12-09; was 0.75, which no town's V reached);
  - above it, h falls linearly to h(1) = LV_RING_V × (1 − drop);
  - drop = lerp(0.10, 0.35) over `era.to` 1600 → 1800 (clamped; 1800 if `era.to` is absent).
    Before 1600 the busiest frontage is still nearly the richest (Hull 1347); by 1800 the rich
    live in a ring just off it (Lesger).

  §6.5.5 adds the noise and the suburb/shanty clamps.
- **Rebuild from the model.** `landValueFromModel(model, layer)` collects the layer's entities
  tagged `attractor=<type>` (position: landmark `at`, node `at`, gate `at`, edge `path`, lot
  `area`), the town outline (§8.1), terrain and rivers, and `era.to`. For every plot frontage
  point, it returns the same C and A (A within §13's tolerance, 0.015 [Amendment 25]) as the field used during generation (paired contract,
  §13 Land value).
- **Interface** (`packages/layers/src/shared/landvalue/`, exported from the layers package):

  ```ts
  type Falloff = { kind: "power"; d0: number; k: number }
               | { kind: "half"; halfM: number }
               | { kind: "band"; fullM: number; zeroM: number };
  interface AttractorSpec { type: string; c?: { w: number; falloff: Falloff };
                            a?: { w: number; falloff: Falloff }; minYear?: number;
                            onlyIfGoods?: string[] /* gates the A term only */ }
  function registerAttractor(spec: AttractorSpec): void;   // refuses a duplicate type
  function attractorSpec(type: string): AttractorSpec | undefined;
  interface AttractorSource { type: string; id?: string /* sort key */; at?: Vec; line?: Polyline;
                              area?: Polygon; weight?: number; goods?: string }
  interface FieldContext { sources: AttractorSource[]; outline: Polygon[];
                           outlineDepth?: (p: Vec) => number;  // signed depth inside the outline, m (< 0 outside); used when the outline has no polygon form (unwalled raster outline)
                           terrain?: Terrain; rivers: WaterBody[]; year: number }
  interface LandValueField {
    at(p: Vec): { C: number; A: number };
    frontage(p: Vec, edge: StreetEdge): { C: number; A: number; V: number; W: number };
  }
  function buildLandValueField(ctx: FieldContext): LandValueField;
  function landValueFromModel(model: Settlement, layer: LayerId): LandValueField;
  function streetFactor(edge: StreetEdge): number;
  function hump(V: number, year: number): number;
  ```

  Pure, deterministic arithmetic: powers come from `math/det.ts`. Sources are evaluated in a
  fixed order (type, then entity id). A source whose type is unregistered is refused, naming the
  type.

#### 6.5.9 Burgage plot layer (`shared/burgage/`) [Amendment 37]

Standalone until the wiring wave (after CP-A-cogrowth). It takes a street graph and returns plots and
buildings. It knows nothing about how the streets were made: current generator, plan-type skeletons
and any later street source produce StreetInput. Idea source: spikes/M2/oracle/b1.ts (ours) after Conzen's
burgage cycle (docs/research/burgage-cycle-density.md); PROVENANCE.md lists the OSM-measured
constants (amendment 37 D4).

```ts
type Ring = [number, number][];                 // settlement-local metres, CCW outer
interface StreetInput {
  edges: { id: string;                         // stable id (streams key on it)
           cls: "market" | "main" | "street" | "lane" | "path";
           path: Ring;                         // polyline; edges share end vertices exactly
           since?: number; until?: number; widenedAt?: number }[];  // years; R-ERA [Amendment 40]
  market: [number, number];                    // demand origin: the main market landmark
  reserved: { kind: "water" | "market" | "yard" | "green" | "castle" | "wall";
              poly?: { outer: Ring; holes: Ring[] }; line?: Ring; width?: number }[];
  landmarks: { kind: string; footprint: Ring }[];   // drawn as given; nothing builds on them
  era: { from: number; to?: number };          // ctx.layer.era; `to` absent → 1800 (FR-39)
}
interface BurgageResult {
  plots: { id: string; edgeId: string; rank: 0 | 1 | 2 | 3 | 4; phase: Phase;
           area: { outer: Ring; holes: Ring[] }; wide: boolean }[];
  buildings: { id: string; plotId: string; role: "front" | "rear" | "backland";
               footprint: Ring }[];
  counts: { edgesFronted: number; edgesUnfronted: number; marketFrontM: number;
            amalgamated: number; rejectedOnReserved: number };
}
type Phase = "institutive" | "repletive" | "climax" | "recessive";
function burgage(input: StreetInput, streams: <M1 sub-stream factory, Section 0>): BurgageResult
```

Rules:
- **Mapping from product classes** (S1): highway → main, street → street, lane → lane. The market
  place boundary (product edges with role `plaza`) → `market`. Footways and paths → path, never
  fronted.
- **Era-dated streets** [Amendment 40]. An edge exists at era.to iff since ≤ era.to < until (absent
  since = era.from, absent until = ∞). burgage() uses only existing edges; plots on an edge get its
  since as their earliest date, so a plot's phase never precedes its street. widenedAt only changes
  drawn width. Producers (skeletons, L1, the current generator via its adapter) may leave the fields
  out: then every edge exists in every era (today's behaviour). Streets appear when the plots they
  serve are taken up (R-ERA).
- **Demand rank.** Rank 0 = `market` edges. Ranks 1–4 = graph distance from `market` over shared
  vertices, cut at settlement-relative breaks: the length-weighted quartiles of the settlement's own
  graph distance. Invariant: on an exemplar-sized town (Alnwick, Ludlow, or a synthetic radial town of
  that size; no OSM data in the repo) the breaks reproduce B1's metre breaks (351/542/721 m) within
  ±15%. Product towns are not held to B1's metres (dense core plus long highways); their breaks are
  logged [Amendment 39]. The breaks scale with
  the settlement, so a 20 km city still has all four ranks. Rank 0 is always fronted, continuous
  and has no setback (D7). `counts.marketFrontM` = fronted market length > 0 whenever a market
  edge exists. If marketFrontM = 0 while a market edge exists, the cause is reported in counts
  (rejectedOnReserved) and is a bug, not a valid result [Amendment 40].
- **Frontage, plots and buildings** follow B1 (SPIKE.md B1, constants in b1.ts): runs fronted by
  rank and class, burgage strips from the kerb to the block's spine or back lane, amalgamation at
  the exemplar rate, one footprint per plot (main range plus optional rear range, union polygon),
  footprint areas from the exemplar quantiles. Invariant: B1's one 0.5 m occupancy raster over the
  whole window does not scale to 20 km, so any raster is local (per block or per tile). Generate
  time stays within the §13 budgets.
- **Era phases.** phase(era.to, rank): institutive before Y1, repletive Y1–Y2, climax Y2–Y3,
  recessive from Y3. High-demand plots reach each phase earlier by ΔR per rank step. Starting
  values (tuned by eye at CP-G-M2-era): Y1 = 1550, Y2 = 1780, Y3 = 1880, ΔR = 50 years. Per-plot
  built cover follows the phase (Koster 2001 after Conzen): institutive 0.10–0.30 (frontage range
  only), repletive 0.30–0.65 (rear ranges and backland infill), climax 0.65–1.0 (courts and yards
  filled). Recessive falls back to the B1/OSM calibration (backland cleared first, frontage last,
  amalgamation up). Invariants: mean plot cover is non-decreasing in era.to up to Y3; recessive is
  not below the B1/OSM band; a 13th-century request never gets backland infill on ranks 3–4.
  These numbers are guidance for the eye, not asserts, until CP-G-M2-era.
- **Determinism**: streams `[seed, layer, "burgage", edgeId]` and `[seed, layer, "burgage",
  plotId]`. Same input → byte-identical result. Nothing is iterated in insertion order of an
  unordered source.
- **Hard validity**: no building on reserved land or landmarks, no overlapping footprints, no
  footprint crossing a street.
