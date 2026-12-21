# Burgwright M3a — Section 0 C1, contracts and data model

Part of the M3a design doc. File map: `M3a-planned-extension.md`. Section numbers are the doc's own.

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
