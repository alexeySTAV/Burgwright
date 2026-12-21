# Burgwright M3a — Section 0 C2 to C10 (consumed M2 contracts)

Part of the M3a design doc. File map: `M3a-planned-extension.md`. Section numbers are the doc's own.

### C2 — Planner and WaterSpec (`M2-water-organic-village.md` §7.1–7.2, amendments 1–10)

**7.1 Planner**
```ts
interface SettlementRequest {
  seed: string; name?: string; population: number;            // 1..ORGANIC_MAX_POPULATION
  strategy?: "auto" | "streets" | "village";                    // default auto [M2 Amendment 19: wards removed]
  villageForm?: "auto" | "hamlet" | "street" | "cluster" | "green" | "scattered";
  water?: WaterSpec;
  walls?: "none" | "wall" | "auto"; citadel?: boolean; citadelInside?: boolean;
  castleSite?: "auto" | "edge" | "central";                   // default auto [M2 Amendment 19]
  plaza?: boolean; temple?: boolean; shanty?: boolean; port?: boolean; farms?: boolean;
  approaches?: number;                                          // 1..6; ignored when roads is given
  roads?: { dir: number /* CityParams units: 0 E, 0.5 N, 1 W, 1.5 S */;
            class?: "highway" | "road" | "track"; name?: string }[];   // ≤ 8; dirs ≥ 10° apart [Amendment 1]
  terrain?: TerrainInput;                                       // [Amendment 1]
  era?: { from: number; to?: number };
  culture?: string;                                             // default "western-european" [Amendment 4]
  capital?: boolean;                                            // default false [Amendment 4]
  mint?: boolean;                                               // default = capital; overridable [Amendment 4]
}
type PlanResult = { ok: true; input: GenerateInput; notes: string[] } | { ok: false; refusals: Refusal[] };
function planSettlement(req: SettlementRequest): PlanResult;
function planFromCityParams(p: CityParamsV1): SettlementRequest;    // pure, total
```
- `auto`: population < `VILLAGE_MAX_POPULATION` (800 [VERIFY]) → village, otherwise streets.
- Frame side = clamp(round100(2.5 × builtDiameter + 400), 600, 24 000).
- `notes` lists every flag that was ignored or recorded only (e.g. `farms`).
- Refusals: population out of range, `strategy: "wards"` (removed, M2 Amendment 19), a port without water, an unknown
  culture.
- `culture`, `capital` and `mint` go to the town (or village) layer params; the planner resolves
  `mint = mint ?? capital`. [Amendment 4]
- `CityParamsV1` is the decoded field set of `docs/external/fmg-city-params-v1.md` §2, as a plain
  object.

**7.2 WaterSpec (`base.water` params)**
`base.water` also takes `terrain?: TerrainInput` [Amendment 1]:
```ts
type TerrainInput =
  | { grid: { cellM: number; origin: [number, number]; cols: number; rows: number; heights: number[] } }
      // metres, row-major; must cover the frame; ≤ 1 000 000 cells; resampled bilinearly to the layer grid
  | { hints: { slopeDir?: number /* downhill direction, CityParams units */; slopePct?: number /* 0..15 */;
               elevationM?: number; relief?: "flat" | "rolling" | "hilly" } };
```
Rivers and coast from the WaterSpec are then carved into or raised from it (FR-85); the given terrain
never causes a requested water feature to be dropped.

```ts
interface WaterSpec {
  relief?: "flat" | "rolling" | "hilly";                                   // default "rolling"
  coast?: { dir: number; coverage?: number; shape?: "straight" | "bay" | "headland" };
    // dir in CityParams units: 0 east, 0.5 north, 1 west, 1.5 south (×π rad); coverage 0.1..0.6, default 0.3
  rivers?: { id: string; enter: number; exit?: number | "coast" | "lake" | { joins: string };
             widthM?: number /* 3..400, default 30 */ }[];   // islands removed [Amendment 7]
  lakes?: { id: string; at?: [number, number] /* frame fractions −1..1 */; radiusM: number }[];
  harbour?: { on: "coast" | string /* river or lake id */; sizeM?: [number, number] };
}
```
Validation errors are `invalid-params` refusals that name the JSON path. Examples: an unknown join
target, a join cycle, `exit: "coast"` without a coast, more than 6 rivers or 4 lakes.

