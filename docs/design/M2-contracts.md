# Burgwright M2 — Contracts and success criteria

Part of the M2 design doc. File map: `M2-water-organic-village.md`. Section numbers are the doc's own.

## Consumed contracts (restated from M1 — the M2 agent does not read the M1 doc)

Restated verbatim from `M1-headless-core.md` with amendments 1–4 folded, as of 2026-11-18. If any of
this turns out wrong or incomplete, report it; do not go and read the M1 doc.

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

#### C.8.1 Frame and geometry
- The frame is a rectangle `{ minX, minY, maxX, maxY }` in metres. x points east and y points north,
  so the frame's own y axis runs up; renderers flip it. The default frame for presets is centred on
  the origin. Each side must be > 0 and ≤ 24 000.
- `Vec = [number, number]`, quantized to 0.1 m (10 cm grid; see DECISIONS.md). `Ring = Vec[]` is implicitly closed, with no
  repeated last point. `Polygon = { outer: Ring; holes?: Ring[] }`. `Polyline = Vec[]`.
- `Rect = { minX, minY, maxX, maxY }`.

#### C.8.2 Top level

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

#### C.8.3 Layers and ids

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

#### C.8.4 Entities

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



---

### 6.7 CityParams v1 → SettlementRequest
| CityParams | SettlementRequest |
|---|---|
| `seed`, `name` | `seed`, `name` |
| `population` | `population` (the planner chooses village/organic) |
| `size` | ignored, logged at DEBUG |
| `coast` + `sea` | `water.coast = { dir: sea, shape: by the stream }`; no coast if `coast` is false |
| `river` | `water.rivers = [one river]`. Entry is perpendicular to the coast if there is one, otherwise by the stream. Exit is the coast if there is one, otherwise the opposite edge. |
| `farms` | `farms: true` (FR-61, recorded only) |
| `citadel` / `urbanCastle` | `citadel: true` / `citadelInside: true` |
| `hub` | `approaches: 4` |
| `plaza` / `temple` | `plaza` / `temple` |
| `walls` | `walls: "wall"`, else `"none"` (never `auto` from FMG) |
| `shantytown` | `shanty: true` |
| `port` | `port: true`. With `coast` and population ≥ `HARBOUR_BASIN_POPULATION` (5 000 [VERIFY]), also `water.harbour = { on: "coast" }`. |
| (none) | `culture`, `capital`, `mint`: not in CityParams v1; default culture, `capital` and `mint` false. Listed for CityParams v2 (with road bearings and river flow). [Amendment 4] |

`castleSite` is not mapped from CityParams; it stays `auto`. [Amendment 19]

---

## Section 7 — Interface Contracts

