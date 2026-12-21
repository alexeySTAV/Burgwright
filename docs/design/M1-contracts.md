# Burgwright M1 — Interface contracts and data model

Part of the M1 design doc. File map: `M1-headless-core.md`. Section numbers are the doc's own.

## Section 7 — Interface Contracts

All types below are the public TypeScript API of `@burgwright/core`. `Json` means any
JSON-serializable value. `Vec = [x: number, y: number]` is in metres.

### 7.1 Operation registry

#### 7.1.1 Definitions

```ts
interface OperationDef<P extends Json = Json> {
  type: string;                 // ^[a-z]+(\.[a-zA-Z]+)+$, e.g. "landmark.rename"
  version: number;              // bumped when params or semantics change; edit records store it
  summary: string;              // one line, shown by `burgwright ops`
  params: ParamSpec;            // declarative spec, used for validation and for `ops` listing
  targets: TargetSpec[];        // which params hold entity ids: { param: string; kind: EntityKind }
  dependents: EntityKind[];     // kinds whose invariants this op may affect beyond its targets
  check?(model: ReadonlyModel, params: P): Refusal[];   // semantic checks beyond ParamSpec
  plan(draft: Draft, params: P, ctx: OpContext): Refusal[] | void;
  edit: "record" | "none";      // "record": appended to the edit log; "none": structural ops
}

type ParamSpec = { [name: string]: ParamType & { optional?: true; doc: string } };
type ParamType =
  | { type: "string"; minLength?: number; maxLength?: number; pattern?: string }
  | { type: "number"; min?: number; max?: number; integer?: true }
  | { type: "boolean" }
  | { type: "vec" }                                   // [x, y] inside the frame
  | { type: "id"; kind: EntityKind }                  // must exist and not be demolished
  | { type: "layerId" }
  | { type: "enum"; values: string[] }
  | { type: "json" };

interface OpContext {
  rng(...path: (string | number)[]): Rng;  // rooted at ["op", type, revision]
  ids: IdAllocator;                        // allocates ids for created entities (§8.3)
  layers: ReadonlyArray<Layer>;
}
```

`Draft` is a copy-on-write view over the model. Its methods are `get(kind, id)`, `all(kind)` (sorted
by id), `create(kind, entity)`, `update(kind, id, patch)`, `delete(kind, id)`, `demolish(kind, id,
byLayer)`, `restore(kind, id)`, `setLayer(layer)` and `queryBox(kind, rect)`. Every call records into
the draft's `ChangeSet`. Coordinates are quantized on `create` and `update`. `Draft` also has `flag(f: Flag)` (an op reports a side effect)
and `setName(name: string)` (changes the settlement name; recorded in `ChangeSummary.settlement`).
`openSession` clones its input; a batch holds 1–1000 ops.

```ts
registerOperation(def: OperationDef): void;   // throws TypeError on duplicate type
listOperations(): OperationInfo[];            // type, version, summary, params, targets (sorted by type)
```

#### 7.1.2 Sessions, proposals, apply, undo