### C3 — Crossings (M2 §6.4)

- **Where.** When the straight line from an entry to the centre crosses a water body, search the bank
  within ±`CROSSING_SEARCH_M` (default 3 × width, at least 150 m) of the crossing point. Pick the site
  with the minimum water width, measured perpendicular to the centreline. Ties go to the site nearer
  the centre.
All constants live in one `BRIDGE_PARAMS` object in `tuning.ts`, every value [VERIFY] (source:
`docs/research/medieval-bridges.md`, written without web access). [Amendment 8]
- **Water classes** by width `w` at the site: minor < 8 m (cost 0), small 8–30 m (1), medium
  30–100 m (4), large 100–300 m (10), great > 300 m or a tidal estuary (30). Invariant: cost is
  non-decreasing in `w`, and the class is taken at the site.
- **Minor bridges.** Wherever a street crosses a minor watercourse inside the built area, a bridge
  with span `w + 2` m is placed, with no population gate, no budget and no spacing rule. A moat
  gets one bridge per gate. Invariant: no street crosses water without a crossing edge.
- **Demands.** A major (non-minor) crossing exists only for a demand, and the demand is stored as
  tag `demand=through|straddle|district` on the crossing edge.
  - `through`: an approach road crosses the river within 800 m of the settlement edge.
    Approach crossings within 400 m of each other merge into one demand, with the roads bent to
    the shared site.
  - `straddle`: both banks are built, the smaller bank holds ≥ 600 people, and no bridge lies
    within 250 m of that bank's main-street axis.
  - `district`: a built district across the water holds ≥ 1 200 people and is reached by no other
    demand.
  There is no "fill up to a cap" step, and `bridgeCap` is removed.
- **First bridge.** The first demand becomes a bridge if P ≥ `popMin(class)`: small 300, medium
  2 000 (800 on a trunk road), large 8 000 (4 000 on a trunk road), great 30 000 (capital only).
  Material is timber if `w` < 20 m or P < 3 000, otherwise stone (tag `material`). Below
  `popMin` the fallback applies.
- **Further bridges** come from a budget of P / 3 000 points. Each costs its class cost × monopoly
  (1 for small and medium, 2 for large, 3 for great). Demands are served by descending
  population-served / cost, while all of these hold:
  (a) the demand is not yet served; a `through` demand must lie > 1 000 m along the river from
  every existing bridge;
  (b) spacing along the centreline to every other bridge is ≥ max(200, 4w) m, or ≥ 120 m on small
  rivers;
  (c) the budget is enough;
  (d) a second bridge on a large river needs P ≥ 15 000.
- **Navigation.** If a quay or port is generated on a river, no bridge lies downstream of the port
  head. The lowest bridge above it is tagged `drawSpan=1`.
- **Fallbacks.** Every unbuilt demand becomes exactly one of:
  - a ford, if `w` ≤ 30 m, the river isn't tidal and the route is at most regional;
  - a pontoon (`crossing.type` `bridge` with tag `pontoon=1`), if `w` > 100 m, the route is a trunk
    road and P ≥ 15 000;
  - a ferry otherwise.
  The reason is logged at DEBUG: `popMin`, `budget`, `spacing` or `navigation`.
- **Site within a demand.** Sites within 300 m of the demand's ideal point are scored:
  `−w/w_min − 0.5·d_main/100 + 0.5·on_route + 0.3·near_castle_or_market`, where `d_main` is the
  distance to the main-street axis. A crossing never moves more than 300 m off its route's natural
  line just to save span. Each bridge has a street at both ends, and a gate at the bridgehead if the
  town is walled.
- **Internal bridges** (`straddle`/`district`, no approach road) also need a kept lot within
  `BRIDGE_LOT_REACH` (120 m, i.e. the bridgehead stub plus one lot depth) of each end, after lot
  selection. If not, the bridge is removed, its demand falls back, and the street pruning runs again.