### 7.1 Planner
```ts
interface SettlementRequest {
  seed: string; name?: string; population: number;            // 1..ORGANIC_MAX_POPULATION
  strategy?: "auto" | "streets" | "village";                    // default auto [Amendment 19: wards removed]
  villageForm?: "auto" | "hamlet" | "street" | "cluster" | "green" | "scattered";
  water?: WaterSpec;
  walls?: "none" | "wall" | "auto"; citadel?: boolean; citadelInside?: boolean;
  castleSite?: "auto" | "edge" | "central";                   // default auto [Amendment 19]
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
- Refusals: population out of range, `strategy: "wards"` (`invalid-params`, removed by Amendment 19), a port without water, an unknown
  culture.
- `culture`, `capital` and `mint` go to the town (or village) layer params; the planner resolves
  `mint = mint ?? capital`. [Amendment 4]
- `CityParamsV1` is the decoded field set of `docs/external/fmg-city-params-v1.md` §2, as a plain
  object.

### 7.2 WaterSpec (`base.water` params)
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

### 7.3 Presets (strategy ids in parentheses)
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

### 7.4 M2 invariants (registered by `registerLayers`)
| id | rule |
|---|---|
| INV-W1 | Sampled every `cellM` along a river centreline, terrain height is non-increasing downstream (tolerance 0.1 m). |
| INV-W2 | Each end of a river centreline lies on the frame edge, on the boundary of a sea or lake body, or inside the area of the body named in its `joins` tag. |
| INV-W3 | Water bodies overlap only where a `joins` tag links them. |
| INV-L1 | Non-demolished lots do not overlap; pairwise intersection area ≤ 0.5 m². |
| INV-L2 | Each lot lies inside its block (area outside ≤ 0.5 m²), and blocks do not overlap. |
| INV-L3 | Each non-demolished block is covered by its lots: block area minus the union of its lots that are non-demolished or were demolished by another layer ≤ max(5 m², 1% of the block area); a non-demolished block with no such lot is a violation. [Amendment 12] "Block" is the block as FR-32 defines it (its lots' reach, unplottable slivers cut out). [Amendment 15] |
| INV-C1 | A gate lies within 0.5 m of its wall's path and of its street edge. Every non-demolished street edge that crosses a wall path crosses it within 2 m of a gate on that wall. |
| INV-T1 | No holes [Amendment 19]: inside the town outline (§8.1) there is no empty disk of radius > `HOLE_MAX_R_M` (25 m [VERIFY]). These cover a point: a non-demolished lot of any use (gardens and yards included), a street carriageway, the plaza. Water bodies with their 3 m bank clearance and land steeper than 12% also cover it. So do landmark footprints and wall or citadel-wall corridors (wall width + 2 m). Every other point is empty. The check measures, on a grid of step ≤ 5 m, the distance to the nearest covered point; the violation names the disk centre and radius. Town layers only; villages are exempt. |
| INV-T2 | Castle reached by the town [Amendment 19; Amendment 28]: take the perimeter of a `castle` footprint together with its `esplanade=1` lots. Leave out the parts on water or on the town wall. Along at least half of the rest, a core lot or a street carriageway lies within 20 m. The 20 m is a design guard against unexplained voids (no source). The esplanade is a labelled open space and counts as part of the castle. |
| INV-T3 | Districted land [Amendment 22]: every non-demolished lot inside the town outline (§8.1) belongs to a district. Town layers only. |

All of them support scoped mode, following the M1 §7.5 contract.

### 7.5 Strategy params
Each strategy's ParamSpec is JSON-typed for structured values (WaterSpec), and its validator lives
in the layers package. Unknown keys are refused. The full key list per strategy is the union of the
`SettlementRequest` fields that the planner routes to that layer. `planSettlement` is the
documented way to build them, and the CLI `presets` command lists them.

---

## Section 8 — Data Model

M2 adds **no** schema fields. It uses M1's v1 model as amended. The M2 conventions on top of it:

### 8.1 Conventions
- Layer ids in presets: `base`, `village` or `town`.
- Tags in use:
  - water: `joins=<id>`;
  - walls: `role=town|citadel`;
  - lots: `informal=1`, `wealth=<0.00–1.00>` [Amendment 4]; [Amendment 23] `household=cottage|row-house|shop-house|hall-house|workshop|smithy|merchant|inn|warehouse`,
    `rank=1|2|3|4` (street rank of its frontage), `corner=<edge id>` (second frontage),
    `back=<quay edge id>` (through plot), `shop=1` (ground-floor commercial), `backcourt=1` (back court, §6.5.5) [Amendment 25];
  - buildings: `use` per §6.6 (`house`, `wing`, `outbuilding`, `warehouse`, `inn-wing`, `barn`),
    tag `pend=1` [Amendment 23]; `backcourt=1` on a back-court range [Amendment 25];
  - landmarks: `rank=cathedral|parish` (major/minor worship in the profile), `goods=fish|cattle|hay|corn` [Amendment 4];
  - any entity: `attractor=<type>` (a §6.5.8 registry type; landmarks, gates, street nodes, quay
    edges, park lots) [Amendment 24];
  - lots: `trade=tannery|dyehouse|slaughterhouse` (noxious-trade workshop) [Amendment 24];
  - layer params echo: `farms=requested`.
- Landmark `type` values: `market`, `church`, `cathedral`, `castle`, `tower`, `well`, `cross`;
  [Amendment 4] `townhall`, `guildhall`, `bishops-palace`, `hospital`, `customhouse`, `almshouse`,
  `mint`; [Amendment 24] `exchange`, `tannery`, `dyehouse`, `slaughterhouse`; plus whatever a
  culture profile names.
  District `use` values as in FR-38. Lot `use` values: `residential`, `commercial`,
  `agricultural`, `religious`, `civic`, `open`, `yard`. In organic towns `commercial` is not used.
  Commercial use is the `shop=1` tag on a residential plot [Amendment 23].
- **Town outline** [Amendment 19]: for a walled town, the area inside the town wall. The outline
  closes along the bank where the wall is open at water. For an unwalled town, it is the footprint
  polygon of §6.5.1 step 3 [Amendment 20]. Suburb, shanty and farm lots are outside it. Both are minus water.

### 8.2 Size model (`layers/src/size/`)
Every constant lives in `tuning.ts` with its invariant and is marked [VERIFY].
| Quantity | Rule | Invariant |
|---|---|---|
| households | P / `HOUSEHOLD_SIZE` (village 5.0, town 4.5) | a pre-industrial household is 4–6 people |
| residential lots (towns) | households / `HOUSEHOLDS_PER_LOT` (core 1.8, suburb 1.2) | a lot holds 1–2 households; denser in the core |
| farm lots (villages) | households × 0.85, the rest are cottages | most village households farm |
| non-residential share | 12% of lots in villages; in towns 4% [VERIFY] (civic, religious, open; shops are `shop=1` on residential plots) [Amendment 23] | civic and religious lots exist but are a minority |
| built-area estimate | lots × mean lot area / 0.65 (streets and open space); mean lot area from `LOT_DIMS` (core: mean series plot width ≈ 6.5 m × core depth 20–30 m) [Amendments 6, 23, 25] | gross density of a walled town about 150–300 people/ha; villages 10–40 people/ha |
| `WALLS_AUTO_POPULATION` | 2 000 | most towns past market-town size were walled |
| `CATHEDRAL_POPULATION` / `PARISH_POPULATION` | 20 000 / 3 000 | about one parish per few thousand people |
| `SHANTY_SHARE` | 6% of P | informal fringe is a small minority |
| `MARKET_EXTRA_POPULATION` | 2 000 | one secondary market per 2 000 inhabitants above 3 000, at most 5 (FR-35) [Amendment 27; was 12 000]; RF R15: trade towns of 6–10k had 3–4 markets |
| `BRIDGE_LOT_REACH` | 120 m [VERIFY] | the bridgehead stub plus one lot depth [Amendments 7, 8] |
| `BRIDGE_PARAMS` | §6.4 | water classes, popMin, budget, spacing, fallbacks; all [VERIFY] [Amendment 8] |
| `WEALTH_MERCHANT` | 0.7 | roughly the top 15–25% of core lots are merchants' [Amendment 4]; lots without a `household` tag only. Household slots use the relative gate `W_merchant` (§6.5.5) [Amendment 25] |
| `ORGANIC_MAX_POPULATION` | 80 000 | measured against §13 [Amendment 3]: P 80 000 = 33–42 s, ≤ 1.1 GB; P 95 000 = 92–122 s; P 150 000 = 261 s, 1.9 GB |

---

## Section 13 — Success Criteria

**Concrete**
- `npm ci && npm run check` passes on Node 22.23.5 and 26 (all M1 tests plus the M2 tests).
- Seed sweep: every preset × seeds `s0…s19` generates with zero violations, and every per-preset
  kind assertion (Steps 9–10, 12) holds.
- For the same input, the output hash is identical on Node 22 and 26 (asserted for one seed of every
  preset).
- Lot-count accuracy: within ±10% of the size-model target for every sweep run.
- Built cover [Amendments 12, 21, 23]: §6.6's ranges hold: core 35–50%, suburb 20–35%. The test uses 5 seeds of `town`,
  `walled-town` and `city`. [Amendment 37] Cover is era-dependent (§6.5.9 Era phases). The 35–50% / 20–35% ranges apply to the old plot pass only. The burgage module has no hard cover assert until CP-G-M2-era fixes the phase constants by eye.
  INV-L3 holds in every sweep run. The test asserts it measured ≥ 1 core district.
- Holes [Amendment 19]: INV-T1 holds on every town preset × s0…s19 (registered, so every sweep
  checks it); the test also reports the largest empty disk per seed and asserts it measured ≥ 1
  town outline per preset.
- Shape [Amendments 1, 2; all thresholds VERIFY]: core compactness = area of the union of core lots
  ÷ area of their convex hull; overall compactness = the same over all formal lots (informal/shanty
  lots excluded). Over a sweep:

  | Presets | Core median | Overall median | Per-seed floor (core / overall) |
  |---|---|---|---|
  | towns (town, river-town, walled-town, port-town) | ≥ 0.80 | ≥ 0.60 | 0.65 / 0.55 |
  | city | ≥ 0.70 | ≥ 0.60 | 0.5 / 0.5 |

  Per-seed floors and sweep medians apply to every major bank. A major bank is a side of a river that holds
  ≥ MAJOR_BANK_SHARE = 20% of the measured lots' area. Core compactness counts core lots; the overall measure
  counts formal lots. Smaller banks are recorded only. The castle counts toward the core of its own bank only. [Amendment 16] Suburb
  lots ≤ 12% of lots; each arm ≤ 0.55 × nominal R_core + 40 m (generation caps it at 0.5 × R_core).
  Cluster-village knot compactness ≥ 0.60 per seed; no generated 3+ road fan with all angular gaps within ±15° of equal; no
  village green or pond whose outline fits a circle or two arcs within 2% RMS.
- Every requested water feature is present, or generation is refused with a message naming it. Both
  are asserted.
- `planFromCityParams` + `planSettlement` + `generate` succeed for all 40 fixtures.
- [Amendment 4; thresholds VERIFY] Culture: the culture refactor alone (Step 17a) leaves every
  preset's output hash unchanged; an unknown culture is refused naming the known ones.
- Wealth [Amendment 24] (towns and city, 20 seeds; each number reported per seed):
  - core/edge gap ≥ 0.3 and frontage deciles ≥ 1.5 (§6.5.5);
  - in blocks with both, mean wealth of rank 1–2 plots ≥ that of rank 3 plots + 0.05;
  - mean wealth of plots within 150 m of a noxious site ≤ the layer median − 0.1, asserting it
    exercised a noxious site;
  - when `era.to` ≥ 1750, the median V of the top wealth decile is below the 90th percentile of V
    over all plots;
  - merchant houses 3–8% and inns 1.5–5% of town households, pooled over the run's seeds per preset
    (3 in the test, 20 in the sweep); each seed's share is reported, not asserted (Alexey 2026-12-09);
  - the city has ≥ 1 courtyard house.
- Land value [Amendment 24] (`town`, `river-town`, `port-town`, `city`; 3 seeds in the test, 20
  in the sweep):
  - `landValueFromModel` equals the generation field at every plot frontage point: |ΔC| ≤ 1e-9,
      |ΔA| ≤ 0.015 (Alexey 2026-12-09; A's periphery term reads the model's outline, which differs
      from the pre-plot outline by quantisation and the closed wall chain; W moves ≤ 0.005);
  - rank shares per §6.5.1 step 8 (rank 1 14% ± 3 and rank 4 17% ± 3 points of frontage length
      inside the outline; all rank 1 within 0.6 R_core of its source; ≥ 80% of rank 4 beyond
      0.6 R_core);
  - attractor types exercised: `market-main` and `gate` everywhere, `bridgehead` (river-town),
    `quay`, `quay-head` and `customhouse` (port-town), `exchange` and `market-secondary` (city),
    ≥ 1 noxious type (river-town, city);
  - field build and evaluation take ≤ 5% of town s0 generation time.
- Households [Amendment 23] (`town`, `walled-town`, `port-town`, `city`; 5 seeds in the test, 20 in
  the sweep):
  - plot widths per §6.5.1 step 8. Median by rank: 1: 6–7.5 m, 2: 5.5–7.5 m, 3–4: 4.5–6 m.
    At least 95% of non-amalgamated, non-corner formal plots are 4–12 m wide. Every household's plot
    width lies within its type's frontage range (§6.5.1 step 8, Type fits frontage). Otherwise it
    counts as a fallback (≤ 5%);
  - quantity: the area of `yard` and `open` lots without a landmark inside core blocks (g < 0.6),
    unbuildable gardens included, ÷ core lot area ≤ 1%. Open plot tails and courts are part of
    their plots and do not count [Amendment 25];
  - median core plot depth 20–30 m; medians by rank within §6.5.1 step 8's bands (rank 1 30–45,
    rank 2 25–40, ranks 3–4 15–30 m), reported per rank;
  - largest fan angle between a plot's sides ≤ 15°;
  - built frontage ≥ 90% on every rank 1–3 street: the share of frontage within 0.8 m of a building
    of the fronting plot, or across that plot's own gap passage (a passage is part of the plot,
    BR §3) [Amendment 25];
  - rear wings on ≥ 85% of wing-eligible plots (type has a wing, the plot passes `rectLike`
    (§6.6, Step 30j), F ≥ 4.5 m, the rank's built depth exceeds the type's range depth by ≥ 3 m,
    and depth for ≥ 3.4 m of wing under the 0.66 D cap) [Amendment 25];
  - median built depth (range + wing, along v) per rank within §6.6's bands; no wing wider than
    its type's table width; aspect ≤ 4 except named long types [Amendment 25];
  - back-court share per §6.5.5 (±5 points of p(era.to)), and every `backcourt=1` plot either has
    a back range with its access passage or is counted as a fallback [Amendment 25];
  - ≥ 90% of rank 1–3 corner plots have a building whose front reaches the corner end of the
    owner frontage within 1 m, measured along that frontage from the acute-tip setback point
    as §6.6 Corner house defines it (including the 3 m square-fit offset) [Amendment 28]; pooled over the run's seeds per preset (each seed reported),
    since a seed has only ~20 corners (Alexey 2026-12-11);
  - every footprint is a rectangle or an L/T of rectangles, or a ≤ 10° taper on a curved frontage;
  - every informal plot touches a street or path;
  - port-town: ≥ 1 through plot with a warehouse and ≥ 1 wharf merchant house.

  The test reports each number per seed and asserts it exercised corner, amalgamated, through,
  shallow-retyped and back-court plots (back courts on at least one preset with era.to ≥ 1600; if
  no M2 preset has one, the test sets era.to 1700 on a `town` request) [Amendment 25].
- Markets [Amendment 27]: city (P 40 000) has 6 markets including a `fish` market; town (P 4 000)
  has 1; the plaza area is within ±10% of clamp(0.9·P, 1 500, 12 000) m²; every secondary market
  is 600–3 000 m² and 40–420 m from the main market.
- Civic: city has townhall, guildhall, bishops-palace, hospital, almshouse; port-town has a
  customhouse; a town with `mint: true` has a mint, one with `capital: true, mint: false` none; no
  rule fires below its population or without its precondition.
- Spines [Amendment 5] (20 seeds; town, river-town, walled-town, city): from
  each bridge's far bridgehead and from the citadel's anchor, a path of `street`-class-or-wider
  edges (plus the bridge) reaches the main market. The test counts bridge spines and citadel
  spines over all seeds and fails if either count is 0.
- Served streets and bridges [Amendments 7, 8] (20 seeds; town, river-town, walled-town,
  confluence-town, port-town, city): every non-approach street edge is touched
  by a kept lot with buildings or carries a landmark [Amendment 9], or is a logged connectivity exception, with fewer than 1% of
  edges as exceptions. Every non-approach bridge has a lot within 120 m of both bridgeheads. The test
  counts bridges checked and fails if the count is 0.
- Bridges [Amendment 8] (20 seeds, all river presets, villages included). Every major crossing
  carries a `demand` tag. Every demand ends as exactly one bridge, ford, ferry or pontoon. Bridge
  spacing holds. No town has more bridges than its budget allows. Calibration setups with fixed
  water and population (York-like: P 11 000, medium river, one road → 1 bridge; Norwich-like:
  P 15 000, small river straddled → 4–6; Durham-like: two routes 1.5 km apart → 2; Cologne-like:
  great river, P 40 000, no trunk road → 0 bridges, a ferry) give those counts. The test asserts
  which demand kinds were exercised.

**Performance** (median of 5 on the dev machine, Node 26; all [OVERRIDE IF NEEDED])
- hamlet < 300 ms; village (P 300) < 1 s; town (P 4 000) < 4 s; city (P 40 000) < 25 s.
  [2026-11-20, Alexey: cities relaxed from 20 s after the townscape features; measured city median 22.6 s at load 0.4–1.5, i3-4370]
- P 150 000 (streets) < 90 s and peak RSS < 2 GB, otherwise `ORGANIC_MAX_POPULATION` is lowered to
  the largest size that meets it, with the number reported. [Amendment 3: measured, lowered to 80 000.]
- Ctrl+C during a city generate exits within 1 s.

**Behavioural**
- Alexey accepts the CP-M2a and CP-M2b galleries as recognisably a medieval town, a walled town, a
  river town, a port and the five village forms. This is his call, relayed by the orchestrator.
- An edit made on an M2 town survives a no-new-seed regenerate as `replayed`, and a reseed gives
  rebinding that looks sensible: renamed landmarks stay with the nearest comparable landmark.
- No test passes vacuously. Every sweep asserts the entity kinds it exercises.

**Street net** [Amendment 20] (town presets and city, sweep):
- No junction has degree ≥ 5.
- The sweep median of the share of junctions with an angle under 60° is ≤ 10% (soft goal, tested).
- At most 5 main streets end on the main plaza.
- No path or track outside the town outline ends on nothing. It ends at a village or farm lot [Amendment 22].

---