```ts
type OpCall = { op: string; params: Json };

function openSession(model: Settlement, opts?: SessionOptions): Session;
interface SessionOptions { logger?: Logger; registries?: Registries; signal?: AbortSignal }

interface Session {
  readonly model: DeepReadonly<Settlement>;
  propose(batch: OpCall[]): Proposal;
  apply(p: Proposal | OpCall[]): ApplyResult;   // a batch is proposed and then applied
  undo(): ApplyResult;                          // { ok:false, refusals:[{code:"nothing-to-undo"}] } if empty
  redo(): ApplyResult;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

type Proposal =
  | { ok: true; id: string; baseRevision: number; batch: OpCall[];
      changes: ChangeSummary; flagged: Flag[]; invalidates: Invalidation;
      preexisting: Violation[] }
  | { ok: false; refusals: Refusal[] };

type ApplyResult =
  | { ok: true; revision: number; proposal: Extract<Proposal, { ok: true }> }
  | { ok: false; refusals: Refusal[] };

interface ChangeSummary {
  created: { kind: EntityKind; id: Id }[];
  updated: { kind: EntityKind; id: Id; fields: string[] }[];
  deleted: { kind: EntityKind; id: Id }[];
  demolished: { kind: EntityKind; id: Id; by: LayerId }[];
  restored: { kind: EntityKind; id: Id }[];
  layers: LayerId[];                     // layers whose metadata changed
  settlement: string[];                  // changed top-level fields, e.g. ["name"]; sorted
}

interface Refusal {
  code: RefusalCode; message: string;
  opIndex?: number; param?: string; entity?: { kind: EntityKind; id: Id }; invariant?: string;
}
type RefusalCode =
  | "unknown-op" | "invalid-params" | "not-found" | "demolished" | "protected" | "locked"
  | "out-of-frame" | "invariant-violation" | "stale-proposal" | "nothing-to-undo"
  | "nothing-to-redo" | "strategy-failed" | "op-specific";
// opIndex is present on every refusal caused by a specific op; batch-level refusals (stale-proposal,
// nothing-to-undo, nothing-to-redo, empty or oversized batch as invalid-params) have none.

interface Flag {
  kind: "side-effect" | "demolished" | "restored" | "edit-replayed" | "edit-rebound" | "edit-lost"
      | "preexisting-violation" | "warning";
  message: string;
  entity?: { kind: EntityKind; id: Id };
  edit?: { seq: number; op: string };
  change?: "created" | "updated" | "deleted";
}

interface Invalidation { kinds: EntityKind[]; layers: LayerId[]; settlement: string[]; bbox: Rect | null }
```

Contract details:
- `propose` never mutates the session. It returns every refusal it can find. It validates every op's
  params first and stops before planning if any are invalid. It then plans ops in order, and each op
  sees the draft left by the previous one.
- After planning, invariants run scoped to the change set. A violation that is in the draft but not
  in the base model is refused with `invariant-violation`. A violation present in both goes into
  `preexisting` and is not refused.
- `apply(proposal)` is refused with `stale-proposal` if `proposal.baseRevision !==
  model.revision`, or if the proposal came from another session.
- A successful apply increments `revision` by 1 (undo and redo also increment it) and appends one
  `EditRecord` (§8.6) per op with `edit: "record"`. It pushes the inverse change set together with the
  edit-log delta onto the undo stack and clears the redo stack.
- `undo` restores entity state, layer metadata and the edit log exactly to their state before the undone apply.
  The undo history belongs to the session and is not persisted.

#### 7.1.3 Operations shipped in M1

| type | params | notes |
|------|--------|-------|
| `settlement.rename` | `name: string(1..120)` | edit: record |
| `landmark.add` | `layer: layerId`, `kind: string`, `name?: string`, `at: vec`, `protected?: boolean` | creates an `edit`-origin landmark in `layer`; refused if `at` is in water |
| `landmark.rename` | `id: id(landmark)`, `name: string(0..120)` | empty string removes the name |
| `landmark.move` | `id: id(landmark)`, `to: vec` | dependents: `lots`, `water`; updates `lot` reference to the lot containing `to` (or null) and flags that change |
| `landmark.remove` | `id: id(landmark)` | refused with `protected` if protected |
| `landmark.setProtected` | `id: id(landmark)`, `protected: boolean` | |
| `street.rename` | `id: id(streetEdge)`, `name: string(0..120)` | renames the edge only (named streets as multi-edge entities are deferred to M2) |
| `layer.regenerate` | `layer: layerId`, `seed?: string`, `params?: json` | §7.1.4; edit: none |
| `layer.setLocked` | `layer: layerId`, `locked: boolean` | edit: none |

#### 7.1.4 `layer.regenerate` semantics