- The town strategy uses these rules. [M2 Amendment 19]
  Villages use them too: a village of ≥ 300 people may now bridge a small river.
- **Geometry.** A ford or ferry edge runs straight across the water. Ford `widthM` equals the road
  width (≥ 2), and both ends are `landing` nodes on the bank. Bridge ends may be `bridgeHead`.


### C4 — Lots, walls, districts (M2 FR-32, FR-33, FR-38)

- FR-32 [REQUIRED] — Blocks come from the faces of the planarized street graph, clipped by water and the
  frame; a block is the part of its face within reach of its lots (COVER_REACH_M) plus the land they
  enclose, and a face holding no lot is no block. [M2 Amendment 15] Lots come from block subdivision along frontage: strips perpendicular to the frontage edge. In
  organic towns there is no interior remainder: every piece of a block belongs to a street-fronting
  plot (M2 §6.5.1 step 8) [M2 Amendment 23]; elsewhere an interior remainder becomes `yard`/`open` lots, each
  with a valid `frontage`. Blocks stay
covered (INV-L3): any step that removes lots from a kept block (pruning, served-street passes,
amalgamation, dropped slivers) gives the freed land to an adjacent lot of the same block that shares
its frontage, or, failing that, makes it a `yard` lot tagged `garden=1`; a block left with no lot
is removed (and its streets per the served rule) only when it lies outside the town outline;
inside the outline it becomes `yard` lots tagged `garden=1, orchard=1`, cut per its frontages like any
remainder. [M2 Amendments 12, 19] Freed land no lot can take (mean width under COVER_THIN_M, 0.75 m, or a merge that would overlap
another lot or not be simple) is cut out of the block, splitting it if needed, and becomes street or
open margin. [M2 Amendment 15] A block too deep for
  its lot depth gets a lane inserted before it is subdivided. In organic towns lots are cut as series plots (M2 §6.5.1 step 8) and are not re-plotted; wealth picks
  the household type and amalgamation (M2 §6.5.5) [M2 Amendment 23]. The depth rule is unchanged.
- FR-33 [REQUIRED] — Walls: the `none | wall | auto` param. The default is `none`; `auto` (population
  ≥ `WALLS_AUTO_POPULATION`) applies only when requested. The wall line is a smooth ring
  tight around the **core**. It starts from the footprint polygon of the organic town (M2 §6.5.1 step 3) [M2 Amendment 20].
  It is offset outward 15 m and simplified to 8–40 vertices, with no interior angle under 100°.
  Inward noise ≤ 5% of the radius keeps it from being a perfect polygon. It may be concave; it is not
  the convex hull. It never follows suburb arms. [M2 Amendments 1, 19] Land inside the wall that no lot
  holds after lot selection (between the outermost lots and the wall, or a face with no lot) becomes
  `yard` lots tagged `garden=1, orchard=1` (orchards and kitchen gardens; `orchard=1` marks intra-mural
  land a later planned layer may build over), so INV-T1 holds inside the wall. It is open at
  water, so `Wall.closed` is false when it ends at the bank. Every street that crosses the wall line
  crosses at a `Gate`; lanes that would cross it elsewhere are cut back.
- FR-38 [REQUIRED] — Districts for every settlement: polygons that hug the built-up area (the union of
  their lots, closed by +8 m / −4 m offsets), never road corridors or empty land, with `use`
  from `core`, `market`, `castle`, `suburb`, `waterfront`, `shanty`, `green`, `farmstead`,
  `religious`. Each connected component of a union is its own district.
- **Town outline** [M2 Amendment 19, §8.1]: for a walled town, the area inside the town wall. The outline
  closes along the bank where the wall is open at water. For an unwalled town, it is the footprint
  polygon of the organic town (M2 §6.5.1 step 3) [M2 Amendment 20]. Suburb, shanty and farm lots are outside it. Both are minus water.
