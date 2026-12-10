# Burgwright M3a — Planned Extension and Population Across Eras — Design Document

**Produced by:** spec-to-design-doc-v4 (milestone mode, interview with Alexey 2026-11-24)
**Date:** 2026-11-24
**Status:** Approved by Alexey 2026-11-24. Every growth-model share, threshold and size constant is a
starting value for review at CP-M3a (Alexey: "can't test the numbers for now, I need to see that first").
**Intended consumer:** AI agent (one fresh agent per step card in §10)
**Milestone:** M3a — roadmap step 8 (planned layer), OQ-7 (population across era layers), roadmap
open question 5 (bridges after 1800). M3 was split by Alexey on 2026-11-24: M3b covers steps 10 (+W1)
and 11 and ends at CP2.
**Depends on:** `M1-headless-core.md` (done, amendments 1–4), `M2-water-organic-village.md` (done,
amendments 1–12)
**Amendments:** [1](M3a-planned-extension-amendment-1.md) (2026-11-26, CP-M3a review: performance, map legend, preset splits, served streets, villa quarter, E shape; folded in), [2](M3a-planned-extension-amendment-2.md) (2026-11-26, infill of empty town blocks; folded in), [3](M3a-planned-extension-amendment-3.md) (2026-11-28, CP-M3a2: filled blocks, European blocks and patchwork, baroque guarantees, M2 am. 12 restated; folded in), [4](M3a-planned-extension-amendment-4.md) (2026-12-03, residual pieces leave the block-shape metric — confirmed at CP-M3a3 by amendment 5; fix card 24b2; folded in), [5](M3a-planned-extension-amendment-5.md) (2026-12-03, CP-M3a3 calibration: baroque cover band, corridor separation and shape pool, villa lots in pairs, E/O tolerance, orientation metric, no radial diagonals; cards 25b, 25c; folded in), [7](M3a-planned-extension-amendment-7.md) (2026-12-03, corridor-separation exemption only for corridor-seeded streamlines; [8](M3a-planned-extension-amendment-8.md) (2026-12-04, CP-M3a3: ring only if bursting, inside first, compact E, INV-P8 no holes, no-delete rule, orientation report-only; approved, folded in; cards 27a–27e after M2 26g); card 25b2; folded in), [6](M3a-planned-extension-amendment-6.md) (2026-12-03, ratifies Steps 21n, 21o, 21p: wide percée search, lanes stop at kept lower streets, 24 m clearance threshold; folded in), [9](M3a-planned-extension-amendment-9.md) (2026-12-08, burst share counts streets and squares; card 27b; approved, folded in) Section 0 C4, C6, C8 updated for M2 Amendment 23 (2026-12-09, household plots and buildings). Section 0 C7, C8 updated and C10 added for M2 Amendment 24 (2026-12-09, land-value field; contract only, no M3a cards). Section 0 C6, C8, C10 updated for M2 Amendment 25 (2026-12-09, research fidelity; contract only, no M3a cards). Section 0 C8 and the FR-34 restatement updated for M2 Amendment 27 (2026-12-09, reserves and frontage; contract only, no M3a cards).

Read `AGENTS.md` first. This doc is self-sufficient: Section 0 restates every upstream contract M3a
uses. Do not open the M1 or M2 docs.

---

## Section 0 — Consumed Contracts

Each entry is copied verbatim from the owning doc's current text (headings inside an entry were
turned into bold labels so they don't clash with this doc's numbering). A `§` or FR number inside
an entry refers to the upstream doc, not to this one. If an entry is wrong or
incomplete, report it; don't read the upstream doc.

### C1 — M1 core contracts (`M1-headless-core.md`, amendments 1–4; text as restated verbatim in M2's Consumed contracts, 2026-11-18)

**Public surface.** `@burgwright/core` (index), `@burgwright/core/geom` (types, quantize, basic,
predicates, `SpatialGrid`, clip), `@burgwright/core/math` (det.ts: `sin cos tan asin acos atan atan2
exp log pow hypot` — the only allowed trig). Every `register*` function takes an optional trailing
`reg?: Registries`. The CLI applies `packages/cli/src/plugins.ts` (array of `(reg) => void`) at startup.

**Determinism.** `streamFor(seed, ...path)` / `ctx.rng(...path)`; a stream depends only on (seed,
path). Layer streams are rooted at `[settlementSeed, layer.seedKey]`. Coordinates are quantized to
0.1 m when they enter the model. detlint forbids `Math.random`, `Date.now`, `new Date`,
`performance.now`, `crypto.*` random, and direct transcendental `Math.*`, in `packages/*/src` except
cli. Iteration order must be defined (sorted keys / ids).

**Strategies, presets, generation (M1 §7.3):**
```ts
interface LayerStrategy {
  id: string;                    // "base.empty", "test.hamlet", later "organic.wards", ...
  version: number;
  kind: string;                  // the layer kind it produces ("base", "village", "organic", ...)
  params: ParamSpec;
  generate(ctx: LayerContext): LayerOutput;
}
interface LayerContext {
  layer: Layer;                  // includes params, seed, generation
  below: ReadonlyModel;          // frozen view of all lower layers (with demolitions applied so far)
  frame: Rect;
  rng(...path: (string | number)[]): Rng;   // rooted at [settlementSeed, layer.seedKey]
  ids: IdAllocator;
  signal?: AbortSignal;          // strategies check it between phases
  log: Logger;
}
interface LayerOutput {
  entities: Partial<{ [K in EntityKind]: EntityOf<K>[] }>;   // ids from ctx.ids, layer = ctx.layer.id
  terrain?: Terrain;             // only the bottom layer may set terrain
  demolish: { kind: EntityKind; id: Id; reason: string }[];
}
// generate(ctx) may instead return { refuse: { message: string } } — an expected failure (spec not
// satisfiable); generate()/layer.regenerate turn it into a `strategy-failed` refusal naming the
// strategy. Throwing stays a programmer error. [Amendment 3 C5]
interface Preset {
  id: string; summary: string;
  frame: Rect;                   // default frame; may be overridden by GenerateInput
  layers: { id: LayerId; kind: string; strategy: string; params: Json;
            era?: { from: number; to?: number }; culture?: string }[];
}

function registerStrategy(s: LayerStrategy): void;
function registerPreset(p: Preset): void;
interface Registries {
  strategies: Map<string, LayerStrategy>; presets: Map<string, Preset>;
  operations: Map<string, OperationDef>; invariants: Map<string, Invariant>;
  migrations: MigrationRegistry;
}
function createRegistries(): Registries;     // empty, for isolated tests
const defaultRegistries: Registries;         // what the register* functions write to
class StrategyError extends Error { code: string; strategy: string; entity?: { kind: EntityKind; id: Id } }
function generate(input: GenerateInput, opts?: GenerateOptions): GenerateResult;
interface GenerateInput { preset: string; seed: string; params?: { [layerId: string]: Json };
                          name?: string; frame?: Rect;
                          era?: { [layerId: string]: { from: number; to?: number } } }
// era overrides the preset's era for the named layers (1000..1950, to ≥ from); unknown layer or
// out-of-range → invalid-params. Strategies read ctx.layer.era. [Amendment 4]
interface GenerateOptions { logger?: Logger; signal?: AbortSignal; registries?: Registries }
type GenerateResult = { ok: true; model: Settlement; violations: Violation[] }
                    | { ok: false; refusals: Refusal[] };   // unknown preset, bad params, aborted
```

**Buildings.** `deriveBuildings(model, lotId, opts?: { logger?: Logger }): BuildingShape[]`
(`[]` for unknown/demolished lots); `interface BuildingShape { lot: Id; footprint: Polygon;
storeys?: number; use?: string; id?: Id }`; stream `[seed, "buildings", lotId]`; dispatches on
`lot.use`. M2 owns its implementation in core `derive/` (FR-03).

**Invariants (M1 §7.5).** `interface Invariant { id; summary; kinds: EntityKind[]; check(model,
scope: "all" | { ids, bbox }): Violation[] }`; `registerInvariant(inv, reg?)`; scoped and full
modes must find the same violations involving changed entities. M1's built-ins:

| id | rule |
|----|------|
| INV-01 | Every reference resolves to an existing entity of the right kind. References point only to the same or a lower layer, except demolition markers. |
| INV-02 | All geometry lies inside the frame. |
| INV-03 | Polygons are simple, with ≥ 3 distinct vertices, area > 1 m², and the outer ring counter-clockwise with holes clockwise. Polylines have ≥ 2 distinct points. |
| INV-04 | No protected entity is demolished. |
| INV-05 | No lot, building, landmark point, street edge or rail edge enters the **interior** of a water body's area (touching the boundary is allowed — quays, banks). Exception: an edge with a `crossing` must enter the interior of the water body named in `crossing.over`, and no other water body; both its end nodes lie outside every water interior; and its crossing type must be allowed for that water type (§8.4). |
| INV-06 | Every lot's boundary comes within `FRONTAGE_TOLERANCE_M` (1.0 m [VERIFY]) of the carriageway edge of its `frontage` street edge — the edge's `path` offset by `widthM / 2`; i.e. some lot-boundary point lies within `widthM / 2 + FRONTAGE_TOLERANCE_M` of the path. |
| INV-07 | The non-demolished street graph is connected; edges of every crossing type, ferries included, count as connections. Isolated components are allowed only when they touch the frame edge (they represent roads leaving the map). |
| INV-08 | Each street edge's `path` starts at its `from` node and ends at its `to` node (exact after quantization). The same holds for rail edges. Both end nodes of a street edge with `crossing.type` `ford` or `ferry` have `type: "landing"`, and every `landing` node is an end of at least one ford or ferry edge (bridge ends may, but need not, be `bridgeHead`). [Amendment 2] |

Crossing rules (M1 §8.4): `interface Crossing { type: "bridge" | "ford" | "ferry"; over: Id }`; a
ford only over a `river` and `widthM` ≥ `FORD_MIN_WIDTH_M` (2); ferry and bridge over any water type;
an edge without a crossing never enters water; a `quay` never has a crossing.
Rebinding (M1 §8.6): per-kind `REBIND_TOLERANCE_M[kind]` in `core/src/ops/rebind.ts` (M2 tunes the
values, FR-83). `FRONTAGE_TOLERANCE_M` = 1.0.

**Model (M1 §8.1–8.4):**

**C.8.1 Frame and geometry**
- The frame is a rectangle `{ minX, minY, maxX, maxY }` in metres. x points east and y points north,
  so the frame's own y axis runs up; renderers flip it. The default frame for presets is centred on
  the origin. Each side must be > 0 and ≤ 24 000.
- `Vec = [number, number]`, quantized to 0.1 m (10 cm grid; see DECISIONS.md). `Ring = Vec[]` is implicitly closed, with no
  repeated last point. `Polygon = { outer: Ring; holes?: Ring[] }`. `Polyline = Vec[]`.
- `Rect = { minX, minY, maxX, maxY }`.

**C.8.2 Top level**

```ts
interface Settlement {
  format: "burgwright.settlement";
  schemaVersion: 1;
  name: string;
  seed: string;
  preset: string;
  frame: Rect;
  culture?: string;
  meta: {
    core: string;                              // @burgwright/core version that generated it
    source?: { kind: "cityParams-v1"; fragment: string };   // reserved for M4
  };
  revision: number;                            // 0 after generate
  layers: Layer[];                             // bottom → top; index 0 is the base layer
  terrain: Terrain | null;
  water: Record<Id, WaterBody>;
  districts: Record<Id, District>;
  streetNodes: Record<Id, StreetNode>;
  streetEdges: Record<Id, StreetEdge>;
  blocks: Record<Id, Block>;
  lots: Record<Id, Lot>;
  buildings: Record<Id, Building>;             // stored (edited) buildings only
  landmarks: Record<Id, Landmark>;
  walls: Record<Id, Wall>;
  gates: Record<Id, Gate>;
  railNodes: Record<Id, RailNode>;
  railEdges: Record<Id, RailEdge>;
  stations: Record<Id, Station>;
  edits: EditRecord[];                         // sorted by seq
  nextEditSeq: number;
}
type EntityKind = "water" | "districts" | "streetNodes" | "streetEdges" | "blocks" | "lots"
  | "buildings" | "landmarks" | "walls" | "gates" | "railNodes" | "railEdges" | "stations";
```

**C.8.3 Layers and ids**

```ts
type LayerId = string;          // ^[a-z][a-z0-9-]{0,31}$, unique; e.g. "base", "village", "planned"
interface Layer {
  id: LayerId;
  kind: string;                 // registry-checked open string
  strategy: { id: string; version: number };
  params: Json;
  seed?: string;                // per-layer seed override (set by layer.regenerate)
  generation: number;           // 0 at generate; +1 on every regeneration
  era?: { from: number; to?: number };   // calendar years, 1000..1950
  culture?: string;
  locked: boolean;
}
```

- **Generated ids** are `<layerId>.<generation>.<prefix><n>`. `n` is a base-36 counter per
  (layer, generation, prefix), assigned in the strategy's deterministic creation order.
- **Edit-created ids** are `e<seq>.<prefix><n>`. They are kept across replay (§7.1.4).
- Prefixes: `wa` water, `d` district, `sn` streetNode, `se` streetEdge, `b` block, `l` lot, `h` building,
  `m` landmark, `wl` wall, `g` gate, `rn` railNode, `re` railEdge, `st` station. No prefix is the start
  of another prefix; the validator refuses an id whose prefix does not match its kind.
- Because the generation counter is part of the id, an id from a superseded generation can never
  silently bind to a different entity. Consumers treat ids as opaque.

**C.8.4 Entities**

Common fields for all entities:
```ts
interface EntityBase {
  id: Id; layer: LayerId; origin: "generated" | "edit";
  name?: string; protected?: true; demolishedBy?: LayerId; tags?: Record<string, string>;
}
```

| Kind | Specific fields |
|------|-----------------|
| `Terrain` (not an entity) | `{ cellM: number; origin: Vec; cols: number; rows: number; heights: number[] }`. Heights are row-major, in metres, quantized to 0.1. |
| `WaterBody` | `type: "sea" \| "river" \| "lake" \| "canal" \| "basin" \| "pond"`; `area: Polygon[]`; `centreline?: Polyline` (rivers and canals; its direction is the flow direction); `widthM?: number` |
| `District` | `area: Polygon`; `use: string` (open, e.g. `core`, `residential`, `market`, `industrial`, `docks`, `farmland`); `wealth?: number` (0..1) |
| `StreetNode` | `at: Vec`; `type?: "junction" \| "end" \| "gate" \| "bridgeHead" \| "landing" \| "frameEdge"` (`landing`: bank end of a ford or ferry) |
| `StreetEdge` | `from: Id`; `to: Id`; `class: "path" \| "lane" \| "street" \| "avenue" \| "boulevard" \| "highway" \| "quay"` (`quay`: waterside street along a bank; lots may front it; never has a `crossing`); `path: Polyline`; `widthM: number`; `crossing?: Crossing` |
| `Block` | `area: Polygon`; `district?: Id` |
| `Lot` | `area: Polygon`; `block: Id`; `frontage: Id` (street edge); `use: string` (open, e.g. `residential`, `commercial`, `religious`, `civic`, `industrial`, `agricultural`, `open`, `yard`); `buildings: "derived" \| "stored"`; `density: number` (0..1); `storeys?: number` |
| `Building` | `lot: Id`; `footprint: Polygon`; `storeys?: number`; `use?: string` |
| `Landmark` | `type: string` (open, e.g. `chapel`, `church`, `cathedral`, `market`, `townhall`, `castle`, `well`, `monument`); `at: Vec`; `footprint?: Polygon`; `lot: Id \| null` |
| `Wall` | `path: Polyline`; `closed: boolean`; `type: "palisade" \| "wall" \| "bastioned"` |
| `Gate` | `wall: Id`; `at: Vec`; `street?: Id` |
| `RailNode` | `at: Vec`; `type: "end" \| "junction" \| "buffer" \| "frameEdge"` |
| `RailEdge` | `from: Id`; `to: Id`; `class: "main" \| "branch" \| "siding" \| "yard" \| "tram"`; `path: Polyline`; `crossing?: Crossing` (v1 validator accepts only `type: "bridge"` on rail edges; M3 may widen) |
| `Station` | `type: "halt" \| "through" \| "terminus" \| "goods"`; `at: Vec`; `footprint?: Polygon`; `railNodes: Id[]` |

```ts
interface Crossing { type: "bridge" | "ford" | "ferry"; over: Id /* water body */ }
```
A **ford** may only cross a `river` and needs `widthM` ≥ 2 [VERIFY]; a **ferry** may cross any water
type (its `path` is the ferry route); a **bridge** may cross any water type. An edge without a
`crossing` never enters water.

Kinds that M1 strategies do not populate (districts, blocks other than the hamlet's, walls, gates,
rail, stations) are still fully typed and validated. M2 and M3 rely on them. Adding a field later is
an amendment to this doc plus a migration if the field is required.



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
is never used to drop a requested water feature.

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
  tight around the **core**: the footprint polygon of the organic town (M2 §6.5.1 step 3) [M2 Amendment 20], offset outward 15 m, simplified to 8–40 vertices, no interior angle under
  100°, inward noise ≤ 5% of the radius so it is not a perfect polygon. It may be concave; it is not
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
- **Town outline** [M2 Amendment 19, §8.1]: for a walled town, the area inside the town wall (closed along
  the bank where the wall is open at water); for an unwalled town, the footprint polygon of the organic town (M2 §6.5.1 step 3) [M2 Amendment 20]. Suburb, shanty and farm lots are outside it. Both are minus water.
- INV-T1 [M2 Amendment 19]: inside the town outline there is no empty disk of radius > `HOLE_MAX_R_M` (25 m [VERIFY]). Empty = not covered by a non-demolished lot (any use, gardens and yards included), a street carriageway, the plaza, a water body plus its 3 m bank clearance, land steeper than 12%, a landmark footprint, or a wall or citadel-wall corridor (wall width + 2 m). Measured on a grid of step ≤ 5 m by the distance to the nearest covered point. Town layers only; villages are exempt.
- INV-T2 [M2 Amendment 19; M2 Amendment 28]: along at least half of the perimeter of a `castle` footprint together with its `esplanade=1` lots that is not on water or the town wall, a core lot or a street carriageway lies within 20 m.
- FR-34 (castle site) [M2 Amendment 19]: `castleSite: auto | edge | central`; `auto` picks per seed; an edge castle is reached by the town (INV-T2); a central castle has the main market on its approach axis, the plaza 100–250 m from the castle gate [M2 Amendment 27]; castles with baileys are 0.5–2 ha (P < 5 000) or 1.5–6 ha, with a 15–30 m esplanade on the town side.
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

## Section 1 — Project Identity

Roadmap objective, in one line: *a settlement generator and editor from hamlets to industrial port
cities, water-first, built as a stack of era layers.* M3a adds the first era layer above the
medieval town: the **planned extension**. Where the walls were demolished it lays a ring boulevard,
extends the old gate roads as avenues, and fills new land with grid or radial perimeter blocks bent
to rivers and coasts. Optionally it cuts Haussmann-style avenues (percées) through the old core.
Before 1800 it can instead add a baroque new town (Neustadt). M3a also adds the **city planner**
(`planCity`), which takes a final population, a target year and flags and splits the population
across era layers (roadmap OQ-7), and the **post-1800 bridge rules**. Everything ships in
`@burgwright/layers`, the M2 plugin package. M3b adds rail and industry on top.

---

## Section 2 — Behavioral Specification

1. Given a city request (seed, final population up to 300 000, target year 1300–1930, flags and
   water), `planCity` returns a `GenerateInput` whose layers are the base layer, the medieval town
   and, when the year and population call for it, a planned layer. Generating it gives a
   settlement valid under every M1, M2 and M3a invariant, byte-identical for identical input.
2. The population is split across layers by a growth model: the medieval core keeps the share it
   had when the extension began (never more than 80 000), and the planned layer carries the rest.
   Shares meant for M3b layers (industry) go to the planned layer until M3b exists, and the planner
   says so in its notes.
3. Flags M3a accepts but does not yet build (`rail`, `industrial`, `canals`) are validated and
   reported in the notes; they never silently vanish.
4. From 1800 on, a walled town that gets a planned layer loses its town wall and gates. A ring
   boulevard runs along the old wall line, its junctions sit where the gates were, and the gate
   roads continue outward as avenues.
5. Outside the ring, new streets follow a field that blends grids aligned to the river banks and
   coast, grids aligned to the avenues and the ring, and (for radial cities) a radial pattern around
   the old core. Streets form perimeter blocks of 4–6-storey apartment houses around courtyards,
   with villas at the wealthy outer edge in later years.
6. Medieval suburbs and shanties in the way of the extension are demolished. Landmarks of earlier
   layers are never demolished, and neither are their lots.
7. In large or capital cities after 1853, 1–3 straight avenues are cut through the medieval core
   from ring junctions towards the market, demolishing ordinary lots and never a landmark.