1. Let the target layer be N, at index i. The op is refused with `locked` if any layer at index ≥ i is
   locked, and the refusal names the locked layer.
2. For every layer at index ≥ i: delete its entities, both generated and edit-created; restore every
   entity demolished by it; set `generation += 1`. Then, if `seed`/`params` were given, store them on
   layer N only.
3. Re-run the strategies of layers i…top in order, each with streams rooted at
   `[settlementSeed, layer.seedKey]`. `layer.seedKey` is the layer's own `seed` if set, otherwise its
   id. The generation counter is part of the layer's **ids** (§8.3) but **not** of its random streams.
4. Replay the edit records whose `layer` is at index ≥ i, in `seq` order. For each one:
   - Resolve each target by rebinding (§8.6). If the target is an edit-created id that the replay has
     already re-created, use it directly.
   - If any target fails to resolve, the edit is **lost**, with reason `target-not-found`.
   - Otherwise re-run its op (`check` + `plan`) with the rewritten params. A refusal means it is
     **lost**, with reason = the refusal code and message. Success means the edit is **replayed** if, for every
     target, either the original id still exists (edit-created entities) or the resolved entity's
     current locator equals the recorded locator exactly (same kind, layer, `at`, `name`, `class`).
     Otherwise it is **rebound**.
   - Edit-created entities are re-created with their **original ids**, which preserves identity.
5. Remove lost edits from the edit log. Every surviving edit's target ids are rewritten to the resolved ids; rebound edits also get
   their locators rewritten.
   Every edit produces exactly one `edit-replayed` / `edit-rebound` / `edit-lost` flag.
6. Invariants run on the whole model (not scoped). New violations are refused, like any other op.

### 7.2 Determinism

```ts
interface Rng {
  next(): number;                          // [0, 1)
  int(minIncl: number, maxIncl: number): number;
  float(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;         // throws TypeError on empty
  shuffle<T>(items: readonly T[]): T[];    // returns a new array
  normal(mean: number, sd: number): number;
}
function streamFor(seed: string, ...path: (string | number)[]): Rng;
function hashSeed(seed: string, ...path: (string | number)[]): [number, number, number, number];
```

- Hash: a fresh, 128-bit string hash (e.g. four interleaved 32-bit multiply-xorshift lanes). Its
  input is the UTF-8 encoding of the seed and each path element, separated by `\u0000` and tagged
  with their type. `streamFor("a", 1)` and `streamFor("a", "1")` therefore differ.
- Generator: sfc32 seeded by the hash, discarding the first 12 outputs [OVERRIDE IF NEEDED]. The
  module header cites the idea source (PractRand / sfc).
- A stream's output depends only on `(seed, path)`. There is no global RNG state.
- Golden vectors live in `rng.test.ts`: the first 8 `next()` values for three `(seed, path)` pairs.
  Changing them is a breaking change that needs a `DECISIONS.md` entry.
- `det.ts` exports `sin, cos, tan, asin, acos, atan, atan2, exp, log, pow, hypot`. Arithmetic,
  `Math.sqrt`, `Math.floor/round/abs/min/max` are IEEE-exact and allowed anywhere.

### 7.3 Layer strategies, presets, generation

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

- Strategy output is validated: ids come from the allocator, entities reference only existing or
  same-batch ids, and no protected entity is demolished. A strategy that breaks these rules is a
  programmer error, raised as `StrategyError` naming the strategy, the rule and the entity.
- If `signal` aborts, generation returns `{ ok:false, refusals:[{ code:"strategy-failed", message:"aborted" }] }`
  and no partial model.
- `violations` from generate are reported, never thrown. Tests treat any violation as failure.

### 7.4 Model I/O