- INV-T1 [M2 Amendment 19]: inside the town outline there is no empty disk of radius > `HOLE_MAX_R_M` (25 m [VERIFY]). These cover a point: a non-demolished lot of any use (gardens and yards included), a street carriageway, the plaza. Water bodies with their 3 m bank clearance and land steeper than 12% also cover it. So do landmark footprints and wall or citadel-wall corridors (wall width + 2 m). Every other point is empty. The check measures, on a grid of step ≤ 5 m, the distance to the nearest covered point. Town layers only; villages are exempt.
- INV-T2 [M2 Amendment 19; M2 Amendment 28]: take the perimeter of a `castle` footprint together with its `esplanade=1` lots. Leave out the parts on water or on the town wall. Along at least half of the rest, a core lot or a street carriageway lies within 20 m.
- FR-34 (castle site) [M2 Amendment 19]: `castleSite: auto | edge | central`. `auto` picks per seed.
  The town reaches an edge castle (INV-T2). A central castle has the main market on its approach axis.
  Its plaza lies 100–250 m from the castle gate [M2 Amendment 27]. A castle with baileys is 0.5–2 ha
  (P < 5 000) or 1.5–6 ha, with a 15–30 m esplanade on the town side.
- FR-39 [REQUIRED] — Everything M2 generates carries an `era` on its layer: default
  `{from: 1100, to: 1800}`, overridable through `GenerateInput.era` (M1 amendment 4), which the planner fills from
  `SettlementRequest.era`.

### C5 — M2 presets, invariants, strategy params (M2 §7.3–7.5)

**7.3 Presets (strategy ids in parentheses)**
| id | layers | default frame | notes |
|---|---|---|---|
| `hamlet` | base (`base.water`), village (`village.forms`, form hamlet, P 25) | 800 m | |
| `village` | base, village (form auto, P 300) | 1 600 m | |
| `river-village` | base (one river), village (auto, P 300) | 1 600 m | exercises fords and ferries |
| `town` | base, town (`organic.streets`, P 4 000, walls none) | 3 000 m | |
| `walled-town` | base, town (P 6 000, walls wall, citadel) | 3 000 m | |
| `river-town` | base (one river), town (P 8 000, walls none) | 3 500 m | |
| `confluence-town` | base (two rivers, one joining the other), town (P 12 000) | 4 000 m | |
| `port-town` | base (coast, harbour), town (P 10 000, port, walls wall) | 4 000 m | |
| `city` | base (river + coast), town (P 40 000, walls wall, citadel, shanty) | 8 000 m | |

The village/town layer's `population` param must fit inside the frame. If it doesn't, the
strategy refuses and suggests `planSettlement`. The `empty` and `test-hamlet` presets from M1 remain.