8. Between 1650 and 1800 a town may get a baroque new town beside it instead: walls stay, the new
   town has its own regular grid, and a capital gets a palace with streets radiating from it. A flag
   forces this.
9. Planned-era crossings get a fresh bridge budget. The medieval crossing monopoly lapses, iron
   bridges allow wider spans, and a grid street that meets a river with built land opposite gets
   its own bridge. Old fords and ferries in the extension may be replaced by bridges.
10. The extension has its own landmarks: squares at major junctions, parks, churches, schools,
    market halls, a theatre, and an opera and barracks in big cities.
11. A request above 300 000 people is refused with a message naming the stub that will lift the
    limit. Nothing is silently capped.

---

## Section 3 — Functional Requirements

### Planner
- FR-01 [REQUIRED] — `planCity(req: CityRequest)` per §7.1, exported from `@burgwright/layers`.
  `planSettlement` (C2) is unchanged and still serves the M2 presets.
- FR-02 [REQUIRED] — The growth model (§7.2) decides which layers exist and their populations.
- FR-03 [REQUIRED] — Planned-layer existence: from 1800, by the share rule of §7.2; from 1650 to
  1799, a baroque layer with probability `BAROQUE_P` (§8.2) drawn from stream
  `[seed, "planner", "baroque"]`; `planned: "force"` makes the probability 1.0 and `"none"` 0.
- FR-04 [REQUIRED] — `rail`, `industrial`, `canals` are validated (§7.1) and listed in `notes`.
  `industrial` already shifts the split (§7.2).

### Planned layer (`planned.extension`, kind `planned`, layer id `planned`)
- FR-10 [REQUIRED] — Extension area (§6.2): the land the planned layer may build on.
- FR-11 [REQUIRED] — Ring and avenues (§6.3): wall and gate demolition, the ring boulevard, gate
  junctions, approach roads re-emitted as avenues.
- FR-12 [REQUIRED] — Street network from a tensor field (§6.4), connected to the ring and avenues
  and so to the old street graph (INV-07).
- FR-13 [REQUIRED] — Perimeter blocks and lots (§6.5); medieval suburb demolition (§6.2). Planned
  residential lot count in base-lot equivalents within ±10% of the size-model target (§8.2).
- FR-14 [REQUIRED] — Building derivation cases `perimeter` and `villa` in core `derive/` (§6.6).
- FR-15 [REQUIRED] — Post-1800 crossings (§6.7).
- FR-16 [REQUIRED] — Percées (§6.8).
- FR-17 [REQUIRED] — Planned landmarks, wealth and districts (§6.9).
- FR-18 [REQUIRED] — Baroque style (§6.10).
- FR-19 [REQUIRED] — Every planned-layer edge, lot and landmark lies in the extension area, in a
  percée corridor or its re-lotted margin, or (bridges) over water.

### Invariants, presets, tools
- FR-30 [REQUIRED] — Register INV-P1…P7 (§7.4), scoped mode per C1. [Amendment 3]
- FR-31 [REQUIRED] — Presets of §7.3, generated by the CLI like M2's.
- FR-32 [REQUIRED] — The debug SVG draws boulevards, avenues, parks, squares and demolished walls
  (dashed, grey) and lists them in its legend. [Amendment 1] Layout: the map is cropped to the built
  extent (lots, streets, walls) plus 5% margin, not the whole frame; the legend sits outside the map
  (side or bottom panel) and never covers it. Colours: each street class (boulevard, avenue, highway,
  street, lane, path) has its own colour or stroke; each landmark type has its own colour and is
  drawn as a dot with no text label; district outlines are outlines only, in a hue family distinct
  from lot fills. `npm run gallery -w @burgwright/layers -- --set m3a`
  renders the §7.3 presets × 6 seeds into `spikes/M3a/gallery/`. Gardens (`yard` lots) and the per-layer cover numbers follow C4/M2 FR-82 as amended (same
script); the m3a gallery index shows them per map. [Amendment 3]
- FR-33 [REQUIRED] — Authorized edits outside `packages/layers`: `packages/core/src/derive/` (FR-14),
  `PROVENANCE.md`, `STUBS.md`, `DECISIONS.md`. Any other core change is reported (§14).

---

## Section 4 — Uncertainty Map