```ts
function serialize(model: Settlement): string;        // canonical JSON + "\n"
function parse(text: string): ParseResult;
type ParseResult = { ok: true; model: Settlement; migratedFrom?: number; issues: Issue[] }
                 | { ok: false; issues: Issue[] };     // JSON syntax, schema, schema-too-new
function validate(model: unknown): Issue[];             // structural (§8); empty = valid
interface Issue { code: string; path: string; message: string }   // path is a JSON pointer
function registerMigration(from: number, migrate: (json: Json) => Json): void;
interface BuildingShape { lot: Id; footprint: Polygon; storeys?: number; use?: string; id?: Id /* set for stored buildings */ }
function deriveBuildings(model: ReadonlyModel, lotId: Id, opts?: { logger?: Logger }): BuildingShape[];  // [] for unknown/demolished lots
```

The canonical form uses compact JSON with no whitespace. Object keys are sorted by UTF-16 code unit
at every level, and entity maps are therefore ordered by id. Numbers use JavaScript's shortest
round-trip formatting, and `-0` is written as `0`. `NaN`, `Infinity` and `undefined` are rejected,
and absent optional fields are omitted rather than written as `null`, unless §8 says `| null`. The
output ends with a single `\n`.

### 7.5 Invariants

```ts
interface Invariant {
  id: string;                         // "INV-01"...
  summary: string;
  kinds: EntityKind[];                // kinds whose change triggers it
  check(model: ReadonlyModel, scope: Scope): Violation[];   // scope = "all" | { ids, bbox }
}
interface Violation { invariant: string; message: string; entities: { kind: EntityKind; id: Id }[] }
function registerInvariant(inv: Invariant): void;
function checkInvariants(model: ReadonlyModel, scope?: Scope): Violation[];
```

| id | rule (demolished entities are ignored) |
|----|------|
| INV-01 | Every reference resolves to an existing entity of the right kind. References point only to the same or a lower layer, except demolition markers. |
| INV-02 | All geometry lies inside the frame. |
| INV-03 | Polygons are simple, with ≥ 3 distinct vertices, area > 1 m², and the outer ring counter-clockwise with holes clockwise. Polylines have ≥ 2 distinct points. |
| INV-04 | No protected entity is demolished. |
| INV-05 | No lot, building, landmark point, street edge or rail edge enters the **interior** of a water body's area (touching the boundary is allowed — quays, banks). Exception: an edge with a `crossing` must enter the interior of the water body named in `crossing.over`, and no other water body; both its end nodes lie outside every water interior; and its crossing type must be allowed for that water type (§8.4). |
| INV-06 | Every lot's boundary comes within `FRONTAGE_TOLERANCE_M` (1.0 m [VERIFY]) of the carriageway edge of its `frontage` street edge — the edge's `path` offset by `widthM / 2`; i.e. some lot-boundary point lies within `widthM / 2 + FRONTAGE_TOLERANCE_M` of the path. |
| INV-07 | The non-demolished street graph is connected; edges of every crossing type, ferries included, count as connections. Isolated components are allowed only when they touch the frame edge (they represent roads leaving the map). |
| INV-08 | Each street edge's `path` starts at its `from` node and ends at its `to` node (exact after quantization). The same holds for rail edges. Both end nodes of a street edge with `crossing.type` `ford` or `ferry` have `type: "landing"`, and every `landing` node is an end of at least one ford or ferry edge (bridge ends may, but need not, be `bridgeHead`). [Amendment 2] |

### 7.6 Source headers (checked by `bwtool provenance`)

```ts
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
```
or
```ts
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — <upstream-name>@<short-commit> <path-or-section>[; <another source>]
```
`<upstream-name>` must appear in `tools/upstream.json` and `PROVENANCE.md`. A non-repository source
such as a paper or post uses `Provenance: idea — ref:<key>`, where `<key>` is a row of PROVENANCE.md's
"References" table. Go files use the same lines. Test files are included.

### 7.7 CLI `burgwright`