**7.4 M2 invariants (registered by `registerLayers`)**
| id | rule |
|---|---|
| INV-W1 | Sampled every `cellM` along a river centreline, terrain height is non-increasing downstream (tolerance 0.1 m). |
| INV-W2 | Each end of a river centreline lies on the frame edge, on the boundary of a sea or lake body, or inside the area of the body named in its `joins` tag. |
| INV-W3 | Water bodies overlap only where a `joins` tag links them. |
| INV-L1 | Non-demolished lots do not overlap; pairwise intersection area ≤ 0.5 m². |
| INV-L2 | Each lot lies inside its block (area outside ≤ 0.5 m²), and blocks do not overlap. |
| INV-L3 | Each non-demolished block is covered by its lots: block area minus the union of its lots that are non-demolished or were demolished by another layer ≤ max(5 m², 1% of the block area); a non-demolished block with no such lot is a violation. [Amendment 12] "Block" is the block as FR-32 defines it (its lots' reach, unplottable slivers cut out). [M2 Amendment 15] |
| INV-C1 | A gate lies within 0.5 m of its wall's path and of its street edge. Every non-demolished street edge that crosses a wall path crosses it within 2 m of a gate on that wall. |

All of them support scoped mode, following the M1 §7.5 contract.

**7.5 Strategy params**
Each strategy's ParamSpec is JSON-typed for structured values (WaterSpec), and its validator lives
in the layers package. Unknown keys are refused. The full key list per strategy is the union of the
`SettlementRequest` fields that the planner routes to that layer. `planSettlement` is the
documented way to build them, and the CLI `presets` command lists them.

### C6 — Building derivation (M2 §6.6)

The stream is `[seed, "buildings", lotId]`, as in M1 §8.5. Each case below picks its shapes from
that stream.
- **Households** [M2 Amendment 23]: M2 town lots tagged `household=<type>` derive household buildings
  (street range on the full frontage, attached wing to a per-rank built depth, outbuildings, open
  tail or an era-scaled back court [M2 Amendment 25], corner houses square to the owner frontage,
  an L only at corners within 90 ± 10° [M2 Amendment 28]); lots
  without the tag, including every M3a planned lot, use the cases below, unchanged.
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
- **Built cover** [M2 Amendments 12, 21, 23]: for the M2 layer, core districts 35–50% and suburb
  districts 20–35% (median over 5 seeds of `town`, `walled-town`, `city`); Amendment 21's measured
  45–60% / 25–40% (today's footprints) is the reference for later era layers. These ranges are the
  invariant the constants serve; tune the constants, not the ranges.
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


### C7 — Culture profiles (M2 §6.8)

```ts
interface CultureProfile {
  id: string;
  worship: Record<"principal" | "major" | "minor" | "village", { type: string; names: string[] }>;
  names: { market: string; castle: string; marketCross: string };
  streets: { bridge: string[]; castle: string[]; worship: string[] };   // spine names, §6.5.7 [Amendment 5]
  marketGoods: { goods: string; name: string }[];          // order = siting priority after `fish`
  civic: { type: string; use: "civic" | "religious"; minPopulation: number;
           minYear?: number;                                   // [M2 Amendment 24] vs era.to
           site: "market" | "cathedral" | "gate" | "quay" | "main-street" | "edge" | "core";
           requires?: ("port" | "major-worship" | "mint")[];
           areaM2: [number, number]; name: string }[];
  noxious: { kind: string; minPopulation: number;              // [M2 Amendment 24]
             site: "downstream" | "gate"; name: string }[];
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
| `exchange` | civic | 25 000 | main-street | | The Exchange (minYear 1550) [M2 Amendment 24] |
| `almshouse` | civic | 5 000 | edge | | Almshouses |
| `mint` | civic | — | core | mint | The Mint |

Noxious trades [M2 Amendment 24]: `tannery` (P ≥ 1 500, downstream, "Tan Yard"), `dyehouse`
(P ≥ 6 000, downstream, "Dye House"), `slaughterhouse` (P ≥ 4 000, gate, "Slaughterhouse").

Profile ids and landmark types are open strings; adding a profile is adding a module. Mixed
profiles (e.g. by district) are roadmap OQ-2, not M2. No school building in M2: pre-modern grammar
teaching happened in churches.


### C8 — M2 data conventions and size model (M2 §8)

M2 adds **no** schema fields. It uses M1's v1 model as amended. The M2 conventions on top of it:

**8.1 Conventions**
- Layer ids in presets: `base`, `village` or `town`.
- Tags in use:
  - water: `joins=<id>`;
  - walls: `role=town|citadel`;
  - lots: `informal=1`, `wealth=<0.00–1.00>` [Amendment 4]; [M2 Amendment 23] `household=cottage|row-house|shop-house|hall-house|workshop|smithy|merchant|inn|warehouse`,
    `rank=1|2|3|4` (street rank of its frontage), `corner=<edge id>` (second frontage),
    `back=<quay edge id>` (through plot), `shop=1` (ground-floor commercial);
  - buildings: `use` per M2 §6.6 (`house`, `wing`, `outbuilding`, `warehouse`, `inn-wing`, `barn`),
    tag `pend=1` [M2 Amendment 23];
  - landmarks: `rank=cathedral|parish` (major/minor worship in the profile), `goods=fish|cattle|hay|corn` [Amendment 4];
  - any entity: `attractor=<type>` (an M2 §6.5.8 registry type) [M2 Amendment 24];
  - lots: `trade=tannery|dyehouse|slaughterhouse` [M2 Amendment 24];
  - layer params echo: `farms=requested`.
- Landmark `type` values: `market`, `church`, `cathedral`, `castle`, `tower`, `well`, `cross`;
  [Amendment 4] `townhall`, `guildhall`, `bishops-palace`, `hospital`, `customhouse`, `almshouse`,
  `mint`; [M2 Amendment 24] `exchange`, `tannery`, `dyehouse`, `slaughterhouse`; plus whatever a
  culture profile names.
  District `use` values as in FR-38. Lot `use` values: `residential`, `commercial`,
  `agricultural`, `religious`, `civic`, `open`, `yard`. In organic towns `commercial` is not used.
  Commercial use is the `shop=1` tag on a residential plot [M2 Amendment 23].

**8.2 Size model (`layers/src/size/`)**
Every constant lives in `tuning.ts` with its invariant and is marked [VERIFY].
| Quantity | Rule | Invariant |
|---|---|---|
| households | P / `HOUSEHOLD_SIZE` (village 5.0, town 4.5) | a pre-industrial household is 4–6 people |
| residential lots (towns) | households / `HOUSEHOLDS_PER_LOT` (core 1.8, suburb 1.2) | a lot holds 1–2 households; denser in the core |
| farm lots (villages) | households × 0.85, the rest are cottages | most village households farm |
| non-residential share | 12% of lots in villages; in towns 4% [VERIFY] (civic, religious, open; shops are `shop=1` on residential plots) [M2 Amendment 23] | civic and religious lots exist but are a minority |
| built-area estimate | lots × mean lot area / 0.65 (streets and open space); mean lot area from `LOT_DIMS` (core: mean series plot width ≈ 6.5 m × core depth 20–30 m) [Amendments 6, M2 23, M2 25] | gross density of a walled town about 150–300 people/ha; villages 10–40 people/ha |
| `WALLS_AUTO_POPULATION` | 2 000 | most towns past market-town size were walled |
| `CATHEDRAL_POPULATION` / `PARISH_POPULATION` | 20 000 / 3 000 | about one parish per few thousand people |
| `SHANTY_SHARE` | 6% of P | informal fringe is a small minority |
| `MARKET_EXTRA_POPULATION` | 2 000 | one secondary market per 2 000 inhabitants above 3 000, at most 5 (FR-35) [M2 Amendment 27; was 12 000]; RF R15: trade towns of 6–10k had 3–4 markets |
| `BRIDGE_LOT_REACH` | 120 m [VERIFY] | the bridgehead stub plus one lot depth [Amendments 7, 8] |
| `BRIDGE_PARAMS` | §6.4 | water classes, popMin, budget, spacing, fallbacks; all [VERIFY] [Amendment 8] |
| `WEALTH_MERCHANT` | 0.7 | roughly the top 15–25% of core lots are merchants' [Amendment 4] |
| `ORGANIC_MAX_POPULATION` | 80 000 | measured against §13 [Amendment 3]: P 80 000 = 33–42 s, ≤ 1.1 GB; P 95 000 = 92–122 s; P 150 000 = 261 s, 1.9 GB |

### C9 — geom2 boolean contracts (M2 FR-04, §6.9, amendment 12)
- polygon-clipping is called only through `geom2/boolean.ts`, which re-quantizes its output to the
  0.1 m grid and drops slivers under 1 m². Every call is bounded by a step budget; a call over
  budget throws `PcBudgetError`, which `tryOp` treats like any clipper error (next snap/shift).
- `toPc` despikes the outer ring and every hole at the same default threshold, never at a
  per-hole value.
- `intersectConvex(subject, convex)` returns exactly `subject ∩ convex` for any subject, including
  holes that cross or touch the convex boundary.

### C10 — Land-value field (M2 §6.5.8, FR-45) [M2 Amendment 24; restated verbatim 2026-12-09]

- FR-45 [REQUIRED] — Land-value field [Amendment 24] (§6.5.8): town layers build a commercial
  field C and an amenity field A from registered attractor sites, before plots. Street rank,
  wealth, household and plot width follow from it (§6.5.1 step 8, §6.5.5). Every attractor
  source entity carries tag `attractor=<type>`. `landValueFromModel` rebuilds the field from the
  model. Villages have no field.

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
  point, it returns the same C and A (A within M2 §13's tolerance, 0.015 [Amendment 25]) as the field used during generation (paired contract,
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

---