| Area | What's unknown | Stub approach | Who resolves | When needed |
|------|----------------|---------------|--------------|-------------|
| Visual quality | Whether the extension reads as a believable 19th-century city (the #1 project risk) | Not a code path. Gallery (FR-32) reviewed at CP-M3a; tunables in `planned/tuning.ts`. | Alexey | CP-M3a, CP-M3a2 |
| Historical constants | Growth shares by year, storeys, households per lot, block sizes, bridge popMin after 1800, landmark thresholds | Named constants in `planned/tuning.ts`, each with its invariant and `[VERIFY]`; all are starting values for Alexey's review at CP-M3a, where the gallery and the measured numbers are shown | Alexey (setting), agents (plausibility) | CP-M3a |
| Capital density (> 300k) | How a 1 000 000 capital stays inside time and memory (coarse block-only suburbs?) | `planCity` refuses P > `CITY_MAX_POPULATION` with `invalid-params` naming stub `capital-density` | Alexey + later amendment | After M3b |
| Rail, industry, canals | Built by M3b | `planCity` validates and notes them; industry share folded into planned (`industry-share-folded` note) | M3b doc | M3b |
| Bastion fortifications | Early-modern bastioned walls around a Neustadt | Not generated; a baroque Neustadt has no wall. Logged in §11. | Alexey | Can ship without |

---

## Section 5 — Constraints

- **Performance:** targets in §13. Every proximity query uses `SpatialGrid` (C1). No quadratic loops
  over lots, edges or streamline samples.
- **Platform, determinism, legal:** as M2 (C1): browser-safe, no DOM or Node APIs in `src`,
  detlint-clean, trig from `@burgwright/core/math`, stream paths name phase/attempt/entity,
  iteration by id or cell index. Idea sources: MapGenerator (tensor fields and streamlines after
  Chen et al. 2008; LGPL-3.0-only, **ideas only**, read from `.upstream/MapGenerator`), Chen et al.
  2008 "Interactive Procedural Street Modeling". Header comments and `PROVENANCE.md` rows name them.
- **Dependencies:** none new. Field, RK4 integration and streamline separation are written fresh in
  `packages/layers/src/planned/`.
- **Contract boundary:** M3a changes no M1 or M2 contract. It adds a new planner, a new strategy, a
  new derivation case and new invariants. It never edits M2 strategy modules; shared helpers
  (`packages/layers/src/shared/`) may be called, and a change to one is shared code (AGENTS.md: run
  the 20-seed sweeps of the M2 presets that use it).

---

## Section 6 — Domain-Specific Requirements

Domain: procedural geometry library (plugin layer).

### 6.1 Layer stack and eras
- Layer ids: `base`, `town` (M2 `organic.streets` or `organic.wards`), `planned`.
- Eras (calendar years) set by `planCity` through `GenerateInput.era`: `town` {1100, `start`};
  `planned` {`start`, `year`}. `start` = `RING_START` (1840) for ring style, clamped to ≤ `year`; for
  baroque, `BAROQUE_START` (1700) clamped to ≤ `year`. Strategies read `ctx.layer.era.to` as "the
  year" for all year-gated rules.
- The planned strategy reads the town layer through `ctx.below` only. It never mutates lower
  entities; it removes them through `demolish` and re-emits replacements in its own layer.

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
  great no longer needs a capital. [VERIFY]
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

## Section 7 — Interface Contracts

**Owned contracts**

| ID | Contract | Section | Consumed by |
|----|----------|---------|-------------|
| O1 | `CityRequest` / `planCity` | §7.1 | M3b, M4 (FMG import), M5 |
| O2 | Growth model (population split) | §7.2 | M3b |
| O3 | Preset catalogue (M3a part) | §7.3 | M3b, M4 |
| O4 | M3a invariants | §7.4 | M3b |
| O5 | Planned-layer conventions (ids, tags, `plannedProfile`) | §7.5, §8.1 | M3b (station siting reads the ring), M4 (styles) |
| O6 | Post-1800 crossing rules | §6.7 | M3b (rail and canal crossings) |

### 7.1 Planner
```ts
interface CityRequest extends Omit<SettlementRequest, "population" | "era"> {
  population: number;                 // 1..CITY_MAX_POPULATION (300 000)
  year: number;                       // 1300..1930, integer
  planned?: "auto" | "force" | "none";   // default auto
  style?: "auto" | "grid" | "radial" | "mixed";   // default auto
  patchwork?: "auto" | boolean;       // default auto: !capital && year ≥ 1850 (never baroque) [Amendment 3]
  percees?: number;                   // 0..3; default per §6.8
  port?: boolean;                     // as SettlementRequest
  industrial?: boolean;               // default false; shifts the split (§7.2)
  rail?: false | { from: number[] };  // CityParams dir units (as roads[].dir); 1..4 dirs ≥ 30° apart; M3b builds it
  canals?: boolean;                   // M3b builds them
}
function planCity(req: CityRequest): PlanResult;   // PlanResult as in C2
```
- `strategy` must be `auto`, `streets` or `wards` (no villages: a city request below
  `VILLAGE_MAX_POPULATION` is refused with a pointer to `planSettlement`).
- `style: auto` → stream `[seed, "planner", "style"]`: capital → radial 0.5 / mixed 0.3 / grid 0.2;
  otherwise grid 0.5 / mixed 0.35 / radial 0.15.
- Output: preset `planned-city` (§7.3) or, with no planned layer, the preset `planSettlement` would
  choose; params for `base` (WaterSpec), `town` (built from the request exactly as `planSettlement`
  would for the core population), `planned` (§7.5); `era` per §6.1; frame side
  `clamp(round100(2.5 × builtDiameter_total + 400), 600, 24 000)` with the built diameter from the
  sum of both layers' built-area estimates.
- `notes`: one line per recorded-only flag (`rail recorded for M3b`, `industrial recorded for M3b`,
  `canals recorded for M3b`), `industry-share-folded` when §7.2's industry share > 0, the shares
  chosen, and the baroque roll.
- Refusals (`invalid-params`, naming the JSON path): population or year out of range; P > 300 000
  (message names stub `capital-density`); `planned: "none"` with core share > 80 000;
  `rail.from` out of range or < 30° apart; percées outside 0..3; plus every `planSettlement` refusal
  that applies to the core request.

### 7.2 Growth model
Inputs P, year y, flags. All constants [VERIFY] in `planned/tuning.ts`.
1. `coreShare(y)`: y < 1800 → 1.0; linear between 1800 → 0.9, 1850 → 0.55, 1880 → 0.35, 1900 →
   0.25, 1930 → 0.2. Capital −0.05, `industrial` −0.05 (floor 0.12).
2. `P_core = min(round(P · coreShare), ORGANIC_MAX_POPULATION)`; `R = P − P_core`.
3. **Baroque** (1650 ≤ y < 1800, roll succeeded or `force`): `P_core = round(0.8 P)` capped as
   above, planned share = the rest.
4. **Planned exists** (y ≥ 1800) when `R ≥ PLANNED_MIN_POPULATION` (3 000) or `planned: "force"`
   (then `R ≥ round(0.2 P)`, taken from the core). Otherwise `R` is added back to the core (refused
   if that exceeds 80 000) and there is no planned layer.
5. `industryShare(y)` of R: y < 1850 → 0; else `industrial` 0.35, `port` 0.2, else 0.1. In M3a,
   `P_planned = R` (industry share folded, noted). M3b moves `round(R · industryShare)` to its layer.
6. Invariants: `P_core + P_planned = P`; `P_core ≤ 80 000`; `P_core` non-increasing in y for fixed
   P and flags (y ≥ 1800).

### 7.3 Presets (M3a)
| id | layers | frame | params |
|---|---|---|---|
| `planned-city` | base, town (`organic.streets`), planned | from planner | generic; `planCity` fills every param |
| `ring-city` | base (one river), town (P 35 000, walls wall, citadel), planned (P 65 000, grid) | 10 000 m | year 1880 |
| `haussmann-city` | base (river), town (P 50 000, walls wall), planned (P 200 000, radial, percées 2), capital | 16 000 m | year 1900 |
| `grid-port` | base (coast, harbour), town (P 36 000, port, walls wall), planned (P 84 000, grid) | 12 000 m | year 1890 |
| `open-town-1900` | base (river), town (P 6 250, walls none), planned (P 18 750, mixed; era from 1840) | 6 000 m | year 1900 |
| `baroque-residenz` | base, town (P 22 400, walls wall), planned (baroque, P 5 600), capital | 6 000 m | year 1760 |

The fixed presets are equivalent to `planCity` with the stated values, populations and eras included
(the populations are the planner's split, Amendment 1); a test asserts that.
With `patchwork: auto` [Amendment 3]: `ring-city`, `grid-port` and `open-town-1900` are patchwork;
`haussmann-city` and `baroque-residenz` (capitals) are not; `planned-city` follows the planner.

### 7.4 M3a invariants
| id | rule |
|---|---|
| INV-P1 | No landmark of a lower layer, nor its lot, is demolished by a higher layer. |
| INV-P2 | If a higher layer demolished a wall tagged `role=town` and lays a ring, some edges tagged `role=ring` lie within `RING_WIDTH_M/2 + 25` m of that wall's path along ≥ 80% of its length (parts within 30 m of water excluded). |
| INV-P3 | Every gate demolished with reason `ring` has a street node within 20 m that is an end of a `role=ring` edge. |
| INV-P4 | No non-demolished lot overlaps the corridor (path ± width/2) of a non-demolished `avenue` or `boulevard` edge by more than 1 m². |
| INV-P5 | Every non-demolished planned street edge of class `street` or `lane`, other than a gate link (`role=gate-link`, or `role=ring` with `link=gate`), `planned-link` or `approach` and other than an edge with a `crossing`, has a non-open lot with a building, a landmark lot (any use), or a `park=1` lot, whose boundary lies within `widthM/2 + FRONTAGE_TOLERANCE_M` of its path, or is needed for INV-07 (removing it would disconnect a component). [Amendment 1] Gate-link and planned-link edges are exempt only while both ends reach a served edge or a landmark. [Amendment 8] |
| INV-P6 | In every non-demolished planned block that holds no `park=1` and no landmark lot, `yard` lots cover ≤ `PLANNED_YARD_MAX_SHARE` of the block area (year ≥ 1850: 0.25; baroque and villa blocks: 0.5) [VERIFY], and at least one lot is a non-open lot with a building. [Amendment 3] |
| INV-P8 | No holes in the settlement [Amendment 8]: M2 INV-T1's measure (C4: empty disk radius ≤ `HOLE_MAX_R_M`, same "empty" definition, `park=1` lots count as covered) over the **settlement outline**: the closing by `OUTLINE_CLOSE_M` of the union of all non-demolished formal lots of every layer (informal, suburb-ribbon and farm lots excluded). Registered by the planned layer; checked after it. |
| INV-P7 | A planned layer with style `baroque` places every planned lot without `from` within ±100° of its gate-road direction seen from the main market; if `capital`, it has exactly one `palace` landmark and 3 or 5 `avenue` edges tagged `role=fan` with an end within 40 m of the palace lot's forecourt square. [Amendment 3] |

Scoped mode per C1.

### 7.5 Planned-layer params and profile
```ts
interface PlannedParams {
  population: number;                 // ≥ 1
  style: "grid" | "radial" | "mixed" | "baroque";
  percees: number;                    // 0..3
  patchwork: boolean;                 // §6.4 parcels; false for baroque [Amendment 3]
  capital: boolean; port: boolean;
  culture: string;                    // must have a plannedProfile
  townPopulation: number;             // total city P, for landmark thresholds
}
interface PlannedProfile {
  id: string;                          // = culture id
  names: Record<"square" | "park" | "school" | "market-hall" | "theatre" | "opera" | "barracks" | "palace", string[]>;
  ring: string[]; avenue: string[];    // street names, used in order, then unnamed
}
function plannedProfile(culture: string): PlannedProfile | undefined;
```
`western-european`: ring "The Ring", "Boulevard", "Promenade"; avenues "King's Avenue", "Victoria
Avenue", "Park Avenue", "Queen's Avenue"; squares "<X> Square";
churches take names from C7's `worship.minor` list. Unknown culture → `invalid-params`.

---

## Section 8 — Data Model

No schema change. Conventions on top of C1 and C8:

### 8.1 Conventions
- Layer id `planned`, kind `planned`, strategy `planned.extension` v1.
- Tags: street edges `role=ring|percee|gate-link|planned-link|fan|diagonal|seam` [Amendment 3], `demand=grid` (plus C3's), `material=iron|stone`,
  `replaces=<id>`; lots `form=perimeter|villa`, `wealth`, `park=1`; demolition reasons
  `planned-extension`, `ring`, `percee`, `bridge-upgrade`.
- Landmark types added: `square`, `park`, `school`, `market-hall`, `theatre`, `opera`, `barracks`,
  `palace` (plus `church`). District `use`: `extension`, `villas`, `park`.

### 8.2 Planned size model (`planned/size.ts`, constants in `planned/tuning.ts`, all [VERIFY])
| Quantity | Rule | Invariant |
|---|---|---|
| households | P_planned / 4.3 | 1900 household ~4–4.5 |
| households per lot | expected footprint of the lot's derivation (§6.6 means for its width, depth, year, wealth) × storeys × 0.8 ÷ `DWELLING_M2` (year ≥ 1850: 55, wealth ≥ 0.7: 150; before 1850: 70) [Amendment 3] | a 5-storey front house holds ~8–14 households; with side wing and rear range ~20–35 [VERIFY: Berlin Mietskaserne] |
| residential lots | households / households-per-lot at mean width, depth and storeys, in base-lot equivalents (15 m wide at the mean depth) | gross density of the extension: year ≥ 1870 300–800, else 200–500 people/ha [VERIFY] [Amendment 3] |
| villas | ≤ 15% of lots, 1 household each, counted outside the equivalence | villas are a minority |
| `CITY_MAX_POPULATION` | 300 000 | §13 time target |
| `PLANNED_MIN_POPULATION` | 3 000 | smaller towns grow organically |
| `BAROQUE_P` | capital 0.5; P ≥ 20 000 0.15; else 0 | Neustädte were a princely/large-town affair |
| `RING_START`, `BAROQUE_START` | 1840, 1700 | wall demolitions 1840s–1870s |

---

## Section 9 — Robustness Specification

### 9a — Logging
As M2 (C1/M2 convention): through `ctx.log` only. INFO per strategy completion with counts,
`lots_target` vs `lots_actual`, demolitions by reason, bridges by demand kind; INFO for skipped
landmarks and percées; WARNING per retry attempt; DEBUG per phase. `planCity` returns notes, it
doesn't log.

### 9b — Retries
Deterministic attempts only (`withAttempts`, max 3 for the §6.5 area re-grow, 8 for feature placement)
[OVERRIDE IF NEEDED], attempt index in the stream path, then a refusal naming the feature.

### 9c — Polite Pauses
Not applicable — no network.

### 9d — Web Safety
Not applicable to a library. `CityRequest` and `PlannedParams` are untrusted input: validated with
bounded sizes and ranges, never evaluated.

### 9e — Graceful Shutdown
Strategies check `ctx.signal` between phases and inside the streamline, growth and lot loops; Ctrl+C
on a 300k generate ends within 1 s [OVERRIDE IF NEEDED]. Gallery script as M2 (stop after the
current file, exit 130).

---

## Section 10 — Build Instructions

Cards are executed in order by fresh agents, one card per agent. Each card ends with a commit
`M3a: <title>` (named paths only, never `-a`) and a ≤15-line entry in `docs/design/M3a-progress.md`.
Every card that touches `packages/*/src` runs `npm run detlint` before committing. Budget your
turns: commit before any long test batch. The robustness layer (`withAttempts`, logging) and the
package exist from M2; no scaffold card.

**Step 1 — Add CityRequest validation and stubs.**  model: sonnet · parallel-ok: no · depends: —
Goal: `planCity` validates every §7.1 field and refuses out-of-range input; the §4 stubs exist.
Read: §7.1, §4, C2
Files: packages/layers/src/planner/city.ts, packages/layers/src/planned/tuning.ts, packages/layers/src/index.ts, packages/layers/test/city-plan.test.ts, STUBS.md
Do:
- Types and validation per §7.1; refusals name the JSON path; P > 300 000 names `capital-density`.
- `planned/tuning.ts` with every §8.2 and §6 constant, each with its invariant comment and [VERIFY].
- STUBS.md rows for §4 "Capital density" and "Rail, industry, canals".
- `planCity` returns `{ok:false}` with reason `not-implemented: growth model (Step 2)` for valid input.
Done-check: `node --test packages/layers/test/city-plan.test.ts` passes, with one refusal test per
  §7.1 refusal kind (asserted by message).
Out of scope: the growth split (Step 2).

**Step 2 — Split population across era layers.**  model: sonnet · parallel-ok: no · depends: Step 1
Goal: `planCity` returns a `GenerateInput` with the §7.2 split, eras (§6.1), style, percées and notes.
Read: §7.1, §7.2, §6.1, C2
Files: packages/layers/src/planner/city.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/presets.ts, packages/layers/test/city-plan.test.ts
Do:
- Implement §7.2 as a pure function and `planCity` per §7.1, reusing `planSettlement`'s internals for
  the `town` params (call it with the core population; do not change it).
- Register strategy `planned.extension` (§7.5 ParamSpec) whose `generate` refuses
  `not implemented (Step 4)`, and the `planned-city` preset.
- Tests: §7.2 invariants over a grid of P × y × flags; baroque roll frequency over 200 seeds; force
  and none; every recorded-only flag appears in notes.
Done-check: `node --test packages/layers/test/city-plan.test.ts` passes and asserts at least one case
  each of: no planned layer, ring, baroque, folded industry share.
Out of scope: any geometry.

**Step 3 — Compute the planned size model and extension area.**  model: sonnet · parallel-ok: no · depends: Step 2
Goal: given a lower model and params, the strategy computes lot targets (§8.2) and the area `E` (§6.2 steps 1–3).
Read: §6.2, §8.2, C4
Files: packages/layers/src/planned/size.ts, packages/layers/src/planned/area.ts, packages/layers/test/planned-area.test.ts
Do:
- Size model per §8.2. Area growth per §6.2, using a temporary straight ring line (offset of `O` by
  20 m) until Step 4 lands; take the ring line as a function argument.
- Tests over the `ring-city` and `open-town-1900` lower layers (generate the M2 part only): `E`
  avoids water, slope > 10%, landmark lots; its area is within ±15% of `A_t`.
Done-check: `node --test packages/layers/test/planned-area.test.ts` passes over 5 seeds, asserting
  both banks are used in at least one river seed.
Out of scope: streets and demolition.

**Step 4 — Lay the ring boulevard and avenues.**  model: sonnet · parallel-ok: no · depends: Step 3
Goal: `ring-city` and `open-town-1900` generate with a ring, gate junctions and avenues, valid under all invariants.
Read: §6.3, §6.2 step 4, §7.4, C1
Files: packages/layers/src/planned/ring.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/invariants.ts, packages/layers/src/presets.ts, packages/layers/test/planned-ring.test.ts
Do:
- Implement §6.3 and §6.2 step 4 for ring and avenue corridors; the strategy emits only these edges
  plus demolitions (no lots yet).
- Register INV-P1…P4 (§7.4) and the `ring-city` and `open-town-1900` presets.
- Feed the real ring line to the area function.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-ring.test.ts` passes
  with zero violations, asserting per seed that a ring exists, every demolished gate has a junction,
  and at least one avenue exists.
Out of scope: grid streets (Steps 5–6).

**Step 5 — Trace tensor-field streamlines.**  model: opus · parallel-ok: yes · depends: Step 2
Goal: a pure geometry module turns basis fields, obstacles and a region into separated major/minor streamlines.
Read: §6.4, §5
Files: packages/layers/src/planned/field.ts, packages/layers/src/planned/streamlines.ts, packages/layers/test/streamlines.test.ts, PROVENANCE.md
Do:
- Basis fields (grid, radial), weighted sum, eigenvectors, RK4, seeding, `dsep`/`dtest` via
  `SpatialGrid`, lookahead joining, all per §6.4. No model types: inputs are polygons and segments.
- PROVENANCE row and header comments (MapGenerator ideas, Chen et al. 2008).
- Tests: a pure grid field gives parallel lines with spacing within ±20% of `dsep`; a radial field
  gives rings and spokes; streamlines never cross obstacles; deterministic output.
Done-check: `node --test packages/layers/test/streamlines.test.ts` passes, and the test asserts both
  families are non-empty for each field kind.
Out of scope: building a street graph from them (Step 6).

**Step 6 — Build the planned street network.**  model: opus · parallel-ok: no · depends: Steps 4, 5
Goal: the planned layer emits a connected street graph over `E` following the §6.4 field.
Read: §6.4, §6.3 (Connection), §7.4
Files: packages/layers/src/planned/network.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-network.test.ts
Do:
- Assemble the field from water banks, coast, ring, avenues, market (§6.4) and run Step 5's tracer.
- Graph clean-up per §6.4 "Graph"; connect to ring and avenues; INV-07 holds.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-network.test.ts`
  passes with zero violations over `ring-city` and `open-town-1900`, asserting ≥ 20 planned street
  edges per seed and a radial-style seed whose edge bearings differ from the grid seed's.
Out of scope: lots and bridges.

**Step 7 — Fill perimeter blocks with lots.**  model: sonnet · parallel-ok: no · depends: Step 6
Goal: planned blocks hold perimeter lots and courtyards, the lot count meets §8.2 ±10%, suburbs in the way are demolished.
Read: §6.5, §6.2 step 4, §8.2, C4
Files: packages/layers/src/planned/lots.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-lots.test.ts
Do:
- Blocks, lots, corner lots, courtyard `yard` lots and the lane rule per §6.5; tags per §8.1
  (wealth and storeys provisional: 0.5 and 5 until Step 11).
- Lot demolition and unserved lower-street demolition per §6.2 step 4; pruning and re-grow per §6.5.
- A kept lower street edge that a planned edge crosses is re-emitted split at a new junction there
  (same mechanism as §6.3 "Gate junctions"), so blocks are faces of a planar graph. (Step 6 left
  such crossings without junctions.)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-lots.test.ts` passes
  with zero violations, asserting the ±10% band and ≥ 1 demolished suburb lot over the seeds.
Out of scope: buildings (Step 8), wealth (Step 11).

**Step 7b — Make Step 7's done-check pass.**  model: opus · parallel-ok: no · depends: Step 7
Status: superseded — the Step 7 agent fixed these failures itself in 7f32936 before 7b made any change; not run.
Goal: Step 7's done-check passes; Step 7's code (commits 36bfa6b, 2762f4a) is kept and fixed, not rewritten.
State at dispatch: on ring-city s0 and open-town-1900 s0, 77 INV-06 violations of the form "lot X does
  not front its street edge Y", clustered on a handful of planned edges; no seed demolishes a suburb lot.
Read: §6.5, §6.2 step 4, §8.2, C1 (INV-06 row)
Files: packages/layers/src/planned/lots.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/network.ts, packages/layers/test/planned-lots.test.ts
Do:
- Find why lots carry a `frontage` edge they don't front (e.g. an edge split, re-emitted or dropped
  after lots were assigned to it) and fix the cause; don't loosen INV-06.
- Make §6.2 step 4 lot demolition fire. If no preset's geometry ever puts a suburb lot inside E, stop
  and report with numbers rather than weakening the assertion.
- Develop on one seed of one preset; commit as soon as it is green.
Done-check: as Step 7.
Out of scope: as Step 7.

**Step 8 — Derive perimeter and villa buildings.**  model: sonnet · parallel-ok: yes · depends: Step 2
Goal: lots tagged `form=perimeter|villa` get §6.6 buildings; untagged lots are byte-identical to before.
Read: §6.6, C6
Files: packages/core/src/derive/*.ts, packages/core/test/derive-planned.test.ts
Do:
- Add both cases before the C6 dispatch; storeys from `lot.storeys`.
- Tests on synthetic lots (narrow, wide, corner, villa) for the C6 properties.
- Confirm one M2 preset per strategy keeps its output hash (5 seeds).
Done-check: `node --test packages/core/test/derive-planned.test.ts` passes, and the hash test over
  `town`, `ward-town`, `village` reports no change.
Out of scope: wealth-dependent choice of form (Step 11).

**Step 9 — Apply post-1800 crossing rules.**  model: sonnet · parallel-ok: no · depends: Step 7
Goal: the planned layer bridges per §6.7, including grid demands and upgrades of old fords and ferries.
Read: §6.7, C3
Files: packages/layers/src/planned/crossings.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-bridges.test.ts
Do:
- Reuse C3's site and class machinery from `shared/crossings.ts` through its exports; if a needed
  helper is not exported, export it without changing behaviour (shared code: run the 20-seed
  `river-town` and `city` sweeps).
- Budget, monopoly, popMin, spacing, material, grid demands, upgrades per §6.7.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-bridges.test.ts`
  passes with zero violations, asserting ≥ 1 `demand=grid` bridge over the seeds, ≥ 1 upgrade on a
  fixture whose medieval layer has a ferry, and that spacing and budget hold.
Out of scope: percées.

**Step 10 — Cut percées through the old core.**  model: opus · parallel-ok: no · depends: Step 7
Goal: `haussmann-city` gets its percées per §6.8 with margins re-lotted, and no landmark touched.
Read: §6.8, §7.4, C4
Files: packages/layers/src/planned/percees.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/presets.ts, packages/layers/test/percees.test.ts
Do:
- Candidates, scoring, corridor demolition, street re-emission and margins per §6.8.
- Register `haussmann-city` (§7.3).
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/percees.test.ts` passes with
  zero violations, asserting each seed has ≥ 1 `role=percee` edge and ≥ 1 margin lot, and INV-P1.
Out of scope: landmarks in the extension.

**Step 10b — Make haussmann-city s2 finish; guard the approach.ts change.**  model: opus · parallel-ok: no · depends: Step 10
Goal: Step 10's done-check passes; the shared `approach.ts` clamp (commit 9d4aff3/aaf9cf8) leaves M2 output unchanged.
State at dispatch: haussmann-city s0 (~5 min) and s1 (~10 min) pass; s2 (town P 70 000) gives no output in 60 min.
  It is unknown whether the town layer, the planned layer or `percees.ts` is the cause.
Read: §6.8, §13, C8
Files: packages/layers/src/planned/*.ts, packages/layers/src/shared/approach.ts, packages/layers/test/percees.test.ts
Do:
- Time each layer and each planned phase on haussmann-city s2 with a throwaway script (delete it before
  committing); find the loop that doesn't terminate or scales badly, and fix its cause without changing
  output on s0/s1 unless the fix needs it (say so).
- If the cause is in the M2 town layer, stop and report with timings: that is shared code outside M3a.
- For the `approach.ts` change: for 5 seeds of each M2 preset, hash `generate` output at 876d207 and at
  HEAD; they must be identical. Report the presets and the result.
Done-check: Step 10's done-check passes, plus the hash comparison above shows no difference.
Out of scope: general performance work (§13 targets); only what s2 needs to finish.

**Step 10c — Compute attempt-invariant work once per planned layer.**  model: sonnet · parallel-ok: no · depends: Step 10b
Goal: the §6.5 re-grow loop stops recomputing what is the same on every attempt; output is byte-identical.
State at dispatch: each re-grow attempt (up to 4) recomputes the old built area (~55 s on haussmann-city s2)
  and the provisional ring (~160 s), whose inputs and random streams do not change between attempts.
Read: §6.2, §6.5, §13
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/area.ts, packages/layers/src/planned/ring.ts
Do:
- Hoist every attempt-invariant computation (at least old built area and ring) out of the attempt loop.
  Don't change any constant, geometry or random-stream key.
- Hash `generate()` output (sha256) before and after for ring-city, open-town-1900 and haussmann-city,
  seeds s0–s2 (worktree at the parent commit); all must be identical. Report per-seed wall time before/after.
Done-check: the hash comparison shows no difference, and
  `BURGWRIGHT_SWEEP_SEEDS=1 node --test packages/layers/test/planned-lots.test.ts` passes.
Out of scope: changing results, the re-grow rule, any other speed-up.

**Step 11 — Place planned landmarks, wealth and districts.**  model: sonnet · parallel-ok: no · depends: Steps 8, 9
Goal: planned lots carry §6.9 wealth, storeys and form; landmarks and districts appear per §6.9.
Read: §6.9, §7.5, C7
Files: packages/layers/src/planned/townscape.ts, packages/layers/src/planned/profile.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-townscape.test.ts
Do:
- Wealth, storeys, villas; `plannedProfile` registry with `western-european`.
- Landmark rules in table order; districts.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-townscape.test.ts`
  passes, asserting on `ring-city`: ≥ 1 square, park, church, theatre; mean ring-lot wealth exceeds
  outer-lot wealth by ≥ 0.2; ≥ 1 villa when year ≥ 1860.
Out of scope: baroque.

**Step 12 — Generate baroque new towns.**  model: sonnet · parallel-ok: no · depends: Step 11
Goal: `baroque-residenz` yields a walled town with an adjacent regular Neustadt and a palace fan.
Read: §6.10, §6.2
Files: packages/layers/src/planned/baroque.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/presets.ts, packages/layers/test/baroque.test.ts
Do:
- §6.10; register `baroque-residenz`.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/baroque.test.ts` passes with
  zero violations, asserting walls kept, a `palace` landmark, 3 or 5 fan avenues, no ring edge.
Out of scope: bastions.

**Step 12b — Fix the planned-area regression on open-town-1900.**  model: sonnet · parallel-ok: no · depends: Step 12
Goal: `planned-area.test.ts` passes again; the cause of the regression is found, not masked.
State at dispatch: `BURGWRIGHT_SWEEP_SEEDS=1 node --test packages/layers/test/planned-area.test.ts` fails
  "E over open-town-1900 lower layers" with `steep sample at -490,-165.8`. It passed at Step 3 (f0a0860);
  Step 12 reports it fails with or without its `area.ts` change.
Read: §6.2
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-area.test.ts
Do:
- `git bisect run` between f0a0860 and HEAD with the 1-seed test as the probe (one blocking command).
- Fix the cause in the code that regressed. Change the test only if it no longer matches §6.2 (say why).
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-area.test.ts` passes, and
  `BURGWRIGHT_SWEEP_SEEDS=1 node --test packages/layers/test/planned-lots.test.ts packages/layers/test/baroque.test.ts` passes.
Out of scope: anything else.

**Step 13 — Register presets, gallery and measure.**  model: sonnet · parallel-ok: no · depends: Step 12
Goal: every §7.3 preset sweeps clean, the gallery exists, and §13's performance is measured.
Read: §7.3, §13, FR-32
Files: packages/layers/src/presets.ts, packages/layers/scripts/*.ts, packages/layers/test/m3a-sweep*.ts, spikes/M3a/gallery/index.html
Do:
- Register `grid-port`; preset ≡ `planCity` test (§7.3).
- Debug SVG and legend per FR-32; gallery set `m3a`.
- Measure `planCity({P: 300000, year: 1900, capital})` and `ring-city` (median of 3) and peak RSS;
  write the numbers into the progress entry.
- One sweep test file per preset (`m3a-sweep-<preset>.test.ts`, sharing a helper) so `node --test`
  runs them concurrently; slow presets take 75–500 s per seed on this 4-core machine.
- M2 stability: sha256 of `generate()` for the 12 M2 presets × seeds s0–s4 at a67e0fe (last M2 commit,
  in a scratch worktree) and at HEAD must be identical; report any that differ, with the commit that
  changed it (`git bisect`), and don't fix it (it goes to CP-M3a).
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test --test-concurrency=3 packages/layers/test/m3a-sweep-*.test.ts`
  (one run, timeout 5 h, output to a file) reports zero violations for every §7.3 preset; the gallery
  index lists 6 presets × 6 seeds; the M2 hash comparison is reported.
Out of scope: fixing visual issues (they become cards after CP-M3a).

**Step 13a — Remove planned lot overlaps (INV-L1).**  model: sonnet · parallel-ok: no · depends: Step 13
Goal: no planned lot overlaps another planned lot on any §7.3 preset.
State at dispatch (20-seed sweep at 5e5eea0): INV-L1 "lot planned.0.X overlaps lot planned.0.Y" on
  haussmann-city s0 s1 s3–s16 s18 (~120 pairs) and grid-port s1–s5 s9 s13 s15 s16 (~9 pairs); no lower-layer
  lot is involved. The other presets are clean of INV-L1.
Read: §6.5, §6.7, §6.8, C1 (INV-L1 row)
Files: packages/layers/src/planned/lots.ts, packages/layers/src/planned/percees.ts, packages/layers/src/planned/crossings.ts, packages/layers/src/planned/strategy.ts
Do:
- On haussmann-city s0 and grid-port s1, find which producers emit the overlapping pairs (perimeter,
  percée margin/copied, bridge-corridor, re-grow, landmark) and fix the cause; don't loosen INV-L1.
- Commit when both seeds are clean; then check one more failing seed of each.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/m3a-sweep-grid-port.test.ts` and
  `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/m3a-sweep-haussmann-city.test.ts` (one run each,
  concurrently, output to files) report no INV-L1; report any other violations without fixing them.
Out of scope: the other invariants (Step 13b).

**Step 13b — Fix the remaining sweep violations.**  model: sonnet · parallel-ok: no · depends: Step 13a
Goal: every §7.3 preset sweeps with zero violations over 20 seeds; the 300k capital run is clean.
State at dispatch (20-seed sweep at 5e5eea0, besides INV-L1):
  INV-07 disconnected street component: ring-city s2 s17, baroque-residenz s11, haussmann-city s1;
  INV-P2 ring covers too little of a demolished wall: ring-city s12, grid-port s14, haussmann-city s13;
  INV-P4 lot overlaps a boulevard corridor: planned-city s8, haussmann-city s8 s17;
  INV-L2 lot outside its block and INV-06 frontage: haussmann-city s11 s12 s13;
  `planCity({P: 300000, year: 1900, capital})` s0: 11 violations (`scripts/measure.ts`).
  `percees.test.ts` haussmann-city s0: margin lot storeys 7, but §6.8 says 5–6 (Step 11's storeys pass
  overwrites percée margins; keep §6.8).
  grid-port s7 s8 s10 s11 s17 s19: `strategy-failed` "organic.streets: town layout: could not be placed after
  8 attempts (last reason: no market site …)" — the M2 town layer finds no market site under this preset's
  coast/frame. If a §7.3-compatible change to the preset's base parameters fixes it, make it; if the cause
  is in M2 code, stop and report (shared code outside M3a).
  Re-checked after Step 13a (3a0d0a6): no INV-L1 left on grid-port s0–s19 or haussmann-city s0–s12; the
  haussmann-city violations on s1 s8 s11 s12 remain.
Read: §6.3, §6.4, §6.5, §6.8, §7.3, §7.4, C1 (the rows of the invariants above)
Files: packages/layers/src/planned/*.ts, packages/layers/src/presets.ts
Do: fix one invariant family at a time on its smallest failing seed; commit after each.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test --test-concurrency=3 packages/layers/test/m3a-sweep-*.test.ts`
  (one run, timeout 5 h, output to a file) reports zero violations, the 300k run reports zero violations, and
  `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/percees.test.ts` passes.
Out of scope: performance; visual issues.

**Step 13c — A demolished wall the ring does not follow (INV-P2, grid-port s14).**  model: sonnet · parallel-ok: no · depends: Step 13b
Goal: grid-port s14 has zero violations; no wall is demolished for a ring that ends up not following it.
State at dispatch (20-seed sweep at aaf7d7c): grid-port s14 "INV-P2: ring covers only 0% of demolished wall
  town.0.wl1" (the only violation; 4339 lots, 255 s per run). The wall-kept rule in `strategy.ts` (the
  "ring cannot follow a town wall; it stays" branch) measures coverage on the offset runs before the ring
  edges are built; when `runs` is empty it treats coverage as unknown and demolishes. The final ring edges
  that INV-P2 measures evidently differ for wl1. baroque-residenz s0–s19 and grid-port s0–s19 (apart from
  the M2 "no market site" refusals on s7 s8 s10 s11 s17 s19, which are out of scope) are otherwise clean.
  A full model dump of s14 is at the path given in the dispatch ({violations, model}); a run takes 255 s,
  longer than an agent's foreground limit, so diagnose from the dump and from code; the orchestrator
  re-runs s14 and the sweeps after your commit.
Read: §6.3, §6.4, C1 (INV-P2 row)
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/invariants.ts (read only — don't
  loosen INV-P2)
Do: decide wall-kept against the same ring geometry INV-P2 later measures (or re-check after the ring edges
  are final and restore an uncovered wall with its gates); a wall with no ring run near it stays. Commit;
  `npm run detlint`; run grid-port s0 and baroque-residenz s0 (each under 150 s) to show nothing else moved.
Done-check: orchestrator-run `node scripts/probe.ts grid-port s14` (from packages/layers) reports 0 violations.
Out of scope: the M2 market-site refusals; performance.

**CP-M3a — Gallery review.** After Step 13. The orchestrator puts `spikes/M3a/gallery/index.html`,
the performance numbers and the agents' open questions to Alexey. Nothing after this line starts
until he answers; his feedback becomes an amendment and fix cards.

Cards 14–19 come from Amendment 1 (CP-M3a). Seed times at dispatch (sweep at dfaf3dc): open-town-1900
22–70 s, baroque-residenz 45–145 s, planned-city 81–229 s, ring-city 98–261 s, grid-port 3–5 min,
haussmann-city 4.5–14 min; 300k capital 193 s, 2.7 GB, 16 005 lots. A step agent's foreground command
is cut at about 150 s: run only seeds that fit, and leave longer runs (sweeps, haussmann-city, 300k,
M2 hash checks) to the orchestrator, who runs them after your commit and reports back.

**Step 14 — Make generation fast enough to sweep.**  model: opus · parallel-ok: yes (with Step 15) · depends: CP-M3a
Goal: §13 performance targets, including the ≤ 2 h full sweep; output unchanged where possible.
Read: §13, §5, §6.2, §6.4, §6.5, §9b
Files: packages/layers/src/planned/*.ts, packages/layers/src/shared/*.ts (shared code: M2 hashes must not change), packages/layers/scripts/measure.ts
Do:
- Profile (`node --cpu-prof`) open-town-1900 s0 and ring-city s4 (each < 150 s); find the hot
  paths (lot cutting, polygon clipping, planarizing, spatial queries, re-grow attempts) and fix the
  biggest first. Pure speed-ups must keep each preset's output hash identical: record the sha256 of
  `generate()` for open-town-1900 s0–s2 and baroque-residenz s0 before you start and compare after
  each commit.
- Output-changing speed-ups are allowed only for the re-grow loop (haussmann-city needs 4 attempts:
  a better first estimate of `A_t` from the measured net share). List them separately in the
  hand-back.
- Explain the 300k lot count (16 005 lots for P 300 000; haussmann-city at P 250 000 has ~15 600):
  report core vs planned lots, base-lot equivalents and gross density from one run at P 60 000
  (`planCity`, year 1900, capital) — fix it if it breaks §8.2, otherwise report.
- Commit after each speed-up; `npm run detlint`.
Done-check: your hand-back gives before/after times for open-town-1900 s0 and ring-city s4 and the
  hash comparison; the orchestrator then measures ring-city (median of 3), the 300k run and the full
  sweep against §13, and runs the M2 hash check (12 presets × s0–s4 against a67e0fe).
Out of scope: changing any §6 rule; Step 15's rendering.

**Step 14b — Finish Step 14.**  model: opus · parallel-ok: no · depends: Step 14
Goal: as Step 14 (§13 targets, the ≤ 2 h sweep), for what Step 14 did not reach before its turn limit.
State at dispatch: Step 14 committed three output-identical speed-ups (29521bc PolyIndex for large
  polygons and a plain slope grid; 9bcfd80 clipper calls skipped when the answer is known; 5a31b9e
  bbox-filtered simplicity test). Orchestrator check at 5a31b9e (two runs in parallel, so times are
  noisy): 67 hashes identical to a3c14c9 (12 M2 presets × s0–s4, open-town-1900 s0–s2,
  baroque-residenz s0, ring-city s0 s1 s4). Times before → after: open-town-1900 s0–s2 36/56/29 →
  14/19/10 s; baroque-residenz s0 110 → 60 s; ring-city s4/s0/s1 145/179/225 → 76/115/165 s
  (target median 60 s); M2 `city` and `ward-city` unchanged (33–108 s). Not done: the re-grow
  estimate, the 300k lot-count report, the progress entry. Dev scripts left by Step 14:
  `scripts/hash.ts <preset> <seed>…` (hash, violations, time; `BW_DEADLINE_S` stops a run so
  `--cpu-prof` still writes) and the uncommitted `scripts/cachetown.ts` (town layer cached on disk,
  so a slow preset's planned layer can be profiled alone) — commit it if you use it.
Read: §13, §5, §6.2, §6.4, §6.5, §9b
Files: as Step 14
Do: Step 14's bullets that remain, ring-city first (profile ring-city s4 and s0 through cachetown);
  write the Step 14 + 14b progress entry before your last long batch.
Done-check: as Step 14.
Out of scope: as Step 14.

**Step 15 — Make the debug map readable.**  model: sonnet · parallel-ok: yes (with Step 14) · depends: CP-M3a
Goal: the debug SVG and gallery meet FR-32 (Amendment 1).
Read: FR-32, §8.1
Files: packages/layers/scripts/debug-svg.ts, packages/layers/scripts/gallery.ts
Do:
- Crop to the built extent + 5%; legend in a panel outside the map; distinct colour/stroke per street
  class and per landmark type; landmarks as dots, no names on the map; district outlines distinct
  from lot fills. The M2 gallery uses the same script: keep it working.
- Check one rendering by eye: `rsvg-convert -w 1200` of open-town-1900 s0 and baroque-residenz s0
  (`node scripts/gallery.ts --set m3a --presets open-town-1900,baroque-residenz --seeds 1 --no-index`).
Done-check: both PNGs show the whole town, the legend beside or below it, and no text labels on the
  map; report the PNG paths.
Out of scope: generation code; re-rendering the full gallery (orchestrator).

**Step 16 — Set the preset populations to the planner's split.**  model: sonnet · parallel-ok: yes (with Step 20) · depends: Step 14b
Goal: every §7.3 preset equals `planCity` with its stated values, populations and eras included.
Read: §7.3, §7.2
Files: packages/layers/src/presets.ts, packages/layers/test/m3a-preset-equiv.test.ts, packages/layers/test/m3a-sweep*.ts
Do: set the town/planned populations and planned era per §7.3; make the equivalence test assert
  populations and eras equal, and add `baroque-residenz` to it (`planned: "force"`).
- Sweep sharding (orchestrator request, Step 14b times: haussmann-city ~300–360 s per seed, so its one
  file alone takes ~2 h): split each `m3a-sweep-<preset>.test.ts` into `…-a` (even seeds) and `…-b`
  (odd seeds) sharing the helper, so `--test-concurrency=3` runs a slow preset's halves in parallel.
Done-check: `node --test packages/layers/test/m3a-preset-equiv.test.ts` passes for all 5 fixed presets;
  `BURGWRIGHT_SWEEP_SEEDS=2 node --test packages/layers/test/m3a-sweep-open-town-1900-*.test.ts` runs s0 and s1, one per file.
Out of scope: re-tuning anything the new populations expose (report it).

**Step 17 — Every planned street serves houses (INV-P5).**  model: sonnet · parallel-ok: no · depends: Step 16
Goal: no planned street or lane leads nowhere; pruning ends near the target.
Read: §6.5, §6.2 step 4, §7.4 (INV-P5), C1 (INV-06, INV-07 rows)
Files: packages/layers/src/planned/invariants.ts, packages/layers/src/planned/lots.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-lots.test.ts
Do:
- Register INV-P5. On open-town-1900 s0–s5 (Alexey: streets and lanes lead nowhere or serve one house;
  s5 "mostly correct") find whether the edges are planned or kept lower edges, and whether the lots
  beside them lack buildings (a derivation gap) or are absent; fix the cause.
- grid-port s17 (generates since M2 Step 20, 61108b1): 5 × INV-06 "lot planned.0.lk2…lk6 does not
  front its street edge planned.0.seet" (111 s per run; the orchestrator re-runs it after your commit).
- Served-street removal per §6.5 after lots and landmarks; pruning stops at ≤ target + 2%.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/m3a-sweep-open-town-1900-*.test.ts`
  passes with zero violations including INV-P5; the orchestrator runs the other presets.
Out of scope: shape of `E` (Step 19).

**Step 17b — INV-P5 on the other presets.**  model: sonnet · parallel-ok: no · depends: Step 18b
Goal: INV-P5 holds on every §7.3 preset, not only open-town-1900.
State at dispatch (4-seed sweep started at 87d32de, Step 18 landed mid-run): 68 INV-P5 violations, e.g.
  planned-city s0 "planned street planned.0.sedx … sedy, see1, see2 is fronted by no lot with a
  building and no landmark lot", s1 lanes sef8 sef9 sefe seff + street sefa, s2 seez sef0 sef1 sef3
  sef5 sef7, s3 (2); haussmann-city s1 se2 se3 se4 se5, s2 se6g, s3 se7 se18i; grid-port s0 (1), s2 (4),
  s3 (4); ring-city s3 (1). baroque-residenz s0–s3 and ring-city s0–s2 clean.
  Orchestrator's reading of the dumps at 5a66c7b: every violating edge in planned-city s0/s1, grid-port
  s0, haussmann-city s2 and haussmann-city s5 (se3 se4 se5) is a gate link tagged `{role: "ring",
  link: "gate"}` (strategy.ts emits that tag when the gate is > GATE_JUNCTION_MAX_M − 1 from the ring,
  else `role=gate-link`). The served-street pass exempts `role=ring`; INV-P5 exempts only
  `role=gate-link`, so the two disagree. One genuine case: haussmann-city s5 `planned.0.seup`
  (`{role: "planned", family: "minor"}`). Dumps of planned-city s0/s1, grid-port s0 and
  haussmann-city s5 are given in the dispatch; a planned-city run is ~90–130 s, haussmann ~5 min.
Read: §6.5 (Served streets), §7.4 (INV-P5), §6.3, §6.8
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/invariants.ts, packages/layers/src/planned/tuning.ts
Do: make INV-P5 and the served-street pass use one shared exemption rule: gate links count as
  gate-links whichever tag they carry (`role=gate-link`, or `role=ring` with `link=gate`); other
  `role=ring` edges are boulevards and outside INV-P5's classes. Then find why haussmann-city s5
  `planned.0.seup` survived the pass (from the dump) and fix that cause.
Done-check: `node scripts/probe.ts planned-city s0` and `open-town-1900 s0` (from packages/layers) give
  0 violations; the orchestrator reruns the other failing seeds.
Out of scope: shape of `E` (Step 19).

**Step 18 — Villa quarter, parks of ≥ 2 ha, a church per Neustadt.**  model: sonnet · parallel-ok: no · depends: Step 17
Goal: §6.9 and §6.10 as amended.
Read: §6.9, §6.10, §8.2
Files: packages/layers/src/planned/townscape.ts, packages/layers/src/planned/baroque.ts, packages/layers/test/planned-townscape.test.ts, packages/layers/test/baroque.test.ts
Do: the villa quarter (one contiguous group, 5–10% of planned residential lots, no villas elsewhere);
  parks merge adjacent blocks to ≥ 2 ha or are skipped; ≥ 1 church per planned layer.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/planned-townscape.test.ts
  packages/layers/test/baroque.test.ts` passes, asserting on open-town-1900 one connected villa
  district holding 5–10% of planned lots, every park ≥ 2 ha, and a church on baroque-residenz.
Out of scope: §6.9 wealth formula.

**Step 18b — A palace for a small baroque Neustadt.**  model: sonnet · parallel-ok: no · depends: Step 18
Goal: every baroque capital gets its `palace` and fan (§6.10), at the planner's split.
State at dispatch: since Step 16 (baroque-residenz planned P 8 000 → 5 600, the planner's split),
  `planFan` in `baroque.ts` finds no site ("no site for the palace fan", WARN) and `baroque.test.ts`
  fails at "one palace" on s0 (also without Step 18's changes).
Read: §6.10, §6.2
Files: packages/layers/src/planned/baroque.ts, packages/layers/src/planned/tuning.ts, packages/layers/test/baroque.test.ts
Do: find why the fan has no site at this size (the far end of `E` too shallow for a 1.5–3 ha palace
  plus forecourt and 3 or 5 rays?) and scale the fan to `E` (shorter rays, 3 rays, palace at the low
  end of its range) rather than skipping it; a capital's Neustadt always gets its palace. Don't change
  §7.2's split.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=2 node --test packages/layers/test/baroque.test.ts` passes (run the
  seeds that fit; ~50 s each) with zero violations, a palace, 3 or 5 fan avenues and a church.
Out of scope: bastions; the villa quarter (baroque has none).

**Step 19 — Shape of the extension area.**  model: opus · parallel-ok: no · depends: Step 17b
Goal: `E` grows in wedges along the avenues and has no enclosed buildable hole (§6.2 step 3).
Read: §6.2, §6.3, §6.4, §6.8
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/tuning.ts
Do:
- From model dumps the orchestrator gives you (haussmann-city s2 and s5, ring-city s0; each run is too
  long for you), explain: haussmann-city s2 reads as "a star surrounded by a ring of boulevard";
  haussmann-city s5 has a large hole near its north; ring-city's `E` is a thin uniform belt. Fix the
  causes per §6.2 step 3 (avenue pull, hole fill).
- Check on open-town-1900 s0 and baroque-residenz s0 (fast) that nothing else broke.
Done-check: the orchestrator regenerates those three seeds: the sector-depth ratio ≥ 2 on ring-city
  s0 and haussmann-city s2, no enclosed dry hole ≥ 2 ha on haussmann-city s5, zero violations.
Out of scope: performance beyond keeping Step 14's gains.

**Step 19a — Finish the shape of `E` from the Step 19 work in progress.**  model: opus · parallel-ok: no · depends: Step 19
Goal: Step 19's uncommitted diff, cleaned, tuned and committed (§6.2 step 3).
Read: §6.2, §6.5
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/tuning.ts, packages/layers/src/geom2/boolean.ts
Do:
- The working tree holds Step 19's diff (copy: `spikes/M3a/step19-wip.patch`, untracked, never commit
  it). Already in it: `clearPinches` before polygonising E; `enclosedHoles` hole fill (also land between
  the ring and `O` that touches the ring line); `shrinkSafe` for `O`; avenue distance only from avenue
  cells outside the ring and `O`; block pruning ordered by `ext.costAt`; additive
  `differenceKeepingHoles` in boolean.ts (touching holes pulled in by 0.2 m instead of dropping the
  piece), used for E's cuts, the `O` hole cut and `region`.
- Remove the debug code (`BW_T`/`BW_AW` env reads, `performance.now`, `console.log`,
  `globalThis.__areaDbg`, the REGION print). Do not cut the big M2 blocks out of `E` (that gave 79
  INV-L2 violations; Step 19b handles them).
- Tune `AREA_AVENUE_WEIGHT` on ring-city s0 (cached town): measured ratio 1.53 at 0.5 with all
  sources; with sources outside only, weight 1 already leaves three sectors at 0–97 m. Aim for sector
  ratio 2–4 with every non-water sector ≥ 100 m deep [VERIFY].
- Check haussmann-city s5 with the cached-town driver for enclosed dry holes ≥ 2 ha.
- detlint; open-town-1900 s0 and baroque-residenz s0 at zero violations.
Done-check: `npm run detlint` clean; the orchestrator regenerates ring-city s0, haussmann-city s2 and
  s5: zero violations, ring-city ratio ≥ 2, no `booleanStats.dropped` piece in the planned layer.
Out of scope: the land inside big kept M2 blocks (Step 19b); changing `fromPc`'s default.

**Step 19b — Infill of empty town blocks.**  model: opus · parallel-ok: no · depends: Step 19a
Goal: large empty interiors of kept town blocks become part of `E` (§6.2 step 4 Infill); a planned
layer far below target warns (§6.5).
Read: §6.2, §6.5, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/tuning.ts
Do:
- Implement Infill per §6.2 step 4: eligible blocks, demolition (reason `planned-infill`), re-emitted
  lot copies tagged `from`, interior pieces ≥ 2 ha joined to `E` before growth is measured against
  `A_t`; the copies must satisfy INV-L1 and INV-L2 against the planned blocks of §6.5.
- The < 50% WARN of §6.5.
- Work on haussmann-city s5 with the cached-town driver (`scratchpad/dbg/drive.ts`, `hcheck19a.ts`):
  after Step 19a, land is still empty inside the town south of the river (the middle of the southern
  core) and in a band north of the core, inside the ring. Find which kept blocks hold it and infill
  them. Check open-town-1900 s0 and baroque-residenz s0 at zero violations.
Done-check: `npm run detlint` clean; the orchestrator regenerates haussmann-city s2 and s5: zero
  violations, planned residential lots within ±10% of target, no WARN of §6.5, the s5 voids built.
Out of scope: the polygon boolean's default piece handling (CP-M3a2 question).

**Step 19c — Infill also of blocks that hold a landmark.**  model: sonnet · parallel-ok: no · depends: Step 19b
Goal: §6.2 step 4 Infill no longer excludes blocks that hold a landmark lot.
Read: §6.2, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts
Do:
- Drop the landmark exclusion of Step 19b. The landmark lot is not demolished or re-emitted; it keeps
  its lower block reference; planned blocks and copies keep clear of it (it plus 5 m is a hole in `E`).
- Use the cached-town driver (scratchpad `dbg/drive.ts`, `dbg/hcheck19a.ts`) on haussmann-city s5
  (kept-for-landmark interiors at 619ef03: town.0.b1 3.0 ha, b1x 1.8, b3 2.6, b4 6.4, b5 4.8) and s2.
  Run open-town-1900 s0 and baroque-residenz s0 (they gain infill: b1 12.9 ha / b1 8.8 ha).
Done-check: `npm run detlint` clean; zero violations on all four runs; the orchestrator regenerates
  haussmann-city s5: the interiors above are built, planned lots within ±10% of target.
Out of scope: the polygon boolean's default piece handling.

**Step 19d — Infill copies keep INV-L2; infill cost.**  model: opus · parallel-ok: no · depends: Step 19c
Goal: zero INV-L2 with Infill on haussmann-city s2 and s5, and no large slowdown from Infill (§6.2 step 4).
Read: §6.2, §6.5, §7.4, §13
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts, packages/layers/src/planned/area.ts
Do:
- At 0b067ef the orchestrator's full runs give: haussmann-city s2 32 INV-L2 (30 "lot planned.0.l… lies
  outside its block planned.0.b9 / b9a", 2 block overlaps), 414 s (168 s at 6c676ba); s5 2 INV-L2
  ("block planned.0.b4 overlaps block planned.0.b4i / b4j"), 231 s; ring-city s0 0, 83 s. Dumps are given
  to you. Find the cause from the dumps (blocks b9/ba on s2 and b4/b4i/b4j on s5: which come from
  fillBlocks, which hold infill copies) and fix it.
- Find what made s2 2.5× slower (the `exclude` cut in fillBlocks is a suspect) and bring it back near
  the 6c676ba time.
Done-check: `npm run detlint` clean; open-town-1900 s0 and baroque-residenz s0 zero violations; the
  orchestrator regenerates haussmann-city s2, s5 and ring-city s0: zero violations, s2 ≤ 200 s.
Out of scope: the polygon boolean's default piece handling.

**Step 19e — Last infill block overlap.**  model: opus · parallel-ok: no · depends: Step 19d
Goal: zero INV-L2 on haussmann-city s5 (§6.2 step 4, §7.4).
Read: §6.2, §7.4
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/area.ts
Do:
- At 141679d the orchestrator's full run of haussmann-city s5 gives one INV-L2: "block planned.0.b4v
  overlaps block planned.0.b59" (dump given). haussmann-city s2 and ring-city s0 are clean. Find which
  of the two is a copy block and why the 0.15 m subtraction of Step 19d missed it; fix it.
- Seeds are strings: the gallery seeds are "s0", "s2", "s5", not "0", "2", "5". A cached-town run
  must use the same seed string, or it checks a different town.
Done-check: `npm run detlint` clean; a cached-town run of haussmann-city "s5" has zero violations;
  open-town-1900 s0 and baroque-residenz s0 zero violations.
Out of scope: geom2 `intersectConvex` holes (CP-M3a2 question).

**Step 19f — A per-seed time limit and timings in the sweeps.**  model: sonnet · parallel-ok: yes (with Step 19g) · depends: Step 19e
Goal: a sweep seed that runs too long fails as "timeout after N s" instead of hanging the run, and every
  seed's time is reported against a budget (§13).
Read: §7.4, §13
Files: packages/layers/test/m3a-sweep.ts, packages/layers/test/sweep.ts (only if a shared helper belongs there)
Do:
- At b210e2c a CP-M3a2 sweep shard (ring-city odd seeds) ran 1 h 47 min at 100% CPU before it was
  killed: ring-city s5 never finishes (Step 19g fixes that). `generate` is synchronous, so node:test's
  own `timeout` cannot interrupt it. Run each seed in a `worker_threads` Worker and `terminate()` it at
  the limit; the test then fails with `${preset} ${seed}: timeout after N s`. (A cooperative `signal`
  deadline alone is not enough: a hang inside a loop that never checks it is exactly the case.)
- Per-preset budget in seconds (typical solo time per seed at b210e2c, rounded up): open-town-1900 60,
  baroque-residenz 120, grid-port 180, planned-city 180, ring-city 180, haussmann-city 300 [VERIFY].
  Limit = 3 × budget; `BURGWRIGHT_SWEEP_TIMEOUT_S` overrides the limit for every preset (for tests of
  the harness itself).
- Keep the per-seed line, and add the budget: `${preset} ${seed}: N lots, V violations, T s (budget B s)`,
  with ` OVER BUDGET` appended when T > B. Over budget is not a failure.
- Generation output must be unchanged (same hashes); only the harness changes.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=2 node --test test/m3a-sweep-open-town-1900-a.test.ts` passes with the
  budget lines; `BURGWRIGHT_SWEEP_SEEDS=1 BURGWRIGHT_SWEEP_TIMEOUT_S=3 node --test
  test/m3a-sweep-baroque-residenz-a.test.ts` fails in ≈ 3 s with "timeout after 3 s" and the process exits;
  `npm run detlint` clean. The orchestrator checks ring-city s5 against the real limit.
Out of scope: anything under packages/*/src.

**Step 19g — ring-city s5 never finishes.**  model: opus · parallel-ok: yes (with Step 19f) · depends: Step 19e
Goal: ring-city s5 generates within its sweep budget (180 s, Step 19f) with zero violations (§7.4, §13).
Read: §6.2, §6.5, §7.4, §13
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts, packages/layers/src/geom2/ (only the function that loops)
Do:
- At b210e2c, `timeout 600 node scripts/hash.ts ring-city s5` (in packages/layers) is killed at 600 s;
  the other odd ring-city seeds finish in 97–172 s with 0 violations (s1 105 s, s3 97 s, s7 159 s).
  The infill work (Steps 19b–19e) is the likely origin; it was never swept.
- Find where it loops without your tool's time limit: `BW_DEADLINE_S=120 BW_LOG=2 node scripts/hash.ts
  ring-city s5` (cooperative stop; the log shows the last stage reached), and `node --cpu-prof` with the
  same deadline for the hot function. If the loop never checks the deadline, use `timeout 140` and the
  log instead. Fix the cause (a loop with no progress bound, a geometry case that never converges), not
  the symptom; if a loop needs a bound, also log a WARN naming the entity when it is hit.
- Check that ring-city s1 and s3 keep their hashes (above: s1 e64817467bb30f1c, s3 9d9df743f18e8f58) or,
  if they change, that they still have 0 violations; say which in your report.
Done-check: `npm run detlint` clean; `timeout 140 node scripts/hash.ts ring-city s5` prints 0v in under
  140 s (if it needs longer, report the time and hand the run to the orchestrator); `node scripts/hash.ts
  open-town-1900 s0 s1` 0v. Hand the 20-seed sweeps to the orchestrator (they exceed your limit).
Out of scope: the planned-city and baroque violations (Step 19h); general speed (Step 19i).

**Step 19h — planned-city, baroque-residenz and haussmann-city violations after Infill.**  model: opus · parallel-ok: no · depends: Step 19g
Goal: zero violations on all 20 seeds of planned-city, baroque-residenz and haussmann-city (§7.4).
Read: §6.2, §6.5, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts
Do:
- At b210e2c the 20-seed sweep gives planned-city 10/20 failing: s0 324, s2 129, s7 54, s11 160,
  s13 67, s14 1, s16 109, s17 35, s18 128, s19 66 violations (mostly INV-L2 block overlaps, some lots
  outside their block, one INV-P4); baroque-residenz s6 and s7 one each (INV-C1 "street edge
  planned.0.seg crosses wall town.0.wl1 away from its gates", INV-P4 "lot town.0.l2ka overlaps the
  corridor of avenue planned.0.see"); haussmann-city 18/20: s1 ≈ 49 INV-L1 lot overlaps and 8 INV-L2
  block overlaps, s11 one INV-P4 and one INV-P5 (each haussmann seed > 190 s: dumps only). The
  orchestrator gives you dumps of planned-city s0, s2, s14, baroque-residenz s6, s7 and haussmann-city
  s1, s11 (`{violations, model}`, from `scripts/dump.ts`). Group the violations by
  cause first; expect two or three causes, not one per seed.
- Work on the fastest failing seeds (planned-city s17, s19, s7 ≈ 75–85 s; baroque s6, s7 ≈ 60 s).
Done-check: `npm run detlint` clean; `node scripts/hash.ts planned-city s17 s19` and
  `node scripts/hash.ts baroque-residenz s6 s7` 0v; open-town-1900 s0 s1 0v. The orchestrator runs the
  full sweeps of every planned preset before accepting the card.
Out of scope: speed (Step 19i); the polygon boolean's default piece handling.

**Step 19h2 — Finish Step 19h.**  model: opus · parallel-ok: no · depends: Step 19h
Goal: as Step 19h: zero violations on the failing seeds of planned-city, baroque-residenz and
  haussmann-city (§7.4).
Read: §6.2, §6.5, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts
Do:
- Step 19h (4ce2cdd; its progress entry lists causes A–D and their fixes) left: planned-city s7 1 INV-L2
  (copy lot l2mu sticks out of copy block b2; cause D's fix is unverified: `node scripts/cachetown.ts
  planned-city s7`, town cached in /tmp/bw-town-cache); haussmann-city s11 1 INV-P5 on `planned.0.se8e`
  ("Mill Street", replaces `town.0.se202`), not investigated (19h's guess: the served-street pass
  deletes lots whose frontage it removed after testing which streets are served); haussmann-city s1
  (≈ 49 INV-L1, 8 INV-L2 at b210e2c; probably cause A, unchecked). Dumps at b210e2c in
  `~/.cache/burgwright-runs/dumps/`; untracked `scripts/x19h-cache.ts` is cachetown plus
  `BW_DUMP=<file>` writing `{violations, model}`.
- Haussmann seeds take > 400 s in full; use the cached-town drivers (planned layer only) for them.
Done-check: `npm run detlint` clean; cached-town runs 0v on planned-city s7, s0, s2, s14, haussmann-city
  s1, s11; `node scripts/hash.ts open-town-1900 s0 s1` 0v. The orchestrator runs the full sweeps of every
  planned preset before accepting.
Out of scope: speed (Step 19i); the polygon boolean's default piece handling and `toPc`'s despike
  threshold (CP-M3a2 questions).

**Step 19i — Undo the Step 19h slowdown; back to pre-Infill speed.**  model: opus · parallel-ok: no · depends: Step 19h2
Goal: every preset's seeds back within their sweep budgets (Step 19f), first by removing the 3.6×
  slowdown that Steps 19h/19h2 added (§13).
Read: §6.2, §6.5, §13
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts
Do:
- Solo, `node scripts/hash.ts ring-city s2`: d224e53 (after Step 19g) 38.3 s (cpu 48.3 s), 0v; 866d3b9
  (after Step 19h2) 137.4 s (cpu 159.7 s), 0v. The sweep at 866d3b9 (4 processes on 4 cores) gives
  ring-city 324–408 s, planned-city 360–413 s, grid-port 457–507 s per seed, and every haussmann-city
  seed hits the 900 s limit. No seed that finished had a violation.
- Find which change does it: Step 19h (4ce2cdd: disjoint E pieces at the end of area.ts, per-piece
  clipping, fan ray shortening, percée lot re-check) or Step 19h2 (acdca89: `holesBySpike`, the served
  pass deriving buildings for lower lots). Compare with `git stash`/`git show` on ring-city s2 and
  `node --cpu-prof` (`BW_DEADLINE_S=130`). Make the slow part cheap (spatial index, bbox prefilter,
  doing it once instead of per attempt) without changing what is generated where you can; if a hash
  must change, say why.
- Then, if there is room, the pre-Infill gap: planned-city seeds took 56–71 s before Infill
  (Step 14) and 73–175 s at b210e2c.
Done-check: `npm run detlint` clean; solo `node scripts/hash.ts ring-city s2` ≤ 45 s with 0v;
  `node scripts/hash.ts planned-city s17` and `open-town-1900 s0 s1` 0v, times reported. The
  orchestrator runs the full sweeps before accepting the card.
Out of scope: changing what is generated, beyond what a speed fix forces.

**Step 19j — haussmann-city s18 exceeds the sweep limit.**  model: opus · parallel-ok: no · depends: Step 19i
Goal: haussmann-city s18 generates within its sweep budget (300 s) with zero violations; s10 and s11
  back under budget if the same cause slows them (§7.4, §13).
Read: §6.2, §6.5, §6.8, §13
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts, packages/layers/src/geom2/ (only a function that loops)
Do:
- Sweep at 8216fe9 (one preset at a time, 2 processes): every other preset 20/20 within budget;
  haussmann-city 19/20 with 0v, s18 "timeout after 900 s", s10 405 s, s11 301 s, the other seeds
  110–241 s.
- A full s18 run exceeds your tool limit. Build the cached town once (`scripts/x19h-cache.ts` /
  `cachetown.ts`, town for "s18"), then run the planned layer with `BW_DEADLINE_S=120 BW_LOG=2` (last
  stage reached) and `node --cpu-prof`; if it never checks the deadline, `timeout 140` and the log.
  Step 19g's case (polygon-clipping looping without throwing on near-coincident edges) is one
  candidate; another is an attempt loop that never converges. Fix the cause; if a loop needs a bound,
  log a WARN naming the entity when it is hit.
Done-check: `npm run detlint` clean; cached-town haussmann-city s18 0v with its planned-layer time
  reported; `node scripts/hash.ts ring-city s2` and `open-town-1900 s0 s1` keep their hashes
  (5026e94f81ae5b69, ca9bb53146442fa3, fe33c4e13b9e7d0a) or report why not. The orchestrator runs the
  full sweeps before accepting.
Out of scope: the polygon boolean's default piece handling and `toPc`'s despike threshold.

**Step 20 — Finer market search when the first finds none.** M2 amendment 11, card in
`M2-water-organic-village.md` §10; dispatched by the orchestrator alongside Step 16.

**CP-M3a2 — Second gallery review.** After Steps 14–20: the orchestrator runs the full sweep and the
M2 hash check, re-renders the gallery, and puts it and the §13 numbers to Alexey.

**Step 21 — Baroque Neustadt on one side, always with its palace.**  model: opus · parallel-ok: yes (with M2 Step 21) · depends: — [Amendment 3]
Goal: every baroque-residenz seed has its Neustadt on one side of the town with a palace and fan; INV-P7 registered.
Read: §6.10, §6.2, §6.9 (palace row), §7.4, §9b
Files: packages/layers/src/planned/{baroque,area,strategy,tuning}.ts, packages/layers/src/invariants/ (INV-P7), packages/layers/test/baroque.test.ts
Do:
- baroque-residenz s3 (gallery): no palace, no fan, `E` spread around the wall, 75% of planned lot area `yard`. Find why (fan site search, growth seeding from the gate road, Step 19a hole fill or Infill adding land on other sides) and fix per §6.10.
- Register INV-P7; tag fan avenues `role=fan`.
- baroque.test.ts: s0–s5 at least (the seeds that fit; s3 included), asserting palace, fan, sector.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts` passes with 0 violations; report the 20-seed command for the orchestrator.
Out of scope: block dimensions and fill (Step 24); other presets.

**Step 21a — baroque-residenz s8, s15: planned block overlaps the town.**  model: opus · parallel-ok: yes (with M2 Step 21a) · depends: Step 21
Goal: zero violations on all 20 baroque-residenz seeds.
Read: §6.10, §6.2, §7.4
Files: packages/layers/src/planned/{baroque,area,strategy}.ts, packages/layers/test/baroque.test.ts
Do:
- The orchestrator's 20-seed run at ceef58f fails two seeds with INV-L2: s8 "block planned.0.b1b overlaps block town.0.b1", s15 "block planned.0.b15 overlaps block town.0.b1" (m3a-sweep and baroque.test.ts agree on s8). s0–s5 pass. First check whether s8 also fails at `1fc03f0^` (before Step 21); then find why the one-sided growth (or the retry over sides) lets a planned block cover town land, and fix it.
- Seeds are strings ("s8").
Done-check: detlint rc 0; `hash.ts baroque-residenz s8 s15` 0 violations; `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts` passes; report the 20-seed command for the orchestrator.
Out of scope: block dimensions and fill (Step 24); other presets.

**Step 21b — planned-area and planned-lots tests fail.**  model: sonnet · parallel-ok: no · depends: Steps 21a, M2 Step 21a
Goal: `planned-area.test.ts` and `planned-lots.test.ts` pass at 20 seeds, with each failing assertion either fixed in the code or brought in line with this doc (no loosening without a § that allows it).
Read: §6.2, §6.4, §7.4, §9b
Files: packages/layers/test/{planned-area,planned-lots}.test.ts; packages/layers/src/planned/ only if the code is wrong
Do:
- The orchestrator's 20-seed run at bb2884f (same result on Node 22 and Bun) fails:
  planned-area: "E over ring-city lower layers" and "E over open-town-1900 lower layers": `E outside O`;
  planned-lots: "ring-city s10: 11 of 307 planned streets serve no lot (INV-P5 …)", "open-town-1900 s0: 413 perimeter lots vs target 481 (±10%)", "≥ 1 demolished suburb lot over the seeds" (0.34 ms: likely nothing generated to check).
  The m3a sweeps of all six presets pass 20/20 at the same commit.
- First find, per failing assertion, the commit where it started failing (`git bisect` in a temporary worktree outside the repo, every run under `timeout`, 3 seeds where that reproduces it). Then decide by the doc: if a folded amendment (e.g. Infill of town blocks, §6.2) made the old assertion wrong, update the test to the doc's current rule and cite the §; if the code breaks the doc, fix the code.
- Seeds are strings ("s10").
Done-check: detlint rc 0 if src changed; `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/planned-area.test.ts packages/layers/test/planned-lots.test.ts` passes (planned-lots took ~20 min; use `timeout 2400`); if src changed, `hash.ts` of every M3a preset at s0 listed before/after.
Out of scope: other test files; Step 24 block sizes.

**Step 21c — open-town-1900 s1: villa quarter split in two.**  model: sonnet · parallel-ok: no · depends: Step 21b
Goal: `planned-townscape.test.ts` passes at 20 seeds; the villa quarter stays one contiguous group (§6.9).
Read: §6.9 (Villa quarter), §6.2, §6.4
Files: packages/layers/src/planned/ (the villa-quarter selection, likely strategy.ts or a townscape module); the test only if it contradicts §6.9
Do:
- The orchestrator's 20-seed run at 90fb394 (Bun; Node gives the same output) fails "open-town-1900: one villa quarter, parks >= 2 ha, a church" with "s1: one connected villa district". Step 21b (b1a344d) made open-town-1900 re-grow on the final lot count, which changes its output; first confirm s1 passes at `b1a344d^` (temporary worktree outside the repo, under `timeout`).
- Find why the chosen group is not one contiguous set of whole blocks (a later re-grow or townscape pass splitting it, landmarks or parks cutting through it, or adjacency computed before the final blocks) and fix it per §6.9.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3000 node --test packages/layers/test/planned-townscape.test.ts` passes; `hash.ts` of every M3a preset at s0 before/after (only open-town-1900 and other villa presets may change, each explained).
Out of scope: the open-town-1900 lot-count band (parked for CP-M3a3).

**Step 21d — open-town-1900 lot count off the band's lower edge.**  model: sonnet · parallel-ok: no · depends: Step 21c, M2 Step 22a
Goal: §6.4's lot rule (±10% of the size-model target, §8.2) holds for open-town-1900 at 20 seeds with margin: no seed below −7%; the other planned presets stay in band.
Read: §6.4 (Pruning), §8.2, §9b
Files: packages/layers/src/planned/{tuning,strategy}.ts (re-grow), packages/layers/test/planned-lots.test.ts (only if it contradicts §6.4), DECISIONS.md
Do:
- The orchestrator's 20-seed run at 46ebb75 (after M2 Step 22) fails planned-lots with "open-town-1900 s14: 427 perimeter lots vs target 481 (±10%)". At 90fb394 the 20-seed error was −10.0% … +0.2%, 14 of 20 below −5%: the re-grow aims at target·(1 + REGROW_AIM) but ends at the band's lower edge.
- Tabulate final count / target for open-town-1900 s0–s19 first (one script, cached towns allowed). Find why the re-grow stops short (REGROW_AIM too low, re-grow cap, E cannot grow further, or parks/landmarks/served-street removal taking lots after the last re-grow) and fix that cause; tune constants only if the cause is the aim.
- Same table for the other planned presets at s0–s4 to check none is pushed above +10%.
Done-check: detlint rc 0; the table before/after in the progress entry; `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3600 node --test packages/layers/test/planned-lots.test.ts` passes; `hash.ts` of every M3a preset at s0 before/after (each change explained). Other 20-seed sweeps: orchestrator.
Out of scope: M2's town lot band (M2 Step 22a); holesBySpike (Step 23).

**Step 21e — ring-city s13: planned street crosses the town wall away from its gates.**  model: opus · parallel-ok: no · depends: Step 21d, M2 Step 22b
Goal: ring-city s13 has zero violations (§7.4, C5 INV-C1) and the other ring-city seeds stay clean.
Read: §6.2, §6.3, §6.4, C4, C5 (INV-C1 row)
Files: packages/layers/src/planned/ (whichever of network.ts, ring.ts, streamlines.ts, area.ts produces the edge), DECISIONS.md
Do:
- The orchestrator's 20-seed run at 238860b (Bun) fails five files (m3a-sweep-ring-city-b, planned-lots, planned-network, planned-ring, planned-townscape) on one violation: "INV-C1: street edge planned.0.set7 crosses wall town.0.wl1 away from its gates". It appeared after M2 Step 22a (0d6ac69, town lots in base-plot equivalents), which changes the town and therefore E; Step 21d found the same hash with and without its own change.
- Find which pass creates or keeps `planned.0.set7` across the wall (a streamline, avenue or ring segment not clipped to E, or a link that should end at a gate) and fix that cause per §6.3/§6.4; don't loosen INV-C1 and don't special-case the seed.
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s13 s0 s2` all 0v (s0/s2 hash before/after, changes explained); `BURGWRIGHT_SWEEP_SEEDS=3 timeout 2400 node --test packages/layers/test/planned-ring.test.ts` passes. 20-seed sweeps: orchestrator.
Out of scope: haussmann-city (Steps 21f, 21g); villa quarter (Step 21h).

**Step 21f — haussmann-city s11: two planned lots overlap.**  model: opus · parallel-ok: no · depends: Step 21e
Goal: haussmann-city s11 has zero violations (C5 INV-L1); the other haussmann seeds stay clean.
Read: §6.5, §6.8, C5 (INV-L1 row)
Files: packages/layers/src/planned/ (lots.ts, percees.ts or strategy.ts, whichever makes the pair), DECISIONS.md
Do:
- The 20-seed run at 238860b fails m3a-sweep-haussmann-city-b and percees.test.ts on "INV-L1: lot planned.0.l4ev overlaps lot planned.0.l6h8" (s11, ≈ 130 s per run). Not seen in earlier full sweeps; candidates are M2 Steps 22/22a/22b (despike, town lot band, fixed polygon-clipping) and M3a Step 21d (re-grow/prune).
- Find which pass makes each of the two lots (perimeter fill, percée margin re-lot, infill copy, re-grow) and why the second is not cut against the first; fix that cause. Bisect only if the cause is not readable from the two lots' tags and geometry.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s11 s16 s0` — s11 0v, s0 hash before/after (change explained); s16 is Step 21g's and may still fail. 20-seed sweeps: orchestrator.
Out of scope: s16 INV-P4 (Step 21g) unless it has the same cause, in which case fix both and say so.

**Step 21g — haussmann-city s16: town lot inside an avenue corridor.**  model: opus · parallel-ok: no · depends: Step 21f
Goal: haussmann-city s16 has zero violations (§7.4 INV-P4).
Read: §6.3, §6.8, §7.4 (INV-P4 row)
Files: packages/layers/src/planned/ (percees.ts, corridor.ts or strategy.ts), DECISIONS.md
Do:
- The 20-seed run at 238860b fails m3a-sweep-haussmann-city-a on "INV-P4: lot town.0.l4xx overlaps the corridor of avenue planned.0.se6d" (s16, ≈ 200 s per run). A town lot that survives inside an avenue corridor means the corridor demolition/trim (§6.8) missed it; check first whether Step 21f already fixed it.
- Find why `town.0.l4xx` is neither demolished nor trimmed (corridor polygon vs final edge path, despiked or re-lotted town lot, lot added after the corridor pass) and fix that cause.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s16 s11 s0` all 0v (s0 hash before/after, changes explained). 20-seed sweeps: orchestrator.
Out of scope: ring-city, villa quarter.

**Step 21h — open-town-1900 s1: villa quarter split again.**  model: sonnet · parallel-ok: no · depends: Step 21g
Goal: `planned-townscape.test.ts` "open-town-1900: one villa quarter, parks >= 2 ha, a church" passes at 20 seeds (§6.9).
Read: §6.9 (Villa quarter), §6.4 (Pruning)
Files: packages/layers/src/planned/townscape.ts, packages/layers/src/planned/strategy.ts, DECISIONS.md
Do:
- Step 21c (8e8ca7f) fixed "s1: one connected villa district"; the 20-seed run at 238860b fails it again on s1. Step 21d (a55e2ad) changed re-grow/prune and served-street removal after townscape, so the villa group chosen by `linked()` may lose lots (or a linking block) afterwards. Confirm at `a55e2ad^` vs `a55e2ad` with `hash.ts`/a one-off script first.
- Fix the order or the selection so the group that ends up in the model is one contiguous villa quarter per §6.9 (villa lots chained by gaps ≤ one street width, as the test measures); keep Step 21d's lot band.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3000 node --test packages/layers/test/planned-townscape.test.ts` — the open-town-1900 test passes (the ring-city test there depends on Step 21e); `hash.ts` of every villa preset at s0 before/after (each change explained).
Out of scope: lot band tuning beyond keeping Step 21d's result.

**Step 21i — planned-ring test: a town wall may stay standing.**  model: sonnet · parallel-ok: no · depends: Step 21e
Goal: `planned-ring.test.ts` follows §6.3: a town wall that the ring covers < 80% (INV-P2's measure) stays standing with its gates; the test passes at 20 seeds.
Read: §6.3 (Walled town, Amendment 1 sentence), §7.4 (INV-P2 row)
Files: packages/layers/test/planned-ring.test.ts (and an exported cover helper from packages/layers/src/planned/ only if INV-P2's measure is not reachable from the test)
Do:
- The orchestrator's 20-seed run at f93efde fails "ring-city: ring, gate junctions, avenues" only on "s13: town wall demolished": since Step 21e, s13's town wall stays standing because the ring covers < 80% of it (the INV-C1 violation used to fail the seed first). The test asserts every town wall is demolished, which contradicts §6.3.
- Assert instead: each `role=town` wall is either demolished by `planned`, or standing with ring cover < 80% by INV-P2's measure and its gates standing; over the seeds at least one wall is demolished (exercised-kind rule). Count standing walls in the test's log line. Don't change generator code.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3000 node --test packages/layers/test/planned-ring.test.ts` passes, log shows s13's wall standing with its cover value.
Out of scope: whether s13's ring should cover more of the wall (CP-M3a3).

**Step 21j — haussmann-city: planned margin lots outside their (smaller) town block.**  model: opus · parallel-ok: yes (with M2 Step 23i) · depends: M2 Steps 23g, 23h · fix card 2026-12-01 (M2 Amendment 15)
Goal: haussmann-city has zero INV-L2 / INV-07 violations over 20 seeds.
Read: §0 C4 (FR-32, INV-L3 as M2 Amendment 15 restates them), §6.8, §7.4
Files: packages/layers/src/planned/ (percees.ts, strategy.ts or the margin re-lot code), DECISIONS.md
Do:
- The 20-seed run at da85f1a fails m3a-sweep-haussmann-city on INV-L2 "lot planned.0.X lies outside its block town.0.Y": s4 (l4f6 / b8r), s8 (l4bs / bm0, plus INV-07 "street graph component of 2 node(s) starting at planned.0.sn5i is disconnected"), s13 (l4do / blp), s16 (l4e4 / b1i), s17 (l4ga / b2n); the percées test fails on s4. Since M2 Amendment 15 a town block is the land within reach of its lots, no longer the whole street face, so a percée margin re-lot that assigns a planned lot to a town block can now reach past that block.
- Fix in the planned layer: a margin lot is clipped to its block, or assigned to (or creates) a block that holds it; do not change M2's block rule. Find the cause of the s8 INV-07 too (may be the same pass).
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s4 s8 s13 s16 s17 s0` 0 INV-L2/INV-07 violations (s16's INV-L3 is M2 Step 23i's) (s0 hash before/after, changes explained). 20-seed sweeps: orchestrator.
Out of scope: town-layer INV-L1/L2/L3 (M2 Steps 23g, 23h).

**Step 21k — ring-city s10: planned edge crosses a town edge without a junction.**  model: opus · parallel-ok: yes (with M2 Step 23k) · depends: M2 Step 23j · fix card 2026-12-01
Goal: ring-city has no planned edge crossing a lower edge without a junction, over 20 seeds.
Read: §6.3 (Connection), §6.8, §7.4
Files: packages/layers/src/planned/ (network.ts, crossings.ts, ring.ts or wherever the cause is), DECISIONS.md
Do:
- The full sweep at a404f3f fails planned-lots.test "ring-city s10: planned edge planned.0.seda crosses lower edge town.0.se12a without a junction at -930.7,223.7". (Earlier sweeps stopped at ring-city s0, so this may predate M2 Step 23j; town-layer edges moved in Steps 23g–23j.) Find which pass leaves the crossing and fix it in the planned layer: split both edges at a junction, or keep the planned edge clear. Do not change the town layer.
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s10 s0` 0 violations, and the junction check planned-lots.test uses passes on s10 (narrow the test to the seed if possible); 3-seed `m3a-sweep-ring-city-a` passes. 20-seed sweeps: orchestrator.
Out of scope: town-layer INV-L3 (M2 Step 23k); planned-area "E outside O".

**Step 21l — open-town-1900: radial and grid bearings too alike.**  model: opus · parallel-ok: no · depends: M2 Step 23p · fix card 2026-12-02
Goal: open-town-1900's radial planned network differs from its grid network by bearing histogram (L1 ≥ 0.3), as planned-network.test asserts.
Read: §6.4 (styles: grid, radial), §6.3, §7.3
Files: packages/layers/src/planned/ (field.ts, streets.ts, network.ts or wherever the cause is), packages/layers/test/planned-network.test.ts (only to name the seed in the message), DECISIONS.md
Do:
- The full sweep at 70f913e fails planned-network.test "open-town-1900: … radial vs grid bearing histograms differ (L1 0.274)" (needs ≥ 0.3; the test compares style overrides on SEEDS[0]). It passed at 04da1eb; town-layer streets moved in M2 Steps 23j–23o. Find why the radial style's streets align with the grid (field anchored to town edges, radials cut or pruned, grid-like infill dominating) and fix it in the planned layer. Do not lower the threshold or change the town layer.
Done-check: detlint rc 0; planned-network.test at BURGWRIGHT_SWEEP_SEEDS=3 passes with the L1 value in the progress entry; `node scripts/hash.ts open-town-1900 s0 s1 s2` 0 violations; 3-seed `m3a-sweep-open-town-1900-a` passes. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2 Step 23p); block fill (Step 24).

**Step 21m — Split percees.test into seed shards.**  model: sonnet · parallel-ok: no · depends: Step 21l · fix card 2026-12-02
Goal: percees.test at 20 seeds finishes inside its timeout, as two shards that run in parallel.
Read: §7.4, §7.3 (haussmann-city)
Files: packages/layers/test/percees.test.ts, packages/layers/test/percees-{a,b}.test.ts (new, if a split by file is used), packages/layers/test/m3a-sweep.ts (only to share the seed-shard helper), DECISIONS.md
Do:
- M2 Step 23q measured haussmann-city at 90–150 s per seed (bun); percees.test runs all 20 seeds inside one test() and hits the 50-min (3,000,000 ms) test timeout. Split it like `m3a-sweep-haussmann-city-{a,b}.test.ts`: shard a even seeds, shard b odd seeds, same assertions and same "exercised" counts (each shard asserts at least one percée and margin lots on its seeds). Remove the old single-file test if replaced.
- No generation code changes.
Done-check: detlint rc 0; both shards pass at BURGWRIGHT_SWEEP_SEEDS=3 (one blocking command each, or both in parallel, with timeout). 20-seed run: orchestrator.
Out of scope: speed of generation; haussmann-city results.

**Step 21n — haussmann-city s10, s16: no percée.**  model: opus · parallel-ok: no · depends: M2 Step 23t · fix card 2026-12-02
Goal: every haussmann-city seed cuts at least one percée through the old core, over 20 seeds.
Read: §6.8, §7.3 (haussmann-city), §7.4
Files: packages/layers/src/planned/ (percees.ts and wherever the cause is), packages/layers/src/planned/tuning.ts, DECISIONS.md
Do:
- The full sweep at 75b10a4 fails percees-a on haussmann-city s10 and s16: "no role=percee edge". At 70f913e s10 had 1 percée and 52 margin lots; the town layer changed since (M2 Steps 23p, 23r, and 23s/23t when they land). M2 Step 23q's agent also saw `hash.ts haussmann-city s10` return "refused" at 8ed3235+; check that first and report the refusal reason. Find why no percée route is accepted on these seeds (no candidate, every candidate rejected by a landmark or length rule, …) and fix it in the planned layer so percées are robust to town-layout changes. Do not change the town layer or relax INV-P1.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s10 s16 s4` 0 violations and not refused; percees-a and percees-b at BURGWRIGHT_SWEEP_SEEDS=3 pass, plus a narrowed run of s10 and s16 (one blocking command, timeout); per-seed percée counts in the progress entry. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2); ring-city crossings (Step 21o).

**Step 21o — ring-city s1: planned edge crosses a town edge without a junction.**  model: opus · parallel-ok: no · depends: Step 21n · fix card 2026-12-02
Goal: ring-city has no planned edge crossing a lower edge without a junction, over 20 seeds; planned-lots.test passes in full.
Read: §6.3 (Connection), §6.8, §7.4
Files: packages/layers/src/planned/ (network.ts, crossings.ts, ring.ts or wherever the cause is), DECISIONS.md
Do:
- The full sweep at 75b10a4 fails planned-lots.test "ring-city s1: planned edge planned.0.seo4 crosses lower edge town.0.se15d without a junction at -541.3,721.5". Step 21k fixed the same symptom on s10 (9966ddb: planarize repeats ≤ 4 passes); this one appeared after town edges moved in M2 Steps 23p/23r. Find which pass leaves it and fix it so it is robust, not seed-by-seed (if planarize simply needs more passes, find why it doesn't converge). Do not change the town layer.
- The second planned-lots failure ("≥ 1 demolished suburb lot over the seeds") counts only seeds of tests that completed; confirm it passes once ring-city runs through, and report if it does not.
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s1 s10 s0` 0 violations; planned-lots.test at BURGWRIGHT_SWEEP_SEEDS=3 passes and a narrowed run of ring-city s1 passes its junction check; 3-seed `m3a-sweep-ring-city-a` passes. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2); planned-area "E outside O".

**Step 21p — haussmann-city s7: planned lot in an avenue corridor (INV-P4).**  model: opus · parallel-ok: no · depends: M2 Step 23w · fix card 2026-12-02
Goal: haussmann-city has 0 violations over 20 seeds; no planned lot overlaps a planned street corridor.
Read: §6.5, §6.8, §7.4 (INV-P4)
Files: packages/layers/src/planned/ (lots.ts, percees.ts or wherever the cause is), packages/layers/src/planned/tuning.ts, DECISIONS.md
Do:
- The full sweep at ae9b871 fails m3a-sweep-haussmann-city-b and percees-b on haussmann-city s7: "INV-P4: lot planned.0.l4kb overlaps the corridor of avenue planned.0.se7c". New since 75b10a4; planned-layer changes since: Step 21n (percée wide-search fallback) and Step 21o (lanes treat kept lower streets as barriers, cut back by LANE_WALL_CLEAR_M); the town layer also changed (M2 Steps 23s–23v). Find which pass places or keeps the lot in the corridor (margin re-lotting after a percée, lane cut-back, corridor not subtracted) and fix it there. Do not relax INV-P4.
- Re-measure first at HEAD after M2 Step 23w lands.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts haussmann-city s7 s10 s16` 0 violations; percees-b at BURGWRIGHT_SWEEP_SEEDS=3 plus a narrowed run of s7 pass; 3-seed `m3a-sweep-haussmann-city-b` passes. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2 Step 23w).

**Step 22 — Prefilter sideStreet by bounding box.**  model: sonnet · parallel-ok: yes · depends: — [Amendment 3]
Goal: core `sideStreet()` skips far edges by bbox; identical output, faster derivation for every caller.
Read: §6.6 (last bullet)
Files: packages/core/src/derive/buildings.ts (or the file defining sideStreet), packages/core/test/ (one test)
Do: bbox prefilter (an index built once per model, or a cheap per-call box test); a test that the results equal the unfiltered scan on a generated model.
Done-check: `npm run detlint` rc 0; core tests pass; `hash.ts ring-city s2` and `open-town-1900 s0 s1` hashes unchanged (5026e94f81ae5b69, ca9bb53146442fa3, fe33c4e13b9e7d0a) or, if M2 Step 22+ already landed, unchanged from the HEAD you started at; report times before/after.
Out of scope: Step 19i's strategy.ts stub (keep it).

**Step 23 — Remove holesBySpike.**  model: sonnet · parallel-ok: no · depends: M2 Step 22 [Amendment 3]
Goal: the Step 19h2 hole-ordering workaround is gone now that `toPc` despikes every hole alike (C9).
Read: Section 0 C9
Files: packages/layers/src/planned/strategy.ts, DECISIONS.md
Do: remove `holesBySpike` and its call sites; DECISIONS entry superseding Step 19h2's.
Done-check: detlint rc 0; planned-city s7 (cached town, `scripts/x19h-cache.ts`) 0 violations; `BURGWRIGHT_SWEEP_SEEDS=3` sweeps of planned-city and haussmann-city 0 violations.
Out of scope: anything else in strategy.ts.

**Step 24 — European perimeter blocks, filled.**  model: opus · parallel-ok: no · depends: M2 Steps 23–23b, Steps 21, 23 [Amendment 3] · split 2026-12-03 into 24a–24d (one agent ran out of turns on the whole; its uncommitted WIP is spikes/M3a/step24-wip1.patch)
Goal: planned blocks are large near-square perimeter blocks whose lots reach the centre and whose courts are built per era; INV-L3 and INV-P6 hold; the size model matches.
Read: §6.4 (Separation, block shape invariant), §6.5, §6.6, §6.10 (dimensions), §7.4, §8.2, §6.2 step 2, §13
Files: packages/layers/src/planned/{streets,lots,size,tuning,strategy}.ts, packages/core/src/derive/ (perimeter case), packages/layers/src/invariants/ (INV-P6), packages/layers/test/*.ts, DECISIONS.md
Do:
- INV-L3 checks only M2-strategy blocks since M2 Step 23e2 (DECISIONS.md); extend its scope to the planned layer's blocks here.
- Measure first with `scripts/cover.ts` (M2 Step 23) and a block-shape probe: haussmann-city s2 planned had 13 lot-less blocks (38.5 ha), yard 32 ha, built cover 12%.
- New separations; lots to the medial line; centre yard; merge/drop lot-less blocks; perimeter derivation per §6.6; INV-P6.
- §8.2 households per lot; re-measure `PLANNED_NET_SHARE` so `E`'s area hits `A_t`; lot count ±10%.
- Sweep tests: block shape, built cover, density band.
Done-check: detlint rc 0; 3-seed sweeps of all six §7.3 presets 0 violations, the new assertions pass; `node scripts/gallery.ts --set m3a --presets ring-city,baroque-residenz --seeds 1 --no-index` + one `rsvg-convert -w 1200` look. Full 20-seed sweeps: orchestrator.
Out of scope: diagonals and patchwork (Step 25); old-town lots (M2).

**Step 24a — Planned-block metrics probe; INV-L3 on planned blocks and INV-P6 as checks.**  model: sonnet · parallel-ok: no · depends: Step 23 [Amendment 3] · split from Step 24, 2026-12-03
Goal: one probe reports, per preset and seed, the numbers Steps 24b–24d must move; INV-L3's planned-block scope and INV-P6 exist as checks the probe runs, not yet enforced by generation.
Read: §6.4 (Block shape invariant), §6.5, §7.4 (INV-P6), §8.2, §13
Files: packages/layers/test/planned-metrics.ts (new; helper used by the probe and later by the sweep tests), packages/layers/scripts/ (one probe script calling it), packages/layers/src/planned/invariants.ts, packages/layers/src/shared/invariants.ts
Do:
- INV-L3 checks only M2-strategy blocks since M2 Step 23e2 (DECISIONS.md); give it a planned-block scope and add INV-P6, both callable by the probe; do not register them in the generation invariant suite yet (Step 24b does, once they hold).
- Probe output per preset × seed: planned blocks (count, ha), lot-less blocks, yard ha, built cover (overall and median per block), §6.4 block-shape numbers (median short side, median aspect, share thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m), INV-L3 and INV-P6 failures, planned lot count vs §8.2 target, `E` area vs `A_t`, violations, seconds.
- A stopped attempt at Step 24 left spikes/M3a/step24-wip1.patch (includes a test/planned-metrics.ts and invariants.ts changes) and spikes/M3a/step24-diag/planned-metrics.ts.wip; reuse what fits. Its generation changes are not this card's.
Done-check: detlint rc 0; `npm run typecheck` rc 0; generation unchanged (`node scripts/hash.ts ring-city s0` and `haussmann-city s2` hashes identical to HEAD before the card); probe table for the six §7.3 presets at s0 in the progress entry (these are Step 24b's baseline).
Out of scope: any generation change.

**Step 24b — Separations, lots to the medial line, centre yards, lot-less blocks.**  model: opus · parallel-ok: no · depends: Step 24a [Amendment 3] · split from Step 24, 2026-12-03
Goal: planned blocks meet the §6.4 block shape invariant and the §6.5 lot rule; INV-L3 (planned blocks) and INV-P6 hold and are enforced by generation.
Read: §6.4 (Separation, Block shape invariant), §6.5, §6.10 (dimensions), §7.4 (INV-L1, L3, P4, P5, P6), §6.2 step 2
Files: packages/layers/src/planned/{network,streets,lots,tuning,strategy,invariants}.ts, packages/layers/test/*.ts (only where an existing assertion encodes the old block size), DECISIONS.md
Do:
- New separations per §6.4; lots from the frontage to the block's medial line, clamped per §6.5; corner lots; only the unreachable centre band becomes a `yard`; a second lot ring on an inserted lane when the yard is over 4 000 m²; a block that cannot hold one lot is merged across its shortest street or dropped with it.
- Register planned INV-L3 and INV-P6 in the generation invariant suite.
- Measure with Step 24a's probe before and after. The stopped attempt (spikes/M3a/step24-wip1.patch, mostly planned/lots.ts) reached ring-city s0 L3 9 → 20, P6 0 → 19 between two variants and left INV-L1 lot overlaps; read it for ideas, do not assume it is right.
- Lot-count and density assertions may move off their bands here; report the numbers (Step 24d recalibrates), but do not leave violations.
Done-check: detlint rc 0; `npm run typecheck` rc 0; probe on the six §7.3 presets × s0–s2: 0 violations, block-shape numbers within §6.4, 0 INV-L3/INV-P6; 3-seed sweeps of all six presets 0 violations (report any lot-count/density assertion failures with numbers). Full 20-seed sweeps: orchestrator.
Out of scope: building derivation (24c); households and `PLANNED_NET_SHARE` (24d); diagonals and patchwork (Step 25); old-town lots (M2).

**Step 24b2 — Step 24b sweep failures; residual pieces in the shape metric.**  model: opus · parallel-ok: no · depends: Step 24b [Amendment 4] · fix card 2026-12-03
Goal: the six §7.3 presets have 0 violations over s0–s2 under Bun and Node, and the §6.4 block shape invariant (amended population) holds at s0–s2.
Read: §6.4 (Block shape invariant), §6.5, §7.4 (INV-06, INV-L3, INV-P6)
Files: packages/layers/src/planned/{lots,strategy}.ts, packages/layers/test/planned-metrics.ts, packages/layers/scripts/planned-probe.ts, DECISIONS.md
Do:
- The orchestrator's 3-seed sweep at 62bbfcf fails: grid-port s1 "INV-06: lot planned.0.l2rv does not front its street edge planned.0.seex"; haussmann-city s1 "INV-06: lot planned.0.l5s4 does not front its street edge planned.0.seyr" (Step 24b's node probe of s1 had 0 violations, at a6aedb8); ring-city s1 "INV-P6: planned block planned.0.b63 has no lot with a building" (likely Step 24b's 20% yard cap in 370e00a). Find each cause (frontage after untangle/clipping or after edge splits; the yard-cap pass) and fix it there.
- Give the metrics helper the amended §6.4 population: exclude residual pieces (< half the boundary length on planned streamline streets) and report their count and area.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts` grid-port s1, haussmann-city s1, ring-city s1 0 violations; probe on the six presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, block shape within §6.4 (report residual count/area); Bun `BURGWRIGHT_SWEEP_SEEDS=3` on m3a-sweep-{grid-port,haussmann-city,ring-city}-b and planned-{bridges,lots,network,ring,townscape} pass (one blocking call per pair, timeout 1500 s; planned-area "E outside O" is known). Other 3-seed and 20-seed sweeps: orchestrator.
Out of scope: built cover and lot-count calibration (24d); building derivation (24c); old-town lots (M2).

**Step 24c — Perimeter derivation per §6.6.**  model: sonnet · parallel-ok: no · depends: Step 24b2 [Amendment 3] · split from Step 24, 2026-12-03
Goal: lots tagged `form=perimeter` get §6.6 buildings whose built cover lands in the §6.5 bands; other lots are byte-identical.
Read: §6.6 (`perimeter`), §6.5 (Fill invariants: built cover), §8.2 (storeys)
Files: packages/core/src/derive/ (perimeter case), packages/core/test/*.ts
Do:
- Implement the `perimeter` case per §6.6 (front range on the full lot width, its depth and storeys, courts per era). The stopped attempt changed core derive/buildings.ts and rules.ts (spikes/M3a/step24-wip1.patch); reuse what fits.
- Report built-cover medians per preset from Step 24a's probe.
Done-check: detlint rc 0; `npm run typecheck` rc 0; core tests pass; M2 presets unchanged: `node scripts/hash.ts` on town, city, ward-city s0 match docs/design/M2-hash-baseline.txt; probe on the six §7.3 presets s0 with built-cover medians in the progress entry.
Out of scope: lot geometry (24b); calibration (24d).

**Step 24d — Households per lot, `PLANNED_NET_SHARE`, sweep assertions.**  model: opus · parallel-ok: no · depends: Step 24c [Amendment 3] · split from Step 24, 2026-12-03
Goal: the §8.2 size model matches the new blocks (lot count ±10%, `E`'s area hits `A_t`) and the sweep tests assert block shape, built cover and density band.
Read: §8.2, §6.5 (Fill invariants), §6.4 (Block shape invariant), §13, §6.2 step 2
Files: packages/layers/src/planned/{size,tuning,lots}.ts, packages/layers/test/{m3a-sweep,m3a-sweep-worker,planned-lots,planned-area}.ts and Step 24a's helper, DECISIONS.md
Do:
- §8.2 households per lot; re-measure `PLANNED_NET_SHARE` so `E`'s area hits `A_t`; planned lot count within ±10% of target.
- Sweep tests: block shape (§6.4), built cover medians (§6.5), density band; each counts the blocks it checked and fails on 0.
Done-check: detlint rc 0; `npm run typecheck` rc 0; 3-seed sweeps of all six §7.3 presets 0 violations, the new assertions pass; `node scripts/gallery.ts --set m3a --presets ring-city,baroque-residenz --seeds 1 --no-index` + one `rsvg-convert -w 1200` look. Full 20-seed sweeps: orchestrator.
Out of scope: diagonals and patchwork (Step 25); old-town lots (M2).

**Step 25 — Patchwork parcels and diagonals.**  model: opus · parallel-ok: no · depends: Step 24d [Amendment 3]
Goal: non-capital post-1850 extensions are a patchwork of differently oriented small grids joined by seams; non-baroque styles get diagonals and star squares.
Read: §6.4 (Patchwork, Diagonals and star squares), §7.1, §7.3, §7.5, §8.1
Files: packages/layers/src/planned/{field,streets,strategy,tuning}.ts, packages/layers/src/planner/ (city.ts or wherever planCity lives), packages/layers/src/presets.ts, packages/layers/test/*.ts
Do: `patchwork` param + planner rule + preset values (equivalence test); parcels; per-parcel fields and tracing; seams; diagonals; orientation and block-shape assertions in the sweep tests.
Done-check: detlint rc 0; 3-seed sweeps of all six §7.3 presets 0 violations with the orientation assertion on ring-city, grid-port, open-town-1900; one rendered look at ring-city s0. Full 20-seed sweeps and the gallery: orchestrator (CP-M3a3).
Out of scope: block fill (Step 24).

**Step 25a — Step 25 sweep failures: ring-city s2 lot overlap; open-town-1900 radial vs grid bearings.**  model: opus · parallel-ok: no · depends: Step 25 · fix card 2026-12-03
Goal: ring-city s2 has 0 violations and open-town-1900's radial and grid parts have distinct bearing histograms again.
Read: §6.4 (Patchwork, Diagonals and star squares), §6.5, §7.4 (INV-L1)
Files: packages/layers/src/planned/{lots,network,parcels,strategy}.ts, packages/layers/test/planned-network.test.ts (only if the test misreads patchwork edges), DECISIONS.md
Do:
- The orchestrator's 3-seed sweep at 606d2f5 fails, besides assertions awaiting Alexey (cover bands, thin share, orientation rule, "E outside O"): ring-city s2 "INV-L1: lot planned.0.l2hg overlaps lot planned.0.l2hn" (0.65 m², block b7u; the lot folds back on itself after the last untangle pass in lots.ts; Step 25 tried one lots.ts fix that did not help) — it also fails planned-{lots,network,ring,townscape} through that seed; planned-network "open-town-1900: radial vs grid bearing histograms differ (L1 0.000)" — new since Step 25 (patchwork parcels, seams). Find each cause and fix it there.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts ring-city s2` 0 violations; Bun `BURGWRIGHT_SWEEP_SEEDS=3` planned-network and planned-lots pass except assertions awaiting Alexey (name each remaining failure). Long runs that your environment moves to the background: hand the exact command back instead of waiting. Other sweeps: orchestrator.
Out of scope: the cover bands, thin-share, orientation and "E outside O" rules (Alexey's decisions at CP-M3a3).

**Step 25b — Corridor separation; diagonals for grid and mixed styles only.**  model: opus · parallel-ok: no · depends: Step 25a [Amendment 5] · 2026-12-03
Goal: streamlines no longer run parallel to the ring, avenues, fan or kept lower streets within `CORRIDOR_SEP_M`, so the thin-block share falls to ≤ 10% per preset (pooled); radial styles get no diagonals.
Read: §6.4 (Streamlines, Block shape invariant, Patchwork, Diagonals and star squares), §6.5, §6.8
Files: packages/layers/src/planned/{streamlines,network,parcels,strategy,tuning}.ts, packages/layers/test/{planned-network,m3a-sweep}.ts (diagonal expectations only), DECISIONS.md
Do:
- Corridor separation in streamline tracing per §6.4 (`CORRIDOR_SEP_M` = the two half-widths + 40 m, at < 30° to the corridor; not within the first `CORRIDOR_SEP_M` from the seed; crossing streamlines unaffected), per parcel under patchwork too. Thin share before this card (probe, pooled s0–s2): ring-city 8–27%, grid-port 11–15%, planned-city up to 15%.
- Diagonals only for styles grid and mixed; tests expect 0 diagonals on radial presets.
- Check lots/target stays within ±10% and E/A_t as before; report any move in `PLANNED_NET_SHARE`'s fit (don't retune it unless lots/target leaves the band).
Done-check: detlint rc 0; `npm run typecheck` rc 0; probe (`node scripts/planned-probe.ts`) on the six §7.3 presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, lots/target within ±10%; thin share per preset pooled ≤ 10% where the pool has ≥ 10 blocks (report every preset's number, residual count/area, diagonals per preset). Long runs your environment moves to the background: hand the exact command back. 3- and 20-seed sweeps: orchestrator.
Out of scope: cover bands, villa lots, test-metric changes (Step 25c).

**Step 25b2 — Corridor exemption only for corridor-seeded streamlines.**  model: opus · parallel-ok: no · depends: Step 25b [Amendment 7] · fix card 2026-12-03
Goal: ring-city and planned-city thin share ≤ 10% pooled over s0–s2, with no other preset regressing.
Read: §6.4 (Streamlines, Block shape invariant), §6.5
Files: packages/layers/src/planned/{streamlines,network}.ts, DECISIONS.md
Do:
- Step 25b (a588f08) leaves ring-city 12.5% (5/40) and planned-city 19.4% (6/31) thin: `E` is about one block deep outside the ring, and short streamlines seeded inside the corridor strip run parallel to the ring under the travel exemption; joined to the ring they cut ~33 m blocks (planned-city s1 b1w, 33 × 44 m). Per §6.4 (Amendment 7), only streamlines seeded on a ring, avenue or fan node keep the first-`CORRIDOR_SEP_M` exemption.
Done-check: detlint rc 0; typecheck rc 0; probe on the six §7.3 presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, lots/target within ±10%, thin share pooled per preset ≤ 10% where the pool has ≥ 10 blocks (report all six, plus residual count/area). Sweeps: orchestrator (on CI).
Out of scope: cover bands, villa lots, test metrics (Step 25c); diagonals frequency.

**Step 25b3 — Step 25b2 leftovers: grid-port s1 INV-P6; kept paths as corridors.**  model: opus · parallel-ok: no · depends: Step 25b2 · fix card 2026-12-03
Goal: all six §7.3 presets have 0 violations over s0–s2 and thin share pooled ≤ 10% where judged.
Read: §6.4 (Streamlines, Block shape invariant), §6.5, §7.4 (INV-P6)
Files: packages/layers/src/planned/{network,strategy,streamlines}.ts, DECISIONS.md
Do:
- Step 25b2 (bb22de5) added `trimCorridorEnd` in network.ts (a connector that would run within 56 m of another streamline at < 30° is cut back to its last crossing and not laid). Since then grid-port s1 fails "INV-P6: planned block planned.0.b2p has no lot with a building". Find the cause and fix it there. Keep the trim from leaving a block with no built lot, or limit the trim to corridor ends if cut ends cause it.
- Kept lower edges of class `path` are corridors too (§6.4 "kept lower street edge"; strategy.ts leaves them out of `keptStreets`). Planned-city is 4/36 (11.1%) thin; two of its s1 thin blocks ran along kept paths (10 × 63 m, 38 × 80 m).
Done-check: detlint rc 0; typecheck rc 0; `node scripts/hash.ts grid-port s1` 0 violations; probe on the six presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, lots/target within ±10%, thin share pooled ≤ 10% where judged (report all six). Sweeps: orchestrator (on CI).
Out of scope: Step 25c's calibration items.

**Step 25c — Calibration: baroque band, villa lots in pairs, shape pool, E/O tolerance, orientation metric.**  model: sonnet · parallel-ok: no · depends: Step 25b3 [Amendment 5] · 2026-12-03
Goal: the CP-M3a3 calibration rules of §6.2, §6.4, §6.5 and §6.9 hold in code and sweep tests.
Read: §6.2 step 3, §6.4 (Patchwork, Block shape invariant), §6.5 (Fill invariants), §6.9 (Villa quarter), §7.4 (INV-P6)
Files: packages/layers/src/planned/{tuning,lots,townscape}.ts (villa merge: wherever the villa quarter is tagged), packages/layers/test/{planned-metrics,m3a-sweep,planned-area,planned-lots,planned-network}.ts, DECISIONS.md
Do:
- `PLANNED_COVER_BAND` gets a baroque band 40–60%; the sweep picks it by style.
- Villa lots merge in pairs per §6.9 (frontage order, ties by id; odd last lot single; share counted before merging). Before: villa cover 0.27–0.30 (ring-city, haussmann-city).
- Block shape: a preset pool of < 10 measured blocks is reported, not judged.
- planned-area "E outside O": tolerance 0.05 m × the length of `O`'s boundary within 0.2 m of `E`'s boundary (§6.2); before: 1.0–1.7 m² failing a fixed 1 m².
- Orientation: folded mod 90°, circular 10° bins, ≥ 2 peaks ≥ 15° apart each ≥ 10% (§6.4); replace `PATCHWORK_ORIENTATION`. Add a unit check that a single synthetic grid fails and two grids 30° apart pass.
- planned-lots.test: "open-town-1900: perimeter 600, yard 0 lots exercised" (CI 3-seed sweep at d8382a5). §6.5 makes a yard only where lots can't reach the centre; open-town-1900's shallow blocks legitimately have none. Assert yard lots exercised over the whole file (all presets pooled), not per preset.
- planned-network.test: "radial s0: 19 planned street edges (< 20)" (CI at 0ed063c; open-town-1900 radial, `E` a few blocks deep after Steps 25b–25b3). The 20-edge floor is an exercised check, not a § rule: require ≥ 10 edges per seed and ≥ 20 pooled over the seeds.
Done-check: detlint rc 0; `npm run typecheck` rc 0; probe on the six presets × s0–s2: 0 violations, cover medians within the §6.5 band per preset, villa blocks reported; Bun `BURGWRIGHT_SWEEP_SEEDS=3` planned-area and the m3a-sweep shards of baroque-residenz and ring-city pass (one blocking call per pair, timeout 1500 s; hand back any call moved to the background). Other sweeps: orchestrator.
Out of scope: network generation (Step 25b).

**Step 25d — 20-seed sweep failures at 3eccfe4: INV-L3, INV-07; villa share counted before merging.**  model: opus · parallel-ok: no · depends: Step 25c · fix card 2026-12-04
Goal: every §7.3 preset has 0 violations over s0–s19, and planned-townscape counts the villa share per §6.9.
Read: §6.4 (Graph), §6.5, §6.9 (Villa quarter), §7.4 (INV-07, INV-L3, INV-P6)
Files: packages/layers/src/planned/{lots,network,strategy,townscape}.ts, packages/layers/test/planned-townscape.test.ts, DECISIONS.md
Do:
- The orchestrator's 20-seed CI sweep at 3eccfe4 fails on: baroque-residenz s5 "INV-L3: block planned.0.bi … 275.8 of 7134 m² uncovered", s11 "planned.0.b9 304.5 of 6914 m²", s12 "planned.0.b2 314.2 of 4675 m²", s10 "INV-07: street graph component of 2 node(s) starting at planned.0.sn7 is disconnected"; grid-port s7 "INV-L3: planned.0.b2x 549.4 of 1720 m²"; haussmann-city s7 "INV-L3: planned.0.b3g 615.6 of 26684 m²" (also fails percees-b). Steps 25b–25c changed streamlines/network (corridor separation, trims), strategy (unbuilt-block drop, paths as corridors) and townscape (villa pairs, refused when the union leaves the block). Find each cause and fix it there; don't loosen INV-L3.
- planned-townscape.test "s0: villas 8/194 = 0.041" (< 5%): §6.9 counts the 5–10% share before the pair merge. Count it that way (e.g. a tag on merged villa lots recording how many lots they replaced) rather than lowering the bound.
Done-check: detlint rc 0; typecheck rc 0; `node scripts/hash.ts` on each failing preset/seed above 0 violations; probe on the six presets × s0–s2 unchanged in kind (0 violations; report thin share and cover). 20-seed sweeps: orchestrator (on CI).
Out of scope: the patchwork orientation invariant (8 seeds fail it with one folded peak; for Alexey at CP-M3a3).

**Step 25e — 20-seed sweep failures at d24c10e: INV-L3 (baroque s19, haussmann s11); open-town-1900 thin share.**  model: opus · parallel-ok: no · depends: Step 25d · fix card 2026-12-04
Goal: every §7.3 preset has 0 violations over s0–s19, and open-town-1900's pooled block shape holds §6.4.
Read: §6.4 (Graph, block shape), §6.5, §6.9, §7.4 (INV-L3)
Files: packages/layers/src/planned/{lots,network,streamlines,strategy,townscape}.ts, DECISIONS.md
Do:
- The orchestrator's 20-seed CI sweep at d24c10e fails on: baroque-residenz s19 "INV-L3: block planned.0.bg is not covered by its lots (29.7 of 1439 m² uncovered)" (also fails baroque.test); haussmann-city s11 "INV-L3: block planned.0.b7b … (893.9 of 24069 m² uncovered)" (also fails percees-b). Both seeds passed at 3eccfe4, so Step 25d (gap fill clipped into the block in lots.ts, villa merge refused unless it derives, unlinkable detached pieces removed) is the first suspect; check that before anything else. Find each cause and fix it there; don't loosen INV-L3, and keep 25d's fixed seeds (baroque-residenz s5 s10 s11 s12, grid-port s7, haussmann-city s7) at 0 violations.
- m3a-sweep open-town-1900 shard b (s10–s19): "open-town-1900: 23.5% of 17 blocks thinner than 40 m" (§6.4 ≤ 10%; shard a pooled 9 blocks, 0%). Find which blocks are thin (seed, block id, where: ring wedges, corridor strips, waterfront) and fix the cause in the network; don't change the bound or the pool rule.
Done-check: detlint rc 0; typecheck rc 0; `node scripts/hash.ts` 0 violations on baroque-residenz s19, haussmann-city s11 and each 25d seed above; open-town-1900 s10–s19 probe: thin share pooled ≤ 10%; probe on the six presets × s0–s2 unchanged in kind (0 violations; report thin share and cover). 20-seed sweeps: orchestrator (on CI).
Out of scope: the patchwork orientation invariant (still fails on the same 8 seeds: grid-port s6, open-town-1900 s3 s8 s16 s19, planned-city s13, ring-city s15 s17; for Alexey at CP-M3a3).

**Step 25f — Thin wedges beside diagonals (open-town-1900 s10–s19 thin share).**  model: opus · parallel-ok: no · depends: Step 25e · fix card 2026-12-04
Goal: diagonals no longer cut grid blocks into wedges thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m, so open-town-1900's pooled thin share holds §6.4 (≤ 10%) over s10–s19 as well as s0–s9.
Read: §6.4 (Block shape invariant, Graph, Diagonals and star squares), §6.5
Files: packages/layers/src/planned/{network,tuning}.ts, packages/layers/test/planned-network.test.ts (diagonal expectations only), DECISIONS.md
Do:
- Step 25e measured open-town-1900 s10–s19 at 2/11 thin (18.2%): both on s13, `planned.0.b22` (27 × 69 m, diagonal + planned streets) and `planned.0.b24` (21 × 56 m, approach + diagonal + planned streets), wedges a diagonal cuts off grid blocks. CI at d24c10e had 4/17. `scripts/_25e6.ts` (uncommitted, prints `thinBlocks` from planned-metrics per seed) shows them.
- Add a diagonal-candidate rule (orchestrator's choice, a §6.4 detail; log it in DECISIONS.md): a candidate is skipped (next candidate by length) when the blocks it would cut leave a piece thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m whose boundary is mostly streamline streets; if skipping leaves an `E` under its `DIAG_HA` count, that is fine. If skipping alone can't be evaluated before blocks exist, instead remove the shortest grid street edge between the wedge and its widest neighbour block (only edges with role none/streamline, never ring, avenue, approach, diagonal, link) so the wedge merges, and log which. Don't change the thin bound, the pool rule or the residual definition.
- Diagonals stay on grid/mixed presets that had them: report per preset the diagonal count over s0–s2 before and after; a preset dropping to 0 diagonals on every seed is a finding to report, not to accept silently.
Done-check: detlint rc 0; typecheck rc 0; open-town-1900 s10–s19 probe: thin share pooled ≤ 10% (list thin blocks); probe on the six presets × s0–s2: 0 violations, L3 0, P6 0, thin share and diagonal count per preset. 20-seed sweeps: orchestrator (on CI).
Out of scope: the patchwork orientation invariant (CP-M3a3); the lot gap fill (25e).

**Step 27a — Measure: burst share, settlement holes, E rims.**  model: sonnet · parallel-ok: no · depends: M2 Step 26g · Amendment 8
Goal: a table per M3a preset × s0–s5: burst share, `E` opening keep share, largest empty disk in the settlement outline (where), unbuilt-block drops.
Read: §6.2, §6.3, §7.4 (INV-P8), Section 0 C4 (Town outline, INV-T1)
Files: packages/layers/src/planned/outline.ts (new: settlement outline, reuses the M2 outline/hole code), packages/layers/src/invariants/ (INV-P8 check, not registered), scripts/planned-holes.ts
Do: implement the measures; table includes ring-city s17, planned-city s13, grid-port s6, open-town-1900 s3/s16; confirm RING_BURST_SHARE 0.85 and E_OPEN_KEEP 0.9 separate the cases Alexey named; report, don't tune silently.
Done-check: typecheck rc 0; detlint rc 0; table in the progress entry.
Out of scope: generation changes.

**Step 27b — Ring only if bursting; inside first.**  model: opus · parallel-ok: no · depends: Step 27a · Amendment 8
Goal: §6.3 and §6.2 step 3 as amended: no ring around a half-empty town; intra-mural land is planned before anything outside.
Read: §6.2, §6.3, §7.4 (INV-P2, INV-P3, INV-07), Section 0 C4
Files: packages/layers/src/planned/{area,ring,strategy,avenues}.ts, src/planned/tuning.ts, tests (§13 kind assertion per the contradiction check)
Do:
- burstShare (planned/outline.ts) per §6.3 Amendment 9 (streets and squares count as filled); report the share per preset × s0–s5 before using it [Amendment 9].
- burst share; not bursting → wall/gates demolished (reason `planned-extension`) only where `E` reaches them, gate streets continue into `E`, avenues from the old gate points
- unwalled Gürtel on the outline when bursting
- growth takes intra-mural cells and `orchard=1` lots (`planned-infill`) first
Done-check: typecheck rc 0; detlint rc 0; 27a table re-run: ring-city s17 inside-wall holes gone; 0 violations on the six presets × s0–s2; both ring and no-ring cases occur across ring-style presets (report counts).
Out of scope: `E` compactness (27c); deletion rules (27d).

**Step 27c — Compact E touching O.**  model: opus · parallel-ok: no · depends: Step 27b · Amendment 8
Goal: `E` has no gap to `O`, no thin rims, and no enclosed hole of any size.
Read: §6.2 step 3, §6.4 (block shape), C4 (OUTLINE_CLOSE_M)
Files: packages/layers/src/planned/{area,strategy}.ts, src/planned/tuning.ts
Do: gap closing to `O`; opening test with re-scoring toward depth (≤ 3 re-grows); all enclosed holes join `E`; report sector-depth ratio and opening keep share per seed.
Done-check: typecheck rc 0; detlint rc 0; open-town-1900 s3 s8 s16 s19 and planned-city s13: opening keep ≥ 0.9, largest settlement disk reported; six presets × s0–s2 0 violations; one rendered image of open-town-1900 s16.
Out of scope: ring (27b), deletion (27d).

**Step 27d — No deleting built land; served stubs and links.**  model: sonnet · parallel-ok: no · depends: Step 27c · Amendment 8
Goal: §6.5 and §14 item 7 as amended: no planned block is dropped inside the settlement outline; no planned stub or link leads into empty land.
Read: §6.5 (merge-or-drop, Served streets), §7.4 (INV-P5, INV-P6), §14
Files: packages/layers/src/planned/{strategy,lots,townscape,served}.ts, DECISIONS.md (mark the 25b3 entry superseded)
Do: unbuilt block after the refit → `open` `park=1` lot (find and fix the cause first where it's a lot-derivation bug; log counts); merge-or-drop only at `E`'s outer edge; served pruning per the amended text; links exempt only while both ends reach served parts.
Done-check: typecheck rc 0; detlint rc 0; grid-port s6, planned-city s13, ring-city s17 and the six presets × s0–s2: 0 violations, `unbuiltBlocksDropped` = 0, park-from-unbuilt count reported.
Out of scope: registering INV-P8 (27e).

**Step 27e — Register INV-P8; orientation report-only; sweeps.**  model: sonnet · parallel-ok: no · depends: Step 27d · Amendment 8
Goal: INV-P8 registered and holding; orientation reported, not asserted; §13 as amended.
Read: §6.4 (Patchwork), §7.4, §13
Files: packages/layers/src/planned/index registration, packages/layers/test/m3a-sweep.ts and planned tests
Do: register INV-P8; turn the orientation assert into a printed report; §13 kind assertion (ring when bursting, else wall demolished with `planned-extension`); hand the 20-seed CI sweep and gallery commands to the orchestrator.
Done-check: typecheck rc 0; detlint rc 0; m3a-sweep shards at 3 seeds 0 failures.
Out of scope: generation changes.

**Perf track (Alexey, 2026-12-04).** Investigation of generation time, from a planning brief (hypotheses, not findings). Rules for every perf card: measure before changing code; one fix per commit with its own before/after row; a fix must leave the canonical output hash of every benchmark preset/seed unchanged (`scripts/hash.ts`), otherwise it is a behaviour change and goes back to the orchestrator for an amendment; prefer removing work (algorithm, index, early exit) over doing the same work faster; no new dependency without a DECISIONS entry with measured numbers. Targets: §13 Performance as approved; the brief's "every preset < 10 s on the i3-4370 under Node" is reported against, not enforced.

**Step P1 — Benchmark harness and fast-preset baseline (perf gate G1, no generation changes).**  model: opus · parallel-ok: no · depends: Step 25d · 2026-12-04
Goal: one command times a fixed benchmark set per phase, with counters, memory and output hashes, under Node and Bun; the fast presets are measured and the slow runs are handed to the orchestrator as exact commands.
Read: §6.1–§6.10 (phase names only, to label spans), §9 (logging), §13 (Performance)
Files: bench/ (new: bench.ts, README.md), package.json (`bench` script), packages/layers/src/** only for span/counter hooks that never reach the model (like `setLayersClock` in robust.ts: duration and counters in logs/stats only), DECISIONS.md
Do:
- Benchmark set (record it in bench/README.md): hamlet s0 (small), town s0 s1 (medium), city s0 s1, ring-city s0 s1, grid-port s0, baroque-residenz s0, haussmann-city s0 s1 (slowest), planned-city s0. `bench/bench.ts --preset P --seed S [--json out]` runs one generate and prints: per phase (each layer, and inside the layers: water, town streets, blocks/lots, served pruning, bridges, planned area, network/streamlines, planarize, percées, lots, townscape, invariant checks, serialisation) ms and share of total; counters per phase (entities: segments, nodes, polygons, lots; inner iterations of suspected hot loops: segment-intersection tests, polygon boolean calls and their vertex counts, A*/Dijkstra pops, model clones/diffs, invariant-suite calls); peak heap (`process.memoryUsage`) and GC time (`PerformanceObserver` on `gc`); the canonical output hash (same as `scripts/hash.ts`). Hooks must not change any output hash: check `scripts/hash.ts` on town s0, city s0, ring-city s0 before and after.
- Run the fast entries (each under 150 s) under Node 22 (~/.cache/burgwright-node22/…/node) and Bun 1.4.4 (~/.cache/burgwright-bun/bun-v1.4.4/bun), and a `--cpu-prof` run of city s0 under Node; write JSON results to ~/.cache/burgwright-runs/bench-<HEAD>/.
- Hand back, as one shell script `bench/run-slow.sh`, the slow runs you can't fit (haussmann-city, ring-city, grid-port, planned-city under Node and Bun; `node --cpu-prof --cpu-prof-dir=… ` for haussmann-city s0), writing into the same directory. The orchestrator runs it on a quiet machine.
Done-check: detlint rc 0; typecheck rc 0; hash.ts unchanged on town s0, city s0, ring-city s0; bench JSON for hamlet, town, city, baroque-residenz under both runtimes; run-slow.sh present. No PERF-REPORT yet (Step P2).
Out of scope: any optimisation.

**Step P2 — Profile analysis and hypothesis verdicts (PERF-REPORT, before half).**  model: opus · parallel-ok: no · depends: Step P1 and the orchestrator's run-slow.sh results · 2026-12-04
Goal: `PERF-REPORT.md` states, with evidence, where the time goes and which hypotheses hold.
Read: §13 (Performance), the Perf track paragraph above
Files: PERF-REPORT.md (new), bench/ (analysis script only)
Do:
- From ~/.cache/burgwright-runs/bench-<sha>/ (JSON + .cpuprofile): machine (i3-4370, 2C/4T) and runtime versions; the before table (per preset × phase, Node and Bun); top 15 functions by self time and by total time of haussmann-city s0 and city s0 (summarise the .cpuprofile with a script, never read it whole); Node vs Bun hash equality per preset/seed.
- Verdict per hypothesis, confirmed / ruled out / partial, each with its profile and counter evidence: H1 all-pairs segment intersection (time vs segment count across small/medium/large); H2 generation through the operation pipeline (clone/diff calls ≈ operation count); H3 invariant checks run too often (suite calls ≫ layer count); H4 proximity queries without a spatial index (inner iterations ≈ n²); H5 A*/Dijkstra without a binary heap; H6 allocation churn (GC share, small-object allocation); H7 polygon booleans on whole-city polygons (call sites, vertex counts); H8 quadratic data-structure use (`includes`/`indexOf`/`find` membership, spread copies in loops). For each phase, fit time against its dominant entity count (show the exponent).
- Rank the confirmed ones by expected saving and write one proposed fix card per confirmed hypothesis (Goal, Files, Do, Done-check including hash identity and a before/after bench row) in the report, for the orchestrator to put into this §10. If H1–H8 don't explain most of the time, list the real top functions and stop.
Done-check: PERF-REPORT.md with every section above; numbers traceable to the JSON files.
Out of scope: code changes outside bench/.

**Step P3 — O without per-lot clipper unions (H7).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
**Dropped 2026-12-04 (dd532f2):** hash-identical but no gain: only ~25% of old-area lots are convex (ring-city s0 1511/5951), so `dilateEach` stays ~9.8 s. The alternative (one union of all capsules per piece) may change the hash → amendment, for Alexey.
Goal: `oldBuiltArea` dilates lots without one polygon-clipping union per lot.
Files: packages/layers/src/planned/area.ts (dilateEach), its test.
Do: for a convex lot ring (most town lots), the union of the lot and its edge capsules equals the
convex hull of the capsule vertices: build it with `convexHull` (no clipper call); non-convex lots
and lots with holes keep `union`. Keep `treeUnion` and the erosion as they are. If the hull's
vertex set differs from the clipper's output and the hash changes, try ordering/rounding the hull
like the clipper output; if it still changes, stop and report (needs an amendment).
Done-check: hash unchanged on all 12 benchmark runs; bench row `layer:planned setup/old area`
before/after for ring-city s0, planned-city s0, haussmann-city s0 s1, baroque-residenz s0.
Saving: `dilateEach` 10.5 of 16.3 s on haussmann s0; setup/old area sums 96.5 s over the 7 planned
runs → expect 40–60 s over the set (≈ 10 s on haussmann s0, 8–15 s on ring/planned-city).

**Step P4 — local `intersectionArea` (H7).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
**Attempt 1 (87fae14), reverted:** hash-identical; city s0 −1.6%, ring-city s0 −1.2% (lot demolition 2.68 → 0.97 s) under Bun, below the orchestrator's 3% gate, which was judged on the wrong presets. Re-issue after P5 with the gate on haussmann-city s0 (Bun), where the 24.6 s was profiled; keep it if hash-identical and ≥ 3% there.
Goal: `intersectionArea(small, big)` stops feeding whole-city polygons to the clipper.
Files: packages/layers/src/geom2/boolean.ts, its test; call sites unchanged.
Do: (1) exact early exit: bboxes disjoint → 0 without a clipper call; (2) when the other operand has
more than ~200 vertices, clip it first to the small operand's bbox grown by 1 m with a rectangle
clip (Sutherland–Hodgman per ring; same set inside the box), then call the clipper on that window.
Count calls skipped / windowed with the probe.
Done-check: unit test equal areas (±1e-6 m²) against the old path on random lot/E pairs; hash
unchanged on all 12 runs; bench rows lot demolition, town assembled, planned blocks/lots
before/after on haussmann-city s0, ring-city s0, city s0.
Saving: `intersectionArea` 24.6 s on haussmann s0 (lot demolition 9.3 s, assemble fitsIn 4.9 s,
planned outside 3.0 s, infill 2.6 s) → expect 10–15 s there, 3–6 s on ring/grid/planned-city.

**Step P5 — percées: lot count without scanning every lot (H4).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
**Attempt 1 (b8b232a), reverted:** hash-identical; percées 9.14 → 7.38 s under Bun, generate within noise. Measured on the wrong runtime: percées is 26.9 s under Node, 9.1 s under Bun. Re-issued as Step P45.
Goal: `evaluate` counts lots within `HALF − 1` of a candidate line without exact distances to far lots.
Files: packages/layers/src/planned/percees.ts, its test.
Do: add `withinPolylineRing(pl, ring, d)` (true as soon as one segment pair is closer than d; a lot
whose bbox is ≥ d from every segment of C — exact segment-to-box distance — is skipped without
touching its ring); use it in `evaluate`; keep `distPolylineRing` for other callers. Same boolean
per lot, so the same count.
Done-check: hash unchanged on haussmann-city s0 s1 (the only percée preset) and on a 3-seed
haussmann probe; bench row `layer:planned percees` before/after on haussmann-city s0 s1.
Saving: 15.3 of 26.9 s percées on haussmann s0 (20.3 s on s1) → expect 10–14 s per haussmann seed.

**Step P45 — Re-apply P4 and P5, measured under Node.**  model: sonnet · parallel-ok: no · depends: Step P5 · orchestrator re-issue 2026-12-04
Goal: the hash-identical P5 (percées lot count) and P4 (local `intersectionArea`) changes land, each as its own commit, with Node before/after rows.
Read: Steps P4 and P5 above (Do and attempt notes), the Perf track paragraph
Files: packages/layers/src/planned/percees.ts, packages/layers/src/geom2/boolean.ts, their tests
Do:
- Runtime: §13 targets are Node, and Node and Bun profiles differ a lot (haussmann-city s0 percées 26.9 s Node vs 9.1 s Bun). Measure before/after under Node 22 only; "before" rows are bench-3f2a18d/*-node.json and bench-e7f68aa/*-node.json.
- Gate per change (replaces the earlier 3%-of-generate gate, which run-to-run noise of ~4% swamps): hash identical on every run you make, and the phase rows it targets drop ≥ 10% under Node. Keep both if both pass.
- P5 first: the attempt-1 prototype is spikes/M3a/perf/percees-p5.ts (the whole percees.ts with the change; diff it against the source, re-check it). Then P4 per its Do (bbox early exit + rectangle window when the other operand > 200 vertices).
- Measure P5 on haussmann-city s0 (Node ~160 s: run it in the foreground with `timeout 300`); P4 on city s0 and ring-city s0 (Node) and haussmann-city s0 once both are in.
Done-check: detlint rc 0; typecheck rc 0; P4's area-equality unit test; hash identical on city s0, ring-city s0, haussmann-city s0 under Node; a before/after table per phase row (percées; lot demolition, town assembled, planned blocks/lots) and generate total. haussmann-city s1, grid-port, planned-city: hand back the commands. 20-seed sweeps: orchestrator (CI).
Out of scope: P6, P7.

**Step P6 — indexed `polygonsOverlap` against large polygons (H4).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
Goal: an overlap test of a small polygon against a large one (river, coast, E) visits only the
large polygon's edges near the small one.
Files: packages/core/src/geom/predicates.ts (core, M1-owned; implementation only, the predicate's contract and results stay the same: allowed under the Perf track, orchestrator 2026-12-04), its test.
Do: for an operand with more than ~256 vertices, build once per polygon object (WeakMap) a bucket
grid of its edges; `segInterior` and `pointStrictlyInPolygon` against it use only the edges in the
query segment's / ray's buckets, same exact predicates. Then measure INV-03's `ringsTouch` and index
it the same way if it is still > 1 s.
Done-check: property test: indexed and brute-force results equal on random polygons incl. the
river of haussmann-city s0; hash and violation counts unchanged on all 12 runs; bench rows INV-05,
INV-03 and `polygonsOverlap`'s callers (town lots, served) before/after on haussmann-city s0,
ring-city s0.
Saving: INV-05 4.4 s + INV-03 2.9 s on haussmann s0, 3.3 s on ring-city s0; layer callers part of
7.7 s → expect 6–9 s on haussmann s0, ~20 s over the set.

**Step P7 — plain lower-layer geometry in hot loops (H6).**  model: sonnet · parallel-ok: no · depends: Step P5 · from PERF-REPORT §7, 2026-12-04
Goal: hot geometry loops do not read coordinates through the read-only Proxy.
Files: packages/layers/src/planned/strategy.ts (where lower lots/edges are indexed for an attempt),
percees.ts / lots.ts call sites; core view.ts allowed if needed (implementation only, same contract).
Do: when an attempt builds its lot/edge indexes from `below`, store plain copies of the rings
(the same clone the strategy already makes for O, once per attempt) instead of view objects.
Done-check: hash unchanged on all 12 runs; `view.ts get` self time in a haussmann s0 profile
before/after; bench row planned total before/after.
Saving: up to 6.2 s on haussmann s0 (re-measure after P5, which removes most of those reads).

**Step P8 — Measure the re-attempts (E1, measurement only).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §6 E1, 2026-12-04
Goal: for every benchmark run, know how many planned `attempt()` and town `withAttempts` runs happen, what each costs, and why each earlier attempt was rejected.
Files: packages/layers/src/planned/strategy.ts and the town attempt loop (probe marks and a logged rejection reason only; never in the model), bench/bench.ts, bench/README.md
Do: per attempt, a bench span (`attempt 1`, `attempt 2`) and the rejection reason (lot target miss with numbers, refusal id, invariant) in bench JSON; run the fast set and the slow set (hand the slow commands back); a short table in PERF-REPORT.md §6 E1: preset/seed, attempts, seconds per attempt, reason.
Done-check: hash unchanged on all 12 runs; the E1 table filled for the fast set, slow-set commands handed back. Any change of retry behaviour is out of scope (amendment, Alexey).

**CP-M3a3 — Third gallery review.** After M2 Steps 21–23 and Steps 21–25: the orchestrator runs the
full sweeps (M2 and M3a), records the M2 baseline, re-renders both galleries, and puts them, the
cover numbers and the §13 numbers to Alexey.

---

## Section 11 — Extensibility Notes

- Later: roadmap step 10 + W1 — rail and stations (M3b); step 11 — industry and docks (M3b), which
  takes the industry share (§7.2 step 5) and builds canals.
- `planCity` is the entry M4's FMG import will call once CityParams carries a year; until then
  `planSettlement` stays the CityParams path.
- More styles (Cerdà chamfered blocks, garden-city suburbs after 1900) are new `style` values with
  their own basis-field mix; the field module takes any weighted basis list.
- Capital density above 300 000 (stub `capital-density`): likely block-level detail (no lots) in
  far suburbs; needs an amendment.
- Bastion fortifications around baroque new towns: not modelled (§4).
- Other cultures add a `plannedProfile`; the module dispatches on culture id.

---

## Section 12 — Stack

Tier: low-bloat — same stack as M1/M2, no overrides (Alexey, 2026-11-24). TypeScript (strict,
erasable, ESM) in `packages/layers` and `packages/core/src/derive`, Node ≥ 22.18, `node:test`. The
only polygon library remains polygon-clipping, vendored (upstream 82b0ac2 + hang fixes, with a
step budget, C9) [M2 Amendment 14], through
`geom2/boolean.ts`.

---

## Section 13 — Success Criteria

**Concrete**
- `npm run check` passes on Node 22.23.5 and 26.
- Every §7.3 preset × seeds s0…s19: zero violations, with per-preset kind assertions (ring,
  avenues, perimeter lots, bridges or a logged reason, landmarks).
- Same input → identical output hash on Node 22 and 26 (one seed per preset).
- M2 presets' output hashes are unchanged by M3a code (5 seeds each), against the M2 baseline
  recorded by M2 amendment 12's last card. [Amendment 3]
- `planCity` refuses every out-of-range field and P > 300 000, naming the stub.
- Planned residential lots within ±10% of target for every sweep run; gross density of `E` within
  §8.2's band for the preset's year (median over the sweep); block shape, INV-P8 (no holes),
  built cover and INV-P6/P7 hold. [Amendments 3, 8] Patchwork orientation is reported per seed
  (Amendment 8). Ring-style presets: a ring when the old town is bursting, else none and the wall
  demolished with reason `planned-extension`; both cases are counted over the sweep and each must
  occur ≥ 1 time across the ring-style presets, or the sweep reports which never occurred.
  [Amendment 8]

**Performance** (median of 3, dev machine i3-4370, Node 26) [OVERRIDE IF NEEDED]
- `planCity` P 300 000, year 1900, capital: generate ≤ 120 s, peak RSS < 2.5 GB.
- `ring-city` (P 100 000): ≤ 60 s.
- Ctrl+C during the 300k generate exits within 1 s.
- One 20-seed sweep of all §7.3 presets at concurrency 3 finishes in ≤ 2 h (CP-M3a: the sweeps took
  most of 48 h) [OVERRIDE IF NEEDED]. [Amendment 1]

**Behavioural**
- Alexey accepts the CP-M3a gallery as recognisably 19th-century cities: a ring on the old wall,
  avenues continuing the gate roads, grids following the river, radial Paris-like and baroque
  Residenz variants.
- No test passes vacuously: each asserts the entity kinds it exercised.

---

## Section 14 — Fallback Policy

When this document does not address a situation, the building agent must:
1. Choose the most conservative behaviour consistent with the stated goals.
2. Add a `// ASSUMPTION:` comment explaining the decision.
3. Log it in `DECISIONS.md`: `` `[DATE] [M3a] DECISION: … ALTERNATIVE: … REASON: …` ``
4. Not halt for reversible decisions (tuning constants, algorithm details within a §6 step, module
   layout).
5. Halt and report to the orchestrator if an M1 or M2 contract (Section 0) would have to change, a
   §7 signature here would have to change, a new runtime dependency is needed, or a requested
   feature cannot be guaranteed by the §6 approach.
6. For robustness decisions apply the more defensive choice and flag it [OVERRIDE IF NEEDED].
7. [Amendment 8] Never make an invariant pass by deleting built land inside the settlement outline
   (blocks, lots, or the streets that serve them): fix the cause, re-lot, merge into a neighbour, or
   make it a garden or park lot. Removal is allowed only at `E`'s outer edge (pruning to the target),
   for unplottable slivers (C4 FR-32), for unserved street parts (§6.5 Served streets) and for graph
   pieces before lots exist (§6.4 Graph). If none of these fits, stop and report.

---

## Section 15 — Web Access Policy

**Search when:** checking a historical value marked [VERIFY] (tenement storeys, block sizes, wall
demolition dates, iron bridge spans; cite it in the `tuning.ts` comment), or the published
description of Chen et al. 2008 tensor-field street modelling.

**Do not search when:** implementing behaviour this document specifies; looking for code to copy
(algorithms only; never paste or translate MapGenerator code); choosing architecture.

**Decision test:** "Is there something specific I need that isn't in this document and that my
training probably doesn't have accurately?" If yes, search once. If no, don't.