| Command | Flags | stdout | Exit |
|---|---|---|---|
| `generate` | `--preset <id>` (req), `--seed <str>` (req), `--params <file.json>`, `--name <str>`, `--out <file>` | model JSON if no `--out`; otherwise nothing | 0; 3 if generation refused or violations exist (model still written) |
| `validate` | `--in <file>` (req) | `{ "issues": Issue[], "violations": Violation[] }` | 0 valid; 3 invalid |
| `apply` | `--in <file>` (req), `--ops <file.json>` (req, an `OpCall[]`), `--out <file>`, `--dry-run` | the proposal JSON (also on refusal) | 0 applied (or dry-run ok); 3 refused; with neither `--out` nor `--dry-run` → exit 2 |
| `ops` | — | `listOperations()` JSON | 0 |
| `presets` | — | presets with layers and strategy param specs | 0 |

At startup the CLI registers every plugin in `packages/cli/src/plugins.ts` (a static array of `(reg: Registries) => void`; empty in M1; amendment 3).
Global flags are `--log-level debug|info|warning|error` (default `info`) and `--help`. Exit codes:
0 ok; 1 unexpected error; 2 invalid arguments or unreadable input file; 3 domain failure (refusal,
invalid model, violations); 130 interrupted by a signal. Logs go to stderr per §9a.

### 7.8 `bwtool` (Go)

`bwtool provenance`, `bwtool detlint` and `bwtool upstream fetch` run from the repo root, or take
`--root <dir>`. They print findings as `path:line: message` and exit with 0 clean, 2 bad arguments,
3 findings, 1 unexpected error.

---

## Section 8 — Data Model

The settlement is held in memory and persisted as one canonical JSON document (`*.burg.json`). It is
owned by `@burgwright/core`.

### 8.1 Frame and geometry
- The frame is a rectangle `{ minX, minY, maxX, maxY }` in metres. x points east and y points north,
  so the frame's own y axis runs up; renderers flip it. The default frame for presets is centred on
  the origin. Each side must be > 0 and ≤ 24 000.
- `Vec = [number, number]`, quantized to 0.1 m (10 cm grid; see DECISIONS.md). `Ring = Vec[]` is implicitly closed, with no
  repeated last point. `Polygon = { outer: Ring; holes?: Ring[] }`. `Polyline = Vec[]`.
- `Rect = { minX, minY, maxX, maxY }`.

### 8.2 Top level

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

### 8.3 Layers and ids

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

### 8.4 Entities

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

### 8.5 Derived buildings
`deriveBuildings` is a pure function of `(settlement seed, lot id, lot geometry, lot use, density,
storeys, frontage edge geometry)`. It draws from the stream `[seed, "buildings", lotId]`. Materializing
a lot, which a later milestone's op does, sets `buildings: "stored"` and creates `Building` entities.
From then on the stored ones are authoritative.

### 8.6 Edit log

```ts
interface EditRecord {
  seq: number;                       // from nextEditSeq, strictly increasing
  op: string; opVersion: number; params: Json;
  layer: LayerId;                    // highest layer among targets and created entities
  targets: { param: string; id: Id; locator: Locator }[];
  created: Id[];
}
interface Locator { kind: EntityKind; layer: LayerId; at: Vec; name?: string; class?: string }
```

- `locator.at` is a representative point: a point entity's own position, a polyline's midpoint by
  length, or a polygon's area centroid (the vertex mean for degenerate polygons). It is captured from
  the target **before** the op ran.
- **Rebinding** works as follows. The candidates are non-demolished entities of the same kind and
  layer whose representative point lies within `REBIND_TOLERANCE_M[kind]` (a per-kind table in `ops/rebind.ts`; amendment 3) of `locator.at`, with the same
  `class` if one was recorded. Among them, prefer the same name if the locator has one, then the
  nearest, then the lowest id.
- Migrations: `migrations/` holds one file per step. v1 has none, but the registry and the
  `schema-too-new` refusal are implemented and tested with a synthetic v0 fixture.

---
